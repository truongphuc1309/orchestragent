package com.orchestragent.presentation.web.workspace.request;

import java.util.List;

/** One or several addresses; the onboarding step sends several at once. */
public record InviteRequest(List<InvitationItemRequest> invitations) {
}
