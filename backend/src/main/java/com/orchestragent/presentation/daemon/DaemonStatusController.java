package com.orchestragent.presentation.daemon;

import com.orchestragent.domain.issue.enums.MoveDirection;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.interfaces.service.IStatusService;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.presentation.daemon.request.CreateStatusRequest;
import com.orchestragent.presentation.daemon.request.EditStatusRequest;
import com.orchestragent.presentation.daemon.request.MoveStatusRequest;
import com.orchestragent.presentation.daemon.response.StatusResponse;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** orchestragent status ...: the same use cases and rules as the web app, with the role of the person who connected the
 * machine.
 */
@RestController
@RequestMapping("/api/daemon/workspaces/{id}/statuses")
class DaemonStatusController {

    private final ICurrentUser currentUser;
    private final IStatusService statuses;

    DaemonStatusController(ICurrentUser currentUser, IStatusService statuses) {
        this.currentUser = currentUser;
        this.statuses = statuses;
    }

    @GetMapping
    List<StatusResponse> list(@PathVariable UUID id) {
        return statuses.list(me(), new WorkspaceId(id)).stream().map(StatusResponse::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    StatusResponse create(@PathVariable UUID id, @RequestBody CreateStatusRequest request) {
        return StatusResponse.of(statuses.create(me(), new WorkspaceId(id), new StatusName(request.name()),
                StatusColor.of(request.color()), StatusCategory.of(request.category())));
    }

    @PatchMapping("/{statusId}")
    StatusResponse edit(@PathVariable UUID id, @PathVariable UUID statusId, @RequestBody EditStatusRequest request) {
        return StatusResponse.of(statuses.edit(me(), new WorkspaceId(id), new StatusId(statusId),
                Optional.ofNullable(request.name()).map(StatusName::new),
                Optional.ofNullable(request.color()).map(StatusColor::of),
                Optional.ofNullable(request.category()).map(StatusCategory::of)));
    }

    @PostMapping("/{statusId}/move")
    List<StatusResponse> move(@PathVariable UUID id, @PathVariable UUID statusId,
                              @RequestBody MoveStatusRequest request) {
        return statuses.move(me(), new WorkspaceId(id), new StatusId(statusId), MoveDirection.of(request.direction()))
                .stream().map(StatusResponse::of).toList();
    }

    @DeleteMapping("/{statusId}")
    ResponseEntity<Void> delete(@PathVariable UUID id, @PathVariable UUID statusId) {
        statuses.delete(me(), new WorkspaceId(id), new StatusId(statusId));
        return ResponseEntity.noContent().build();
    }

    private UserId me() {
        return currentUser.require().userId();
    }
}
