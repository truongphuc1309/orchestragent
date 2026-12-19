package com.orchestragent.presentation.web.issue;

import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.MoveDirection;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.interfaces.service.IStatusService;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.presentation.web.issue.request.CreateStatusRequest;
import com.orchestragent.presentation.web.issue.request.EditStatusRequest;
import com.orchestragent.presentation.web.issue.request.MoveStatusRequest;
import com.orchestragent.presentation.web.issue.response.StatusResponse;
import java.util.List;
import java.util.Map;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Statuses of one workspace, always in the order of the board. */
@RestController
@RequestMapping("/api/workspaces/{id}/statuses")
class StatusController {

    private final ICurrentUser currentUser;
    private final IStatusService statuses;

    StatusController(ICurrentUser currentUser, IStatusService statuses) {
        this.currentUser = currentUser;
        this.statuses = statuses;
    }

    @GetMapping
    List<StatusResponse> list(@PathVariable UUID id) {
        return counted(id, statuses.list(me(), new WorkspaceId(id)));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    StatusResponse create(@PathVariable UUID id, @RequestBody CreateStatusRequest request) {
        return counted(id, statuses.create(me(), new WorkspaceId(id), new StatusName(request.name()),
                StatusColor.of(request.color()), StatusCategory.of(request.category())));
    }

    @PatchMapping("/{statusId}")
    StatusResponse edit(@PathVariable UUID id, @PathVariable UUID statusId, @RequestBody EditStatusRequest request) {
        return counted(id, statuses.edit(me(), new WorkspaceId(id), new StatusId(statusId),
                Optional.ofNullable(request.name()).map(StatusName::new),
                Optional.ofNullable(request.color()).map(StatusColor::of),
                Optional.ofNullable(request.category()).map(StatusCategory::of)));
    }

    @PostMapping("/{statusId}/move")
    List<StatusResponse> move(@PathVariable UUID id, @PathVariable UUID statusId,
                              @RequestBody MoveStatusRequest request) {
        return counted(id, statuses.move(me(), new WorkspaceId(id), new StatusId(statusId),
                MoveDirection.of(request.direction())));
    }

    @DeleteMapping("/{statusId}")
    ResponseEntity<Void> delete(@PathVariable UUID id, @PathVariable UUID statusId,
                                @RequestParam(required = false) UUID moveIssuesTo) {
        statuses.delete(me(), new WorkspaceId(id), new StatusId(statusId),
                Optional.ofNullable(moveIssuesTo).map(StatusId::new), ChangeSource.WEB);
        return ResponseEntity.noContent().build();
    }

    private List<StatusResponse> counted(UUID id, List<Status> some) {
        Map<StatusId, Integer> counts = statuses.issueCounts(me(), new WorkspaceId(id));
        return some.stream().map(s -> StatusResponse.of(s, counts.getOrDefault(s.id(), 0))).toList();
    }

    private StatusResponse counted(UUID id, Status status) {
        return counted(id, List.of(status)).getFirst();
    }

    private UserId me() {
        return currentUser.require().userId();
    }
}
