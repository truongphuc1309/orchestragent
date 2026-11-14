package com.orchestragent.issue.infrastructure.adapter.in.event;

import com.orchestragent.issue.application.AttachmentService;
import com.orchestragent.issue.contract.IssueDeleted;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/**
 * An issue is gone, and its rows went with it (cascade), so its files in object storage must go too. This runs after
 * the commit, and when the store is down the event registry delivers it again later, so no file is left behind.
 * Deleting what is already gone is harmless.
 */
@Component
class IssueDeletedListener {

    private final AttachmentService attachments;

    IssueDeletedListener(AttachmentService attachments) {
        this.attachments = attachments;
    }

    @ApplicationModuleListener
    void on(IssueDeleted event) {
        attachments.issueDeleted(event.issueId());
    }
}
