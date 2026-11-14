package com.orchestragent.issue.application;

import com.orchestragent.issue.application.ActorNames.Lookup;
import com.orchestragent.issue.application.Views.AttachmentView;
import com.orchestragent.issue.domain.Attachment;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Turns attachments into views with the uploader's name. */
@Component
class AttachmentViews {

    private final ActorNames names;

    AttachmentViews(ActorNames names) {
        this.names = names;
    }

    List<AttachmentView> of(UUID workspaceId, List<Attachment> attachments) {
        if (attachments.isEmpty()) {
            return List.of();
        }
        Lookup lookup = names.resolve(workspaceId, attachments.stream().map(Attachment::uploader).toList());
        return attachments.stream()
                .map(a -> new AttachmentView(
                        a.id().value(), a.fileName(), a.sizeBytes(), lookup.view(a.uploader()), a.createdAt()))
                .toList();
    }
}
