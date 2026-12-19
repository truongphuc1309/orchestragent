package com.orchestragent.domain.issue.exception;

import com.orchestragent.domain.issue.policy.StatusPolicy;
import com.orchestragent.domain.shared.enums.ErrorKind;
import com.orchestragent.domain.shared.exception.DomainException;

/** The refusals of the issue area, with their stable codes. */
public final class IssueFailures {

    private IssueFailures() {
    }

    public static DomainException projectNotFound() {
        return new DomainException(ErrorKind.NOT_FOUND, "project.not_found",
                "Project not found.");
    }

    public static DomainException projectForbidden() {
        return new DomainException(ErrorKind.FORBIDDEN, "project.forbidden",
                "Only owners and admins can change projects.");
    }

    public static DomainException projectKeyTaken() {
        return new DomainException(ErrorKind.CONFLICT, "project.key_taken",
                "This key is already taken in this workspace.");
    }

    public static DomainException projectArchived() {
        return new DomainException(ErrorKind.CONFLICT, "project.archived",
                "This project is archived. Restore it first.");
    }

    public static DomainException statusNotFound() {
        return new DomainException(ErrorKind.NOT_FOUND, "status.not_found",
                "Status not found.");
    }

    public static DomainException statusForbidden() {
        return new DomainException(ErrorKind.FORBIDDEN, "status.forbidden",
                "Only owners and admins can change statuses.");
    }

    public static DomainException statusNameTaken() {
        return new DomainException(ErrorKind.CONFLICT, "status.name_taken",
                "This name is already used by another status.");
    }

    public static DomainException statusLimitReached() {
        return new DomainException(ErrorKind.CONFLICT, "status.limit_reached",
                "A workspace can have at most " + StatusPolicy.MAX_STATUSES + " statuses.");
    }

    public static DomainException statusInUse() {
        return new DomainException(ErrorKind.CONFLICT, "status.in_use",
                "This status still has issues. Choose another status for them in the web app.");
    }

    public static DomainException issueNotFound() {
        return new DomainException(ErrorKind.NOT_FOUND, "issue.not_found",
                "Issue not found.");
    }

    public static DomainException issueDeleteForbidden() {
        return new DomainException(ErrorKind.FORBIDDEN, "issue.forbidden",
                "Only the person who created an issue, owners and admins can delete it.");
    }

    public static DomainException lastInCategory() {
        return new DomainException(ErrorKind.CONFLICT, "status.last_in_category",
                "Every category needs at least one status.");
    }
}
