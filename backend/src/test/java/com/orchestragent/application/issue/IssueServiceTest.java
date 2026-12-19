package com.orchestragent.application.issue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.application.workspace.MemberService;
import com.orchestragent.application.workspace.WorkspaceAccess;
import com.orchestragent.domain.issue.entity.IssueEvent;
import com.orchestragent.domain.issue.entity.Project;
import com.orchestragent.domain.issue.entity.Status;
import com.orchestragent.domain.issue.enums.ChangeSource;
import com.orchestragent.domain.issue.enums.IssueEventKind;
import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.issue.enums.StatusCategory;
import com.orchestragent.domain.issue.enums.StatusColor;
import com.orchestragent.domain.issue.valueobject.IssueDescription;
import com.orchestragent.domain.issue.valueobject.IssueDetails;
import com.orchestragent.domain.issue.valueobject.IssueEdit;
import com.orchestragent.domain.issue.valueobject.IssueFilter;
import com.orchestragent.domain.issue.valueobject.IssueKey;
import com.orchestragent.domain.issue.valueobject.IssueTitle;
import com.orchestragent.domain.issue.valueobject.IssueView;
import com.orchestragent.domain.issue.valueobject.NewIssue;
import com.orchestragent.domain.issue.valueobject.ProjectDescription;
import com.orchestragent.domain.issue.valueobject.ProjectId;
import com.orchestragent.domain.issue.valueobject.ProjectKey;
import com.orchestragent.domain.issue.valueobject.ProjectName;
import com.orchestragent.domain.issue.valueobject.StatusId;
import com.orchestragent.domain.issue.valueobject.StatusName;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.shared.valueobject.UserId;
import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.enums.Role;
import com.orchestragent.domain.workspace.valueobject.WorkspaceId;
import com.orchestragent.support.IssueFakes.InMemoryIssues;
import com.orchestragent.support.IssueFakes.InMemoryProjects;
import com.orchestragent.support.IssueFakes.InMemoryStatuses;
import com.orchestragent.support.MutableClock;
import com.orchestragent.support.WorkspaceFakes.InMemoryMembers;
import com.orchestragent.support.WorkspaceFakes.InMemoryWorkspaces;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class IssueServiceTest {

    private static final Instant T0 = Instant.parse("2026-12-01T10:00:00Z");
    private static final ProjectKey WEB = new ProjectKey("WEB");
    private static final ProjectKey LEG = new ProjectKey("LEG");
    private static final IssueFilter ALL = new IssueFilter(false, Set.of(), Set.of(), Set.of(), false, Set.of());

    private final InMemoryMembers members = new InMemoryMembers();
    private final InMemoryProjects projects = new InMemoryProjects();
    private final InMemoryStatuses statuses = new InMemoryStatuses();
    private final InMemoryIssues issues = new InMemoryIssues();
    private final WorkspaceAccess access = new WorkspaceAccess(members);
    private final IssueService service = new IssueService(issues, projects, statuses, access,
            new MemberService(new InMemoryWorkspaces(), members, access), new MutableClock(), UUID::randomUUID);

    private final UserId ana = new UserId(UUID.randomUUID());
    private final UserId adam = new UserId(UUID.randomUUID());
    private final UserId lena = new UserId(UUID.randomUUID());
    private final UserId minh = new UserId(UUID.randomUUID());
    private final UserId stranger = new UserId(UUID.randomUUID());
    private final WorkspaceId acme = new WorkspaceId(UUID.randomUUID());

    @BeforeEach
    void setUp() {
        members.insert(new Member(acme, ana, Role.OWNER, T0, Optional.empty()));
        members.insert(new Member(acme, adam, Role.ADMIN, T0, Optional.empty()));
        members.insert(new Member(acme, lena, Role.MEMBER, T0, Optional.empty()));
        members.insert(new Member(acme, minh, Role.MEMBER, T0, Optional.empty()));
        for (ProjectKey key : List.of(WEB, LEG)) {
            projects.insert(new Project(new ProjectId(UUID.randomUUID()), acme, key, new ProjectName("Website"),
                    new ProjectDescription(""), Optional.empty(), T0));
        }
    }

    private static void failsWith(String code, ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    private static NewIssue titled(ProjectKey project, String title) {
        return new NewIssue(project, new IssueTitle(title), new IssueDescription(""), Optional.empty(), Priority.NONE,
                Optional.empty());
    }

    private static NewIssue assignedTo(UserId person) {
        return new NewIssue(WEB, new IssueTitle("Work"), new IssueDescription(""), Optional.empty(), Priority.HIGH,
                Optional.of(person));
    }

    private IssueKey create(UserId caller, String title) {
        return service.create(caller, acme, titled(WEB, title)).issue().key();
    }

    private static IssueEdit nothing() {
        return new IssueEdit(Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty(), false,
                Optional.empty());
    }

    private static IssueEdit status(StatusId status) {
        return new IssueEdit(Optional.empty(), Optional.empty(), Optional.of(status), Optional.empty(), false,
                Optional.empty());
    }

    private static IssueEdit assignee(Optional<UserId> person) {
        return new IssueEdit(Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty(), true, person);
    }

    private IssueView edit(UserId caller, IssueKey key, IssueEdit edit) {
        return service.edit(caller, acme, key, edit, ChangeSource.WEB);
    }

    private StatusId statusId(String name) {
        return statuses.rows.stream().filter(s -> s.name().value().equals(name)).findFirst().orElseThrow().id();
    }

    private List<String> listed(UserId caller, IssueFilter filter) {
        return service.list(caller, acme, filter).issues().stream().map(v -> v.issue().key().value()).toList();
    }

    @Test
    void anIssueWithOnlyATitleGetsTheDefaultsAndTheWorkspaceItsStatuses() {
        assertThat(statuses.rows).isEmpty();
        IssueView created = service.create(lena, acme, titled(WEB, "Document pagination"));
        assertThat(created.issue().key().value()).isEqualTo("WEB-1");
        assertThat(created.status().name().value()).isEqualTo("To do");
        assertThat(created.issue().priority()).isEqualTo(Priority.NONE);
        assertThat(created.issue().assignee()).isEmpty();
        assertThat(created.issue().creator()).isEqualTo(lena);
        assertThat(statuses.rows).hasSize(3);

        IssueDetails page = service.get(minh, acme, created.issue().key());
        assertThat(page.view()).isEqualTo(created);
        assertThat(page.description().value()).isEmpty();
        assertThat(page.events()).isEmpty();
    }

    @Test
    void numbersCountPerProjectAndAreNotUsedAgain() {
        create(ana, "One");
        IssueKey two = create(ana, "Two");
        assertThat(service.create(ana, acme, titled(LEG, "Other")).issue().key().value()).isEqualTo("LEG-1");
        service.delete(ana, acme, two);
        assertThat(create(ana, "Three").value()).isEqualTo("WEB-3");
    }

    @Test
    void whatIsGivenMustExist() {
        failsWith("project.not_found", () -> service.create(ana, acme, titled(new ProjectKey("NOPE"), "Work")));
        failsWith("member.not_found", () -> service.create(ana, acme, assignedTo(stranger)));
        failsWith("status.not_found", () -> service.create(ana, acme, new NewIssue(WEB, new IssueTitle("Work"),
                new IssueDescription(""), Optional.of(new StatusId(UUID.randomUUID())), Priority.NONE, Optional.empty())));
        assertThat(issues.rows).isEmpty();
        IssueKey key = create(ana, "Work");
        failsWith("status.not_found", () -> edit(ana, key, status(new StatusId(UUID.randomUUID()))));
        failsWith("member.not_found", () -> edit(ana, key, assignee(Optional.of(stranger))));
        failsWith("issue.not_found", () -> edit(ana, new IssueKey(WEB, 9), nothing()));
        assertThat(issues.events).isEmpty();
    }

    @Test
    void everyMemberChangesOneValueAndTheOthersStay() {
        IssueKey key = service.create(ana, acme, assignedTo(minh)).issue().key();
        edit(lena, key, new IssueEdit(Optional.of(new IssueTitle("Better")), Optional.empty(), Optional.empty(),
                Optional.empty(), false, Optional.empty()));
        edit(lena, key, new IssueEdit(Optional.empty(), Optional.of(new IssueDescription("**Why**")), Optional.empty(),
                Optional.empty(), false, Optional.empty()));
        edit(lena, key, new IssueEdit(Optional.empty(), Optional.empty(), Optional.empty(), Optional.of(Priority.LOW),
                false, Optional.empty()));
        assertThat(service.get(lena, acme, key).events()).isEmpty();
        IssueView moved = edit(lena, key, status(statusId("Done")));
        assertThat(moved.status().name().value()).isEqualTo("Done");
        assertThat(edit(lena, key, status(statusId("To do"))).status().name().value()).isEqualTo("To do");

        IssueDetails page = service.get(lena, acme, key);
        assertThat(page.view().issue().title().value()).isEqualTo("Better");
        assertThat(page.description().value()).isEqualTo("**Why**");
        assertThat(page.view().issue().priority()).isEqualTo(Priority.LOW);
        assertThat(page.view().issue().assignee()).contains(minh);
        assertThat(page.view().issue().creator()).isEqualTo(ana);
    }

    @Test
    void theActivityTellsMovesAndAssignments() {
        IssueKey key = create(ana, "Work");
        edit(ana, key, assignee(Optional.of(minh)));
        service.edit(minh, acme, key, status(statusId("In Progress")), ChangeSource.CLI);
        edit(ana, key, assignee(Optional.empty()));
        List<IssueEvent> events = service.get(ana, acme, key).events();
        assertThat(events).extracting(IssueEvent::kind).containsExactly(IssueEventKind.ASSIGNEE, IssueEventKind.STATUS,
                IssueEventKind.ASSIGNEE);
        assertThat(events).extracting(IssueEvent::actor).containsExactly(ana, minh, ana);
        assertThat(events).extracting(IssueEvent::source).containsExactly(ChangeSource.WEB, ChangeSource.CLI,
                ChangeSource.WEB);
        assertThat(events.get(0).assigneeFrom()).isEmpty();
        assertThat(events.get(0).assigneeTo()).contains(minh);
        assertThat(events.get(1).statusFrom()).contains(new StatusName("To do"));
        assertThat(events.get(1).statusTo()).contains(new StatusName("In Progress"));
        assertThat(events.get(2).assigneeFrom()).contains(minh);
        assertThat(events.get(2).assigneeTo()).isEmpty();
    }

    @Test
    void theSameValuesAgainWriteNothing() {
        IssueKey key = service.create(ana, acme, assignedTo(minh)).issue().key();
        edit(ana, key, nothing());
        edit(ana, key, new IssueEdit(Optional.of(new IssueTitle("Work")), Optional.of(new IssueDescription("")),
                Optional.of(statusId("To do")), Optional.of(Priority.HIGH), true, Optional.of(minh)));
        assertThat(issues.events).isEmpty();
        assertThat(issues.updates).isZero();
    }

    @Test
    void anIssueOfSomebodyWhoLeftCanStillBeChanged() {
        IssueKey key = service.create(ana, acme, assignedTo(minh)).issue().key();
        members.rows.removeIf(m -> m.userId().equals(minh));
        assertThat(edit(ana, key, status(statusId("Done"))).issue().assignee()).contains(minh);
        edit(ana, key, assignee(Optional.empty()));
        failsWith("member.not_found", () -> edit(ana, key, assignee(Optional.of(minh))));
    }

    @Test
    void creatorsAdminsAndOwnersDelete() {
        IssueKey lenas = create(lena, "Mine");
        failsWith("issue.forbidden", () -> service.delete(minh, acme, lenas));
        assertThat(listed(minh, ALL)).containsExactly("WEB-1");
        service.delete(lena, acme, lenas);
        service.delete(adam, acme, create(lena, "Two"));
        service.delete(ana, acme, create(lena, "Three"));
        assertThat(issues.rows).isEmpty();
        failsWith("issue.not_found", () -> service.get(lena, acme, lenas));
        failsWith("issue.not_found", () -> service.delete(lena, acme, lenas));
    }

    @Test
    void anArchivedProjectIsReadOnly() {
        IssueKey old = service.create(ana, acme, titled(LEG, "Old")).issue().key();
        projects.archive(acme, LEG, T0);
        failsWith("project.archived", () -> service.create(ana, acme, titled(LEG, "New")));
        failsWith("project.archived", () -> edit(ana, old, status(statusId("Done"))));
        failsWith("project.archived", () -> service.delete(ana, acme, old));
        assertThat(service.get(lena, acme, old).view().project().isArchived()).isTrue();
        assertThat(listed(lena, ALL)).isEmpty();
        assertThat(listed(lena, new IssueFilter(false, Set.of(LEG), Set.of(), Set.of(), false, Set.of())))
                .containsExactly("LEG-1");
        projects.restore(acme, LEG);
        assertThat(listed(lena, ALL)).containsExactly("LEG-1");
    }

    @Test
    void mineIsWhatIsAssignedToMeOrCreatedByMe() {
        service.create(ana, acme, assignedTo(minh));
        create(minh, "Two");
        create(lena, "Three");
        IssueFilter mine = new IssueFilter(true, Set.of(), Set.of(), Set.of(), false, Set.of());
        assertThat(listed(ana, mine)).containsExactly("WEB-1");
        assertThat(listed(minh, mine)).containsExactly("WEB-1", "WEB-2");
        assertThat(listed(adam, mine)).isEmpty();
        assertThat(listed(adam, ALL)).hasSize(3);
    }

    @Test
    void aListIsLimitedAndSaysSo() {
        for (int i = 0; i < 500; i++) {
            create(ana, "Issue " + i);
        }
        assertThat(service.list(ana, acme, ALL).issues()).hasSize(500);
        assertThat(service.list(ana, acme, ALL).more()).isFalse();
        create(ana, "One more");
        assertThat(service.list(ana, acme, ALL).issues()).hasSize(500);
        assertThat(service.list(ana, acme, ALL).more()).isTrue();
        failsWith("project.not_found", () -> service.list(ana, acme,
                new IssueFilter(false, Set.of(WEB, new ProjectKey("NOPE")), Set.of(), Set.of(), false, Set.of())));
    }

    @Test
    void outsidersFindNothing() {
        IssueKey key = create(ana, "Secret");
        failsWith("workspace.not_found", () -> service.list(stranger, acme, ALL));
        failsWith("workspace.not_found", () -> service.get(stranger, acme, key));
        failsWith("workspace.not_found", () -> service.create(stranger, acme, titled(WEB, "Mine")));
        failsWith("workspace.not_found", () -> edit(stranger, key, nothing()));
        failsWith("workspace.not_found", () -> service.delete(stranger, acme, key));
        assertThat(issues.rows).hasSize(1);
    }

    @Test
    void theFirstStatusOfToDoIsTheDefaultWhateverItsName() {
        statuses.insert(new Status(new StatusId(UUID.randomUUID()), acme, new StatusName("Doing"), StatusColor.BLUE,
                StatusCategory.IN_PROGRESS, 0));
        statuses.insert(new Status(new StatusId(UUID.randomUUID()), acme, new StatusName("Later"), StatusColor.GREY,
                StatusCategory.TODO, 4));
        statuses.insert(new Status(new StatusId(UUID.randomUUID()), acme, new StatusName("Ideas"), StatusColor.GREY,
                StatusCategory.TODO, 2));
        assertThat(service.create(ana, acme, titled(WEB, "Work")).status().name().value()).isEqualTo("Ideas");
    }
}
