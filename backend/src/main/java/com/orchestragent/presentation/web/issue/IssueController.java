package com.orchestragent.presentation.web.issue;

import com.orchestragent.domain.identity.entity.User;
import com.orchestragent.domain.identity.interfaces.service.IUserService;
import com.orchestragent.domain.issue.entity.Issue;
import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.issue.interfaces.service.IIssueService;
import com.orchestragent.domain.issue.valueobject.IssueDescription;
import com.orchestragent.domain.issue.valueobject.IssueDetails;
import com.orchestragent.domain.issue.valueobject.IssueEdit;
import com.orchestragent.domain.issue.valueobject.IssueFilter;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.IssueList;
import com.orchestragent.domain.issue.valueobject.IssueTitle;
import com.orchestragent.domain.issue.valueobject.IssueView;
import com.orchestragent.domain.issue.valueobject.NewIssue;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.interfaces.gateway.ICurrentUser;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.presentation.web.issue.request.CreateIssueRequest;
import com.orchestragent.presentation.web.issue.request.EditIssueRequest;
import com.orchestragent.presentation.web.issue.response.IssueDetailsResponse;
import com.orchestragent.presentation.web.issue.response.IssueEventResponse;
import com.orchestragent.presentation.web.issue.response.IssueListResponse;
import com.orchestragent.presentation.web.issue.response.IssueResponse;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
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

/** Issues of one workspace. An issue is addressed by its key, which never changes. */
@RestController
@RequestMapping("/api/workspaces/{id}/issues")
class IssueController {

    /** The value of the filter {@code assignee} for issues without one. */
    private static final String NOBODY = "none";

    private final ICurrentUser currentUser;
    private final IIssueService issues;
    private final IUserService users;

    IssueController(ICurrentUser currentUser, IIssueService issues, IUserService users) {
        this.currentUser = currentUser;
        this.issues = issues;
        this.users = users;
    }

    @GetMapping
    IssueListResponse list(@PathVariable UUID id, @RequestParam(defaultValue = "false") boolean mine,
                           @RequestParam(defaultValue = "") List<String> project,
                           @RequestParam(defaultValue = "") List<UUID> status,
                           @RequestParam(defaultValue = "") List<String> assignee,
                           @RequestParam(defaultValue = "") List<String> priority) {
        IssueList found = issues.list(me(), new WorkspaceId(id), new IssueFilter(mine,
                set(project.stream().map(ProjectKey::inAddress)), set(status.stream().map(StatusId::new)),
                set(assignee.stream().filter(a -> !a.equals(NOBODY)).map(IssueController::person)),
                assignee.contains(NOBODY), set(priority.stream().map(Priority::of))));
        Map<UserId, User> people = people(found.issues().stream().flatMap(IssueController::peopleOf));
        return new IssueListResponse(found.issues().stream().map(i -> IssueResponse.of(i, people)).toList(), found.more());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    IssueResponse create(@PathVariable UUID id, @RequestBody CreateIssueRequest request) {
        return response(issues.create(me(), new WorkspaceId(id), new NewIssue(ProjectKey.inAddress(request.project()),
                new IssueTitle(request.title()), new IssueDescription(request.description()),
                Optional.ofNullable(request.statusId()).map(StatusId::new),
                Optional.ofNullable(request.priority()).map(Priority::of).orElse(Priority.NONE),
                Optional.ofNullable(request.assigneeId()).map(UserId::new))));
    }

    @GetMapping("/{key}")
    IssueDetailsResponse get(@PathVariable UUID id, @PathVariable String key) {
        IssueDetails found = issues.get(me(), new WorkspaceId(id), IssueKey.inAddress(key));
        Map<UserId, User> people = people(Stream.concat(peopleOf(found.view()),
                found.events().stream().flatMap(IssueController::peopleOf)));
        return new IssueDetailsResponse(IssueResponse.of(found.view(), people), found.description().value(),
                found.events().stream().map(e -> IssueEventResponse.of(e, people)).toList());
    }

    @PatchMapping("/{key}")
    IssueResponse edit(@PathVariable UUID id, @PathVariable String key, @RequestBody EditIssueRequest request) {
        return response(issues.edit(me(), new WorkspaceId(id), IssueKey.inAddress(key), new IssueEdit(
                Optional.ofNullable(request.title()).map(IssueTitle::new),
                Optional.ofNullable(request.description()).map(IssueDescription::new),
                Optional.ofNullable(request.statusId()).map(StatusId::new),
                Optional.ofNullable(request.priority()).map(Priority::of),
                request.assigneeId() != null,
                Optional.ofNullable(request.assigneeId()).filter(a -> !a.isNull()).map(a -> person(a.asString("")))),
                ChangeSource.WEB));
    }

    @DeleteMapping("/{key}")
    ResponseEntity<Void> delete(@PathVariable UUID id, @PathVariable String key) {
        issues.delete(me(), new WorkspaceId(id), IssueKey.inAddress(key));
        return ResponseEntity.noContent().build();
    }

    private IssueResponse response(IssueView view) {
        return IssueResponse.of(view, people(peopleOf(view)));
    }

    private Map<UserId, User> people(Stream<UserId> ids) {
        return users.findAll(ids.collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(User::id, Function.identity()));
    }

    private static Stream<UserId> peopleOf(IssueView view) {
        Issue issue = view.issue();
        return Stream.concat(Stream.of(issue.creator()), issue.assignee().stream());
    }

    private static Stream<UserId> peopleOf(IssueEvent e) {
        return Stream.concat(Stream.of(e.actor()), Stream.concat(e.assigneeFrom().stream(), e.assigneeTo().stream()));
    }

    private static UserId person(String id) {
        try {
            return new UserId(UUID.fromString(id));
        } catch (IllegalArgumentException e) {
            throw new DomainException(ErrorKind.INVALID, "issue.invalid_assignee",
                    "The assignee must be the ID of a person, or nobody.");
        }
    }

    private static <T> Set<T> set(Stream<T> values) {
        return values.collect(Collectors.toSet());
    }

    private UserId me() {
        return currentUser.require().userId();
    }
}
