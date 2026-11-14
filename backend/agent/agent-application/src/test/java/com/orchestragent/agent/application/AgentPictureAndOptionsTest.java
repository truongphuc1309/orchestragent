package com.orchestragent.agent.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.agent.application.AgentService.AgentDetails;
import com.orchestragent.agent.application.AgentService.AvatarPicture;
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
import com.orchestragent.agent.contract.AgentDirectory;
import com.orchestragent.agent.contract.AgentSummary;
import com.orchestragent.agent.domain.Effort;
import com.orchestragent.agent.domain.PermissionMode;
import com.orchestragent.identity.contract.UserView;
import com.orchestragent.shared.error.ConflictException;
import com.orchestragent.shared.error.ForbiddenException;
import com.orchestragent.shared.error.NotFoundException;
import com.orchestragent.shared.error.ValidationException;
import com.orchestragent.workspace.contract.WorkspaceRole;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** What an agent asks its tool for (effort, permission mode) and its picture. */
class AgentPictureAndOptionsTest {

    private static final byte[] PNG = withSignature(new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'}, 64);
    private static final byte[] JPEG = withSignature(new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF}, 64);

    private final InMemoryAgents agents = new InMemoryAgents();
    private final InMemoryRuntimes runtimes = new InMemoryRuntimes();
    private final InMemoryAvatarStorage pictures = new InMemoryAvatarStorage();
    private final FakeAccess access = new FakeAccess();
    private final FakeUsers users = new FakeUsers();
    private final MutableClock clock = new MutableClock();
    private final AgentService service = new AgentService(
            agents, runtimes, new InMemorySkills(), pictures, access, users, new RecordingTaskControl(), clock);
    private final AgentDirectory directory = new AgentDirectoryService(agents);
    private final RuntimeService runtimeService = new RuntimeService(runtimes, access, users, clock);

    private final UserView admin = users.add("Adam");
    private final UserView mia = users.add("Mia");
    private final UserView max = users.add("Max");
    private final UserView outsider = users.add("Otto");
    private final UUID workspace = UUID.randomUUID();
    private final UUID otherWorkspace = UUID.randomUUID();
    private final UUID miasRuntime;

    {
        access.join(workspace, admin.id(), WorkspaceRole.ADMIN);
        access.join(workspace, mia.id(), WorkspaceRole.MEMBER);
        access.join(workspace, max.id(), WorkspaceRole.MEMBER);
        access.join(otherWorkspace, outsider.id(), WorkspaceRole.OWNER);
        miasRuntime = runtimeService
                .register(mia.id(), workspace, "mia-pc", "Mia's PC", List.of(new ProviderInfo("claude", "1.0")))
                .getFirst().id();
    }

    private static byte[] withSignature(byte[] signature, int size) {
        byte[] bytes = Arrays.copyOf(signature, size);
        return bytes;
    }

    private AgentView create() {
        return service.create(mia.id(), workspace, new AgentDetails("Builder", "", miasRuntime, null));
    }

    // ---- effort and permission mode ----------------------------------------------------------------------

    @Test
    void anAgentStartsWithTheDefaultEffortAndPermissionMode() {
        AgentView created = create();

        assertThat(created.effort()).isNull();
        assertThat(created.permissionMode()).isNull();
        assertThat(created.avatarUrl()).isNull();
        assertThat(created.skillCount()).isZero();
    }

    @Test
    void effortAndPermissionModeAreSetOnCreationAndChangedByTheCreator() {
        AgentView created = service.create(mia.id(), workspace,
                new AgentDetails("Builder", "", miasRuntime, "opus", Effort.HIGH, PermissionMode.ACCEPT_EDITS));
        assertThat(created.effort()).isEqualTo(Effort.HIGH);
        assertThat(created.permissionMode()).isEqualTo(PermissionMode.ACCEPT_EDITS);

        AgentView changed = service.update(mia.id(), workspace, created.id(),
                new AgentDetails("Builder", "", miasRuntime, "opus", Effort.MAX, PermissionMode.PLAN));

        assertThat(changed.effort()).isEqualTo(Effort.MAX);
        assertThat(changed.permissionMode()).isEqualTo(PermissionMode.PLAN);
        assertThat(service.get(max.id(), workspace, created.id()).effort()).isEqualTo(Effort.MAX);
    }

    @Test
    void sendingNoEffortOrPermissionModeBringsBackTheDefault() {
        AgentView created = service.create(mia.id(), workspace,
                new AgentDetails("Builder", "", miasRuntime, null, Effort.LOW, PermissionMode.AUTO));

        AgentView reset = service.update(mia.id(), workspace, created.id(), new AgentDetails("Builder", "", miasRuntime, null));

        assertThat(reset.effort()).isNull();
        assertThat(reset.permissionMode()).isNull();
    }

    @Test
    void anAdminMayChangeThePermissionModeOfAnAgentOfSomeoneElse() {
        AgentView created = create();

        AgentView changed = service.update(admin.id(), workspace, created.id(),
                new AgentDetails("Builder", "", miasRuntime, null, null, PermissionMode.DONT_ASK));

        assertThat(changed.permissionMode()).isEqualTo(PermissionMode.DONT_ASK);
    }

    // ---- the picture -------------------------------------------------------------------------------------

    @Test
    void theCreatorGivesTheAgentAPictureAndMembersFetchIt() {
        AgentView created = create();

        AgentView withPicture = service.changeAvatar(mia.id(), workspace, created.id(), PNG);

        assertThat(withPicture.avatarUrl()).startsWith("/api/workspaces/" + workspace + "/agents/" + created.id() + "/avatar/");
        UUID avatarId = UUID.fromString(withPicture.avatarUrl().substring(withPicture.avatarUrl().lastIndexOf('/') + 1));
        AvatarPicture picture = service.avatar(max.id(), workspace, created.id(), avatarId);
        assertThat(picture.mediaType()).isEqualTo("image/png");
        assertThat(picture.content()).isEqualTo(PNG);
        assertThat(service.get(max.id(), workspace, created.id()).avatarUrl()).isEqualTo(withPicture.avatarUrl());
    }

    @Test
    void aNewPictureReplacesTheOldOneAndTheOldAddressStopsWorking() {
        AgentView created = create();
        String first = service.changeAvatar(mia.id(), workspace, created.id(), PNG).avatarUrl();

        String second = service.changeAvatar(mia.id(), workspace, created.id(), JPEG).avatarUrl();

        assertThat(second).isNotEqualTo(first);
        assertThat(pictures.objects).as("the old object is gone").hasSize(1);
        UUID oldId = UUID.fromString(first.substring(first.lastIndexOf('/') + 1));
        assertThatThrownBy(() -> service.avatar(mia.id(), workspace, created.id(), oldId))
                .isInstanceOf(NotFoundException.class);
        UUID newId = UUID.fromString(second.substring(second.lastIndexOf('/') + 1));
        assertThat(service.avatar(mia.id(), workspace, created.id(), newId).mediaType()).isEqualTo("image/jpeg");
    }

    @Test
    void removingThePictureDeletesItsObject() {
        AgentView created = create();
        service.changeAvatar(mia.id(), workspace, created.id(), PNG);

        AgentView removed = service.removeAvatar(mia.id(), workspace, created.id());

        assertThat(removed.avatarUrl()).isNull();
        assertThat(pictures.objects).isEmpty();
    }

    @Test
    void editingTheAgentKeepsItsPicture() {
        AgentView created = create();
        String url = service.changeAvatar(mia.id(), workspace, created.id(), PNG).avatarUrl();

        AgentView renamed = service.update(mia.id(), workspace, created.id(), new AgentDetails("Renamed", "New text", miasRuntime, null));

        assertThat(renamed.avatarUrl()).isEqualTo(url);
    }

    @Test
    void aWrongOrOversizedOrEmptyFileIsRefusedAndNothingIsStored() {
        AgentView created = create();
        byte[] svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"/>".getBytes();

        for (byte[] bad : new byte[][] {svg, new byte[0], null, "plain text".getBytes()}) {
            assertThatThrownBy(() -> service.changeAvatar(mia.id(), workspace, created.id(), bad))
                    .isInstanceOf(ValidationException.class);
        }
        byte[] huge = Arrays.copyOf(PNG, 2 * 1024 * 1024 + 1);
        assertThatThrownBy(() -> service.changeAvatar(mia.id(), workspace, created.id(), huge))
                .isInstanceOf(ValidationException.class)
                .extracting("code")
                .isEqualTo("avatar.too_large");
        assertThat(pictures.objects).isEmpty();
        assertThat(service.get(mia.id(), workspace, created.id()).avatarUrl()).isNull();
    }

    @Test
    void anUnreachableStoreLeavesTheAgentWithItsOldPicture() {
        AgentView created = create();
        String url = service.changeAvatar(mia.id(), workspace, created.id(), PNG).avatarUrl();
        pictures.failing = true;

        assertThatThrownBy(() -> service.changeAvatar(mia.id(), workspace, created.id(), JPEG))
                .isInstanceOf(IllegalStateException.class);

        assertThat(service.get(mia.id(), workspace, created.id()).avatarUrl()).isEqualTo(url);
        assertThat(pictures.objects).hasSize(1);
    }

    @Test
    void onlyTheCreatorAdminsAndOwnersChangeThePicture() {
        AgentView created = create();

        assertThatThrownBy(() -> service.changeAvatar(max.id(), workspace, created.id(), PNG)).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.removeAvatar(max.id(), workspace, created.id())).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.changeAvatar(outsider.id(), workspace, created.id(), PNG)).isInstanceOf(NotFoundException.class);
        assertThat(service.changeAvatar(admin.id(), workspace, created.id(), PNG).avatarUrl()).isNotNull();
        assertThat(pictures.objects).hasSize(1);
    }

    @Test
    void anArchivedAgentKeepsItsPictureAndCannotChangeIt() {
        AgentView created = create();
        String url = service.changeAvatar(mia.id(), workspace, created.id(), PNG).avatarUrl();
        service.archive(mia.id(), workspace, created.id());

        assertThatThrownBy(() -> service.changeAvatar(mia.id(), workspace, created.id(), JPEG))
                .isInstanceOf(ConflictException.class)
                .extracting("code")
                .isEqualTo("agent.archived");
        assertThatThrownBy(() -> service.removeAvatar(mia.id(), workspace, created.id())).isInstanceOf(ConflictException.class);
        assertThat(service.get(mia.id(), workspace, created.id()).avatarUrl()).isEqualTo(url);
    }

    @Test
    void thePictureIsOnlyForMembersOfTheWorkspaceOfTheAgent() {
        AgentView created = create();
        String url = service.changeAvatar(mia.id(), workspace, created.id(), PNG).avatarUrl();
        UUID avatarId = UUID.fromString(url.substring(url.lastIndexOf('/') + 1));
        access.join(otherWorkspace, mia.id(), WorkspaceRole.OWNER);

        assertThatThrownBy(() -> service.avatar(outsider.id(), workspace, created.id(), avatarId)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.avatar(mia.id(), otherWorkspace, created.id(), avatarId)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.avatar(mia.id(), workspace, created.id(), UUID.randomUUID())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void otherContextsSeeTheAddressOfThePicture() {
        AgentView created = create();
        assertThat(directory.find(workspace, created.id()).orElseThrow().avatarUrl()).isNull();

        String url = service.changeAvatar(mia.id(), workspace, created.id(), PNG).avatarUrl();

        AgentSummary summary = directory.find(workspace, created.id()).orElseThrow();
        assertThat(summary.avatarUrl()).isEqualTo(url);
        assertThat(directory.findByIds(workspace, List.of(created.id())).get(created.id()).avatarUrl()).isEqualTo(url);
    }
}
