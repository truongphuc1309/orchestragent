package com.orchestragent.issue.infrastructure.adapter.in.web;

import com.orchestragent.issue.application.Views.ActorView;
import com.orchestragent.issue.application.Views.AttachmentView;
import com.orchestragent.issue.application.Views.CommentView;
import com.orchestragent.issue.application.Views.IssuePageView;
import com.orchestragent.issue.application.Views.IssueView;
import com.orchestragent.issue.application.Views.StatusRef;
import com.orchestragent.issue.application.Views.StatusView;
import com.orchestragent.issue.domain.Actor;
import com.orchestragent.issue.domain.ActorType;
import com.orchestragent.shared.error.ValidationException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Wire format of the issue REST API. Priority, actor types, status colours and categories and the attention of
 * an issue travel as lower-case strings. An issue carries its status as an object, so a card needs no lookup.
 */
final class IssueDtos {

    private IssueDtos() {
    }

    record AssigneeRequest(@NotNull String type, @NotNull UUID id) {

        Actor toActor() {
            ActorType parsed = ActorType.fromCode(type);
            if (parsed == ActorType.SYSTEM) {
                throw new ValidationException("issue.invalid_assignee", "An issue cannot be assigned to the system");
            }
            return new Actor(parsed, id);
        }
    }

    record CreateIssueRequest(
            @NotNull UUID projectId,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 20_000) String description,
            UUID statusId,
            String priority,
            @Valid AssigneeRequest assignee) {
    }

    /** Every field is optional; a missing field is left as it is. */
    record UpdateIssueRequest(
            @Size(max = 200) String title, @Size(max = 20_000) String description, UUID statusId, String priority) {
    }

    /** {@code assignee} null means "unassign". */
    record AssignRequest(@Valid AssigneeRequest assignee) {
    }

    record MoveRequest(@NotNull UUID statusId, UUID aboveId, UUID belowId) {
    }

    /** The reviewer's comment is required: sending work back without saying why helps nobody. */
    record RequestChangesRequest(@NotBlank @Size(max = 10_000) String comment) {
    }

    /** {@code attachmentIds}: the person's own staged uploads of this issue that the comment carries (optional). */
    record CommentRequest(@NotBlank @Size(max = 10_000) String body, @Size(max = 10) List<UUID> attachmentIds) {

        CommentRequest {
            attachmentIds = attachmentIds == null ? List.of() : attachmentIds;
        }
    }

    record ActorResponse(String type, UUID id, String name, String avatarUrl) {

        static ActorResponse from(ActorView view) {
            return view == null ? null : new ActorResponse(view.type().code(), view.id(), view.name(), view.avatarUrl());
        }
    }

    /** The status of an issue: the colour and category are the lower-case codes. */
    record StatusRefResponse(UUID id, String name, String color, String category) {

        static StatusRefResponse from(StatusRef ref) {
            return new StatusRefResponse(ref.id(), ref.name(), ref.color().code(), ref.category().code());
        }
    }

    /** A status of the workspace's board; {@code issueCount} says how many issues are in it. */
    record StatusResponse(UUID id, String name, String color, String category, int position, long issueCount) {

        static StatusResponse from(StatusView view) {
            return new StatusResponse(
                    view.id(), view.name(), view.color().code(), view.category().code(), view.position(), view.issueCount());
        }
    }

    record IssueResponse(
            UUID id,
            UUID projectId,
            String key,
            int number,
            String title,
            String description,
            StatusRefResponse status,
            String attention,
            String priority,
            ActorResponse assignee,
            ActorResponse creator,
            double position,
            Instant createdAt,
            Instant updatedAt) {

        static IssueResponse from(IssueView view) {
            return new IssueResponse(
                    view.id(),
                    view.projectId(),
                    view.key(),
                    view.number(),
                    view.title(),
                    view.description(),
                    StatusRefResponse.from(view.status()),
                    view.attention() == null ? null : view.attention().code(),
                    view.priority().code(),
                    ActorResponse.from(view.assignee()),
                    ActorResponse.from(view.creator()),
                    view.position(),
                    view.createdAt(),
                    view.updatedAt());
        }
    }

    record IssueListResponse(List<IssueResponse> items, long total) {

        static IssueListResponse from(IssuePageView page) {
            return new IssueListResponse(page.items().stream().map(IssueResponse::from).toList(), page.total());
        }
    }

    record CommentResponse(
            UUID id,
            UUID issueId,
            ActorResponse author,
            String body,
            Instant createdAt,
            List<AttachmentResponse> attachments) {

        static CommentResponse from(UUID workspaceId, CommentView view) {
            return new CommentResponse(
                    view.id(),
                    view.issueId(),
                    ActorResponse.from(view.author()),
                    view.body(),
                    view.createdAt(),
                    view.attachments().stream()
                            .map(attachment -> AttachmentResponse.from(workspaceId, view.issueId(), attachment))
                            .toList());
        }
    }

    /** {@code url} downloads the file (as a download, never shown in the page); the session cookie authorises it. */
    record AttachmentResponse(
            UUID id, String fileName, long sizeBytes, String url, ActorResponse uploader, Instant createdAt) {

        static AttachmentResponse from(UUID workspaceId, UUID issueId, AttachmentView view) {
            return new AttachmentResponse(
                    view.id(),
                    view.fileName(),
                    view.sizeBytes(),
                    "/api/workspaces/" + workspaceId + "/issues/" + issueId + "/attachments/" + view.id() + "/content",
                    ActorResponse.from(view.uploader()),
                    view.createdAt());
        }
    }
}
