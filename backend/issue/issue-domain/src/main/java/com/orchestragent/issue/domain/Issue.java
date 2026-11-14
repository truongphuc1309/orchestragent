package com.orchestragent.issue.domain;

import com.orchestragent.shared.error.ValidationException;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * A unit of work. The mutating methods return whether anything changed, so callers only publish events and
 * touch {@code updatedAt} for real changes.
 */
public final class Issue {

    public static final int MAX_TITLE_LENGTH = 200;
    public static final int MAX_DESCRIPTION_LENGTH = 20_000;

    private final IssueId id;
    private final UUID workspaceId;
    private final ProjectId projectId;
    private final IssueKey key;
    private final Actor creator;
    private final Instant createdAt;
    private String title;
    private String description;
    private StatusId statusId;
    private Attention attention;
    private Priority priority;
    private Actor assignee;
    private double position;
    private Instant updatedAt;

    public Issue(
            IssueId id,
            UUID workspaceId,
            ProjectId projectId,
            IssueKey key,
            String title,
            String description,
            StatusId statusId,
            Attention attention,
            Priority priority,
            Actor assignee,
            Actor creator,
            double position,
            Instant createdAt,
            Instant updatedAt) {
        this.id = Objects.requireNonNull(id, "id");
        this.workspaceId = Objects.requireNonNull(workspaceId, "workspaceId");
        this.projectId = Objects.requireNonNull(projectId, "projectId");
        this.key = Objects.requireNonNull(key, "key");
        this.title = Objects.requireNonNull(title, "title");
        this.description = Objects.requireNonNull(description, "description");
        this.statusId = Objects.requireNonNull(statusId, "statusId");
        this.attention = attention;
        this.priority = Objects.requireNonNull(priority, "priority");
        this.assignee = assignee;
        this.creator = Objects.requireNonNull(creator, "creator");
        this.position = position;
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt");
    }

    /** A new issue in {@code project}, which must be active, with the number the project handed out. */
    public static Issue create(
            Project project,
            int number,
            String title,
            String description,
            StatusId statusId,
            Priority priority,
            Actor assignee,
            Actor creator,
            double position,
            Instant now) {
        project.requireActive();
        return new Issue(
                IssueId.generate(),
                project.workspaceId(),
                project.id(),
                new IssueKey(project.key(), number),
                validTitle(title),
                validDescription(description),
                statusId,
                null,
                priority,
                assignee,
                creator,
                position,
                now,
                now);
    }

    /** Trims the title and checks it is a single line of 1 to {@value #MAX_TITLE_LENGTH} characters. */
    public static String validTitle(String rawTitle) {
        String title = rawTitle == null ? "" : rawTitle.trim();
        if (title.isEmpty() || title.length() > MAX_TITLE_LENGTH) {
            throw new ValidationException(
                    "issue.invalid_title", "Title must be 1 to " + MAX_TITLE_LENGTH + " characters");
        }
        if (title.chars().anyMatch(Character::isISOControl)) {
            throw new ValidationException("issue.invalid_title", "Title must be a single line of text");
        }
        return title;
    }

    /** Descriptions may be empty and may span lines; they are only length-limited. */
    public static String validDescription(String rawDescription) {
        String description = rawDescription == null ? "" : rawDescription.strip();
        if (description.length() > MAX_DESCRIPTION_LENGTH) {
            throw new ValidationException(
                    "issue.invalid_description",
                    "Description must be at most " + MAX_DESCRIPTION_LENGTH + " characters");
        }
        return description;
    }

    public boolean rename(String newTitle, Instant now) {
        String valid = validTitle(newTitle);
        if (valid.equals(title)) {
            return false;
        }
        title = valid;
        updatedAt = now;
        return true;
    }

    public boolean describe(String newDescription, Instant now) {
        String valid = validDescription(newDescription);
        if (valid.equals(description)) {
            return false;
        }
        description = valid;
        updatedAt = now;
        return true;
    }

    public boolean changePriority(Priority newPriority, Instant now) {
        Objects.requireNonNull(newPriority, "newPriority");
        if (newPriority == priority) {
            return false;
        }
        priority = newPriority;
        updatedAt = now;
        return true;
    }

    /** Sets the assignee; null unassigns. */
    public boolean assign(Actor newAssignee, Instant now) {
        if (Objects.equals(newAssignee, assignee)) {
            return false;
        }
        assignee = newAssignee;
        updatedAt = now;
        return true;
    }

    /**
     * Moves the issue to a column and a place in it. Any status may follow any other: people reopen, park
     * and cancel work freely, and the board is how they do it. Changing status settles whatever needed a
     * person's attention (a review or a failure): they have acted on the issue.
     */
    public boolean moveTo(StatusId newStatusId, double newPosition, Instant now) {
        Objects.requireNonNull(newStatusId, "newStatusId");
        if (newStatusId.equals(statusId) && Double.compare(newPosition, position) == 0) {
            return false;
        }
        if (!newStatusId.equals(statusId)) {
            attention = null;
        }
        statusId = newStatusId;
        position = newPosition;
        updatedAt = now;
        return true;
    }

    /** Asks for a person's attention, or (with null) says nothing is needed any more. */
    public boolean attend(Attention newAttention, Instant now) {
        if (newAttention == attention) {
            return false;
        }
        attention = newAttention;
        updatedAt = now;
        return true;
    }

    /**
     * Gives the issue a new place in its column without counting as an edit (used when a column is
     * renumbered, which nobody asked for).
     */
    public void renumber(double newPosition) {
        position = newPosition;
    }

    public IssueId id() {
        return id;
    }

    public UUID workspaceId() {
        return workspaceId;
    }

    public ProjectId projectId() {
        return projectId;
    }

    /** {@code WEB-12}: the project key and the number of the issue in its project. Never changes. */
    public IssueKey key() {
        return key;
    }

    public int number() {
        return key.number();
    }

    public String title() {
        return title;
    }

    public String description() {
        return description;
    }

    public StatusId statusId() {
        return statusId;
    }

    /** Why the issue needs a person right now, or null when it does not. */
    public Attention attention() {
        return attention;
    }

    public Priority priority() {
        return priority;
    }

    /** The assignee, or null when the issue is unassigned. */
    public Actor assignee() {
        return assignee;
    }

    public Actor creator() {
        return creator;
    }

    public double position() {
        return position;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
