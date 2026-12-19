package com.orchestragent.domain.workspace.exception;

import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.domain.workspace.policy.InvitationLimits;
import java.time.Duration;

/** The refusals of the workspace area, with their stable codes. */
public final class WorkspaceFailures {

    private WorkspaceFailures() {
    }

    /** Also for a workspace that exists but the caller is not a member of: outsiders cannot tell the difference. */
    public static DomainException notFound() {
        return new DomainException(ErrorKind.NOT_FOUND, "workspace.not_found", "Workspace not found.");
    }

    public static DomainException keyTaken() {
        return new DomainException(ErrorKind.CONFLICT, "workspace.key_taken", "This key is already taken.");
    }

    public static DomainException forbidden() {
        return new DomainException(ErrorKind.FORBIDDEN, "member.forbidden",
                "Your role does not allow this in this workspace.");
    }

    public static DomainException memberNotFound() {
        return new DomainException(ErrorKind.NOT_FOUND, "member.not_found", "This person is not a member.");
    }

    public static DomainException lastOwner() {
        return new DomainException(ErrorKind.CONFLICT, "member.last_owner",
                "A workspace needs an owner. Make another member an owner first.");
    }

    public static DomainException useLeave() {
        return new DomainException(ErrorKind.INVALID, "member.use_leave", "To remove yourself, leave the workspace.");
    }

    public static DomainException invitationNotFound() {
        return new DomainException(ErrorKind.NOT_FOUND, "invitation.not_found", "Invitation not found.");
    }

    public static DomainException alreadyMember() {
        return new DomainException(ErrorKind.CONFLICT, "invitation.already_member",
                "This person is already a member of the workspace.");
    }

    public static DomainException alreadyPending() {
        return new DomainException(ErrorKind.CONFLICT, "invitation.already_pending",
                "This address already has a pending invitation. Resend it instead.");
    }

    public static DomainException duplicateEmail() {
        return new DomainException(ErrorKind.INVALID, "invitation.duplicate_email",
                "The same address is listed twice.");
    }

    public static DomainException tooManyAtOnce() {
        return new DomainException(ErrorKind.INVALID, "invitation.too_many",
                "Invite at most " + InvitationLimits.MAX_PER_REQUEST + " people at once.");
    }

    public static DomainException expired() {
        return new DomainException(ErrorKind.CONFLICT, "invitation.expired", "This invitation has expired.");
    }

    public static DomainException revoked() {
        return new DomainException(ErrorKind.CONFLICT, "invitation.revoked", "This invitation was revoked.");
    }

    public static DomainException notPending() {
        return new DomainException(ErrorKind.CONFLICT, "invitation.not_pending", "This invitation was already used.");
    }

    public static DomainException otherAccount() {
        return new DomainException(ErrorKind.FORBIDDEN, "invitation.other_account",
                "This invitation is for another email address.");
    }

    public static DomainException rateLimited(Duration retryAfter) {
        return new DomainException(ErrorKind.RATE_LIMITED, "invitation.rate_limited",
                "Too many invitations today. Try again tomorrow.", retryAfter);
    }
}
