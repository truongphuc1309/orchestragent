package com.orchestragent.agent.domain;

import com.orchestragent.shared.error.ValidationException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A skill of an agent: the whole text of a {@code SKILL.md} as Claude Code reads it, a block of YAML between two
 * {@code ---} lines with a {@code name} and a {@code description}, then markdown instructions. The name and
 * description are read from the text and kept next to it for lists; the text is what the AI tool gets. The name
 * becomes a folder name on the computer that runs the agent, so it is held to a strict shape: lower-case words
 * joined by single hyphens.
 */
public final class Skill {

    public static final int MAX_CONTENT_LENGTH = 50_000;
    public static final int MAX_NAME_LENGTH = 64;
    public static final int MAX_DESCRIPTION_LENGTH = 1_024;
    /** Most skills one agent may have. */
    public static final int MAX_PER_AGENT = 20;

    private static final Pattern NAME = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");
    private static final Pattern KEY_LINE = Pattern.compile("([A-Za-z][A-Za-z0-9_-]*):[ \\t]*(.*)");
    private static final Pattern BLOCK_SCALAR = Pattern.compile("[>|][+-]?");

    /** What a text says about itself: its normalised content, name and description. */
    public record Parsed(String content, String name, String description) {
    }

    private final SkillId id;
    private final AgentId agentId;
    private final UUID workspaceId;
    private final Instant createdAt;
    private String name;
    private String description;
    private String content;
    private Instant updatedAt;

    public Skill(
            SkillId id,
            AgentId agentId,
            UUID workspaceId,
            String name,
            String description,
            String content,
            Instant createdAt,
            Instant updatedAt) {
        this.id = Objects.requireNonNull(id, "id");
        this.agentId = Objects.requireNonNull(agentId, "agentId");
        this.workspaceId = Objects.requireNonNull(workspaceId, "workspaceId");
        this.name = Objects.requireNonNull(name, "name");
        this.description = Objects.requireNonNull(description, "description");
        this.content = Objects.requireNonNull(content, "content");
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt");
    }

    public static Skill create(Agent agent, String text, Instant now) {
        Parsed parsed = parse(text);
        return new Skill(
                SkillId.generate(), agent.id(), agent.workspaceId(), parsed.name(), parsed.description(), parsed.content(), now, now);
    }

    /** Replaces the text; the name and description follow it. Returns whether anything changed. */
    public boolean replace(String text, Instant now) {
        Parsed parsed = parse(text);
        if (parsed.content().equals(content)) {
            return false;
        }
        name = parsed.name();
        description = parsed.description();
        content = parsed.content();
        updatedAt = now;
        return true;
    }

    /**
     * Reads and checks a {@code SKILL.md}. Line endings are made {@code \n} and a byte order mark is dropped, so the
     * same file always gives the same text.
     */
    public static Parsed parse(String raw) {
        String content = raw == null ? "" : raw.replace("\r\n", "\n").replace('\r', '\n');
        if (content.startsWith("﻿")) {
            content = content.substring(1);
        }
        content = content.strip() + "\n";
        if (content.length() > MAX_CONTENT_LENGTH) {
            throw new ValidationException(
                    "skill.too_large", "A skill must be at most " + MAX_CONTENT_LENGTH + " characters");
        }
        List<String> lines = List.of(content.split("\n", -1));
        if (lines.isEmpty() || !lines.get(0).strip().equals("---")) {
            throw invalidFormat("A skill starts with a --- line, then name and description, then another --- line");
        }
        int end = -1;
        for (int i = 1; i < lines.size(); i++) {
            if (lines.get(i).strip().equals("---")) {
                end = i;
                break;
            }
        }
        if (end < 0) {
            throw invalidFormat("The block with name and description must end with a --- line");
        }

        String name = null;
        String description = null;
        List<String> block = lines.subList(1, end);
        for (int i = 0; i < block.size(); i++) {
            Matcher key = KEY_LINE.matcher(block.get(i));
            if (!key.matches()) {
                continue;
            }
            List<String> continuation = new ArrayList<>();
            while (i + 1 < block.size() && isContinuation(block.get(i + 1))) {
                continuation.add(block.get(++i).strip());
            }
            String value = scalar(key.group(2).strip(), continuation);
            switch (key.group(1)) {
                case "name" -> name = value;
                case "description" -> description = value;
                default -> {
                }
            }
        }

        if (name == null || !NAME.matcher(name).matches() || name.length() > MAX_NAME_LENGTH) {
            throw new ValidationException(
                    "skill.invalid_name",
                    "The name must be lower-case words joined by hyphens (for example code-review), at most "
                            + MAX_NAME_LENGTH + " characters");
        }
        if (description == null
                || description.isBlank()
                || description.length() > MAX_DESCRIPTION_LENGTH
                || description.chars().anyMatch(c -> Character.isISOControl(c) && c != '\n')) {
            throw new ValidationException(
                    "skill.invalid_description",
                    "The description must be 1 to " + MAX_DESCRIPTION_LENGTH + " characters");
        }
        return new Parsed(content, name, description);
    }

    private static boolean isContinuation(String line) {
        return line.isBlank() || line.startsWith(" ") || line.startsWith("\t");
    }

    /** A plain or quoted value, or a block ({@code >} folds the lines into one, {@code |} keeps them). */
    private static String scalar(String first, List<String> continuation) {
        List<String> more = new ArrayList<>(continuation);
        while (!more.isEmpty() && more.get(more.size() - 1).isEmpty()) {
            more.remove(more.size() - 1);
        }
        if (BLOCK_SCALAR.matcher(first).matches()) {
            return first.startsWith("|") ? String.join("\n", more).strip() : String.join(" ", more).strip();
        }
        String joined = more.isEmpty() ? first : first + " " + String.join(" ", more);
        joined = joined.strip();
        if (joined.length() >= 2
                && ((joined.startsWith("\"") && joined.endsWith("\"")) || (joined.startsWith("'") && joined.endsWith("'")))) {
            return joined.substring(1, joined.length() - 1).strip();
        }
        return joined;
    }

    private static ValidationException invalidFormat(String message) {
        return new ValidationException("skill.invalid_format", message);
    }

    public SkillId id() {
        return id;
    }

    public AgentId agentId() {
        return agentId;
    }

    public UUID workspaceId() {
        return workspaceId;
    }

    public String name() {
        return name;
    }

    public String description() {
        return description;
    }

    /** The full text of the {@code SKILL.md}. */
    public String content() {
        return content;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
