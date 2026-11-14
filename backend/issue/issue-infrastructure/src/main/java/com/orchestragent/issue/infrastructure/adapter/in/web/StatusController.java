package com.orchestragent.issue.infrastructure.adapter.in.web;

import com.orchestragent.issue.application.StatusService;
import com.orchestragent.issue.application.StatusService.CreateStatus;
import com.orchestragent.issue.application.StatusService.UpdateStatus;
import com.orchestragent.issue.domain.StatusCategory;
import com.orchestragent.issue.domain.StatusColor;
import com.orchestragent.issue.infrastructure.adapter.in.web.IssueDtos.StatusResponse;
import com.orchestragent.platform.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/statuses")
class StatusController {

    private final StatusService statuses;

    StatusController(StatusService statuses) {
        this.statuses = statuses;
    }

    /** The name is checked by the domain (length, one line, unique), so its error codes are the domain's. */
    record CreateStatusRequest(@NotBlank @Size(max = 100) String name, @NotNull String color, @NotNull String category) {
    }

    /** Every field is optional; a missing field is left as it is. */
    record UpdateStatusRequest(@Size(max = 100) String name, String color, String category) {
    }

    /** Every status of the workspace, each exactly once, in the order the board should show them. */
    record ReorderRequest(@NotNull List<UUID> ids) {
    }

    @GetMapping
    List<StatusResponse> list(CurrentUser user, @PathVariable UUID workspaceId) {
        return statuses.list(user.id(), workspaceId).stream().map(StatusResponse::from).toList();
    }

    @PostMapping
    ResponseEntity<StatusResponse> create(
            CurrentUser user, @PathVariable UUID workspaceId, @Valid @RequestBody CreateStatusRequest request) {
        CreateStatus command = new CreateStatus(
                request.name(), StatusColor.fromCode(request.color()), StatusCategory.fromCode(request.category()));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(StatusResponse.from(statuses.create(user.id(), workspaceId, command)));
    }

    @PatchMapping("/{statusId}")
    StatusResponse update(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID statusId,
            @Valid @RequestBody UpdateStatusRequest request) {
        UpdateStatus command = new UpdateStatus(
                request.name(),
                request.color() == null ? null : StatusColor.fromCode(request.color()),
                request.category() == null ? null : StatusCategory.fromCode(request.category()));
        return StatusResponse.from(statuses.update(user.id(), workspaceId, statusId, command));
    }

    /** {@code moveTo} says where the issues of the status go; it is required when the status has any. */
    @DeleteMapping("/{statusId}")
    ResponseEntity<Void> delete(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID statusId,
            @RequestParam(required = false) UUID moveTo) {
        statuses.delete(user.id(), workspaceId, statusId, moveTo);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/order")
    List<StatusResponse> reorder(
            CurrentUser user, @PathVariable UUID workspaceId, @Valid @RequestBody ReorderRequest request) {
        return statuses.reorder(user.id(), workspaceId, request.ids()).stream()
                .map(StatusResponse::from)
                .toList();
    }
}
