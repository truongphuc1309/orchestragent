package com.orchestragent.presentation.web.workspace.response;

import com.orchestragent.domain.workspace.entity.Workspace;
import com.orchestragent.domain.workspace.valueobject.InvitationView;
import java.time.Instant;
import java.util.UUID;

/**
 * An invitation as the invited person sees it (invitation page, onboarding). {@code state}: valid, expired, revoked,
 * joined, used or other_account. {@code invitedEmail} and {@code yourEmail} let the page show both addresses.
 */
public record InvitationPageResponse(UUID id, String state, UUID workspaceId, String workspaceKey,
                                     String workspaceName, String workspaceAvatarUrl, int memberCount, String inviterName,
                                     String role,
                                     String invitedEmail, String yourEmail, Instant expiresAt) {

    public static InvitationPageResponse of(InvitationView v, String inviterName, String yourEmail) {
        Workspace w = v.workspace();
        return new InvitationPageResponse(v.invitation().id(), v.outlook().code(), w.id().value(), w.key().value(),
                w.name().value(), WorkspaceResponse.avatarUrl(w), v.memberCount(), inviterName,
                v.invitation().role().code(),
                v.invitation().email().value(), yourEmail, v.invitation().expiresAt());
    }
}
