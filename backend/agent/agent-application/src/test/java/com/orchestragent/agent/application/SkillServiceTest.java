package com.orchestragent.agent.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.agent.application.AgentService.AgentDetails;
import com.orchestragent.agent.application.Fakes.FakeAccess;
import com.orchestragent.agent.application.Fakes.FakeUsers;
import com.orchestragent.agent.application.Fakes.InMemoryAgents;
import com.orchestragent.agent.application.Fakes.InMemoryAvatarStorage;
import com.orchestragent.agent.application.Fakes.InMemoryRuntimes;
import com.orchestragent.agent.application.Fakes.InMemorySkills;
import com.orchestragent.agent.application.Fakes.MutableClock;
import com.orchestragent.agent.application.RuntimeService.ProviderInfo;
import com.orchestragent.agent.application.TaskFakes.RecordingTaskControl;
import com.orchestragent.agent.application.Views.AgentView;
import com.orchestragent.agent.application.Views.SkillView;
import com.orchestragent.agent.domain.Skill;
import com.orchestragent.identity.contract.UserView;
import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.shared.error.ForbiddenException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.shared.error.ValidationException;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SkillServiceTest {

    private static final String REVIEW = "---\nname: code-review\ndescription: Reviews a change.\n---\nBe kind.\n";
    private static final String RELEASE = "---\nname: release\ndescription: Ships it.\n---\nShip.\n";

    private final InMemoryAgents agents = new InMemoryAgents();
    private final InMemoryRuntimes runtimes = new InMemoryRuntimes();
    private final InMemorySkills skills = new InMemorySkills();
    private final FakeAccess access = new FakeAccess();
    private final FakeUsers users = new FakeUsers();
    private final MutableClock clock = new MutableClock();
    private final AgentService agentService = new AgentService(
            agents, runtimes, skills, new InMemoryAvatarStorage(), access, users, new RecordingTaskControl(), clock);
    private final RuntimeService runtimeService = new RuntimeService(runtimes, access, users, clock);
    private final SkillService service = new SkillService(skills, agents, access, clock);

    private final UserView owner = users.add("Olivia");
    private final UserView admin = users.add("Adam");
    private final UserView mia = users.add("Mia");
    private final UserView max = users.add("Max");
    private final UserView outsider = users.add("Otto");
    private final UUID workspace = UUID.randomUUID();
    private final UUID otherWorkspace = UUID.randomUUID();
    private final AgentView agent;

    {
        access.join(workspace, owner.id(), WorkspaceRole.OWNER);
        access.join(workspace, admin.id(), WorkspaceRole.ADMIN);
        access.join(workspace, mia.id(), WorkspaceRole.MEMBER);
        access.join(workspace, max.id(), WorkspaceRole.MEMBER);
        access.join(otherWorkspace, outsider.id(), WorkspaceRole.OWNER);
        UUID run = runtimeService
                .register(mia.id(), workspace, "mia-pc", "Mia's PC", List.of(new ProviderInfo("claude", "1.0")))
                .getFirst().id();
        agent = agentService.create(mia.id(), workspace, new AgentDetails("Builder", "", run, null));
    }

    private SkillView add(String text) {
        return service.create(mia.id(), workspace, agent.id(), text);
    }

    // ---- create and list ---------------------------------------------------------------------------------

    @Test
    void theCreatorAddsASkillAndItsNameAndDescriptionAreReadFromTheText() {
        SkillView created = add(REVIEW);

        assertThat(created.name()).isEqualTo("code-review");
        assertThat(created.description()).isEqualTo("Reviews a change.");
        assertThat(created.content()).isEqualTo(REVIEW);
        assertThat(created.updatedAt()).isEqualTo(clock.instant());
        assertThat(skills.stored).hasSize(1);
    }

    @Test
    void membersListTheSkillsByNameAndTheAgentCountsThem() {
        add(RELEASE);
        add(REVIEW);

        assertThat(service.list(max.id(), workspace, agent.id())).extracting(SkillView::name).containsExactly("code-review", "release");
        assertThat(agentService.get(max.id(), workspace, agent.id()).skillCount()).isEqualTo(2);
    }

    @Test
    void anAdminAndAnOwnerMayAddSkillsToAnAgentOfSomeoneElse() {
        service.create(admin.id(), workspace, agent.id(), REVIEW);
        service.create(owner.id(), workspace, agent.id(), RELEASE);

        assertThat(skills.stored).hasSize(2);
    }

    @Test
    void anotherPlainMemberCannotChangeTheSkillsButCanReadThem() {
        SkillView existing = add(REVIEW);

        assertThatThrownBy(() -> service.create(max.id(), workspace, agent.id(), RELEASE)).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.update(max.id(), workspace, agent.id(), existing.id(), RELEASE)).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.delete(max.id(), workspace, agent.id(), existing.id())).isInstanceOf(ForbiddenException.class);

        assertThat(service.list(max.id(), workspace, agent.id())).hasSize(1);
        assertThat(skills.stored.values()).singleElement().satisfies(skill -> assertThat(skill.name()).isEqualTo("code-review"));
    }

    @Test
    void anOutsiderLearnsNothingAboutTheAgent() {
        assertThatThrownBy(() -> service.list(outsider.id(), workspace, agent.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.create(outsider.id(), workspace, agent.id(), REVIEW)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void anAgentOfAnotherWorkspaceIsNotReachableThroughThisOne() {
        access.join(otherWorkspace, mia.id(), WorkspaceRole.OWNER);

        assertThatThrownBy(() -> service.list(mia.id(), otherWorkspace, agent.id()))
                .isInstanceOf(NotFoundException.class)
                .extracting("code")
                .isEqualTo("agent.not_found");
    }

    @Test
    void aBadTextIsRefusedWithTheMatchingCodeAndNothingIsStored() {
        assertThatThrownBy(() -> add("no frontmatter")).isInstanceOf(ValidationException.class).extracting("code").isEqualTo("skill.invalid_format");
        assertThatThrownBy(() -> add("---\nname: Bad Name\ndescription: d\n---\n")).isInstanceOf(ValidationException.class)
                .extracting("code").isEqualTo("skill.invalid_name");
        assertThatThrownBy(() -> add("---\nname: fine\n---\n")).isInstanceOf(ValidationException.class)
                .extracting("code").isEqualTo("skill.invalid_description");
        assertThatThrownBy(() -> add("---\nname: a\ndescription: d\n---\n" + "x".repeat(Skill.MAX_CONTENT_LENGTH)))
                .isInstanceOf(ValidationException.class).extracting("code").isEqualTo("skill.too_large");
        assertThat(skills.stored).isEmpty();
    }

    @Test
    void aNameIsUniqueForTheAgentButAnotherAgentMayUseIt() {
        add(REVIEW);

        assertThatThrownBy(() -> add(REVIEW.replace("Be kind.", "Different body.")))
                .isInstanceOf(ConflictException.class)
                .extracting("code")
                .isEqualTo("skill.name_taken");

        UUID run = runtimes.findByWorkspace(workspace).getFirst().id().value();
        AgentView other = agentService.create(mia.id(), workspace, new AgentDetails("Other", "", run, null));
        assertThat(service.create(mia.id(), workspace, other.id(), REVIEW).name()).isEqualTo("code-review");
    }

    @Test
    void anAgentHasAtMostTwentySkills() {
        for (int i = 1; i <= Skill.MAX_PER_AGENT; i++) {
            add("---\nname: skill-" + i + "\ndescription: d\n---\n");
        }

        assertThatThrownBy(() -> add(REVIEW))
                .isInstanceOf(ConflictException.class)
                .extracting("code")
                .isEqualTo("skill.limit_reached");
        assertThat(skills.stored).hasSize(Skill.MAX_PER_AGENT);
    }

    // ---- update and delete -------------------------------------------------------------------------------

    @Test
    void editingReplacesTheTextAndTheNameFollowsIt() {
        SkillView existing = add(REVIEW);
        clock.advance(java.time.Duration.ofMinutes(5));

        SkillView updated = service.update(mia.id(), workspace, agent.id(), existing.id(),
                "---\nname: security-review\ndescription: Looks for holes.\n---\nCheck inputs.\n");

        assertThat(updated.id()).isEqualTo(existing.id());
        assertThat(updated.name()).isEqualTo("security-review");
        assertThat(updated.description()).isEqualTo("Looks for holes.");
        assertThat(updated.updatedAt()).isEqualTo(clock.instant());
        assertThat(skills.stored).hasSize(1);
    }

    @Test
    void aSkillMayKeepItsOwnNameWhileItsBodyChanges() {
        SkillView existing = add(REVIEW);

        SkillView updated = service.update(mia.id(), workspace, agent.id(), existing.id(), REVIEW.replace("Be kind.", "Be firm."));

        assertThat(updated.content()).contains("Be firm.");
    }

    @Test
    void renamingToTheNameOfAnotherSkillIsAConflictAndLeavesTheSkillAsItWas() {
        SkillView review = add(REVIEW);
        add(RELEASE);

        assertThatThrownBy(() -> service.update(mia.id(), workspace, agent.id(), review.id(), RELEASE))
                .isInstanceOf(ConflictException.class)
                .extracting("code")
                .isEqualTo("skill.name_taken");

        assertThat(service.list(mia.id(), workspace, agent.id())).extracting(SkillView::content).contains(REVIEW);
    }

    @Test
    void aRefusedEditLeavesTheSkillAsItWas() {
        SkillView existing = add(REVIEW);

        assertThatThrownBy(() -> service.update(mia.id(), workspace, agent.id(), existing.id(), "---\nname: Bad\ndescription: d\n---\n"))
                .isInstanceOf(ValidationException.class);

        assertThat(service.list(mia.id(), workspace, agent.id()).getFirst().content()).isEqualTo(REVIEW);
    }

    @Test
    void aSkillIsDeleted() {
        SkillView existing = add(REVIEW);

        service.delete(mia.id(), workspace, agent.id(), existing.id());

        assertThat(skills.stored).isEmpty();
        assertThat(agentService.get(mia.id(), workspace, agent.id()).skillCount()).isZero();
    }

    @Test
    void anUnknownSkillOrOneOfAnotherAgentIsNotFound() {
        UUID run = runtimes.findByWorkspace(workspace).getFirst().id().value();
        AgentView other = agentService.create(mia.id(), workspace, new AgentDetails("Other", "", run, null));
        SkillView theirs = service.create(mia.id(), workspace, other.id(), RELEASE);

        assertThatThrownBy(() -> service.update(mia.id(), workspace, agent.id(), UUID.randomUUID(), REVIEW))
                .isInstanceOf(NotFoundException.class).extracting("code").isEqualTo("skill.not_found");
        assertThatThrownBy(() -> service.update(mia.id(), workspace, agent.id(), theirs.id(), REVIEW))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.delete(mia.id(), workspace, agent.id(), theirs.id()))
                .isInstanceOf(NotFoundException.class);
        assertThat(skills.stored).hasSize(1);
    }

    @Test
    void anArchivedAgentsSkillsAreFrozenButStillReadable() {
        SkillView existing = add(REVIEW);
        agentService.archive(mia.id(), workspace, agent.id());

        assertThatThrownBy(() -> add(RELEASE)).isInstanceOf(ConflictException.class).extracting("code").isEqualTo("agent.archived");
        assertThatThrownBy(() -> service.update(mia.id(), workspace, agent.id(), existing.id(), REVIEW.replace("kind", "firm")))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> service.delete(mia.id(), workspace, agent.id(), existing.id())).isInstanceOf(ConflictException.class);

        assertThat(service.list(max.id(), workspace, agent.id())).hasSize(1);
    }
}
