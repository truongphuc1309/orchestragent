package com.orchestragent.issue.infrastructure.adapter.in.web;

import com.orchestragent.issue.application.AttachmentService;
import com.orchestragent.issue.contract.AttachmentContent;
import com.orchestragent.issue.infrastructure.adapter.in.web.IssueDtos.AttachmentResponse;
import com.orchestragent.platform.security.CurrentUser;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Files on issues. Uploads are multipart forms with the file in the part {@code file}; the size limit is the
 * servlet's (413), the domain checks it again. The name the browser sends is cleaned by the domain and is never a path.
 */
@RestController
@RequestMapping("/api/workspaces/{workspaceId}/issues/{issueId}")
class AttachmentController {

    private final AttachmentService attachments;

    AttachmentController(AttachmentService attachments) {
        this.attachments = attachments;
    }

    /** The files of the issue itself, oldest first. */
    @GetMapping("/attachments")
    List<AttachmentResponse> list(CurrentUser user, @PathVariable UUID workspaceId, @PathVariable UUID issueId) {
        return attachments.list(user.id(), workspaceId, issueId).stream()
                .map(view -> AttachmentResponse.from(workspaceId, issueId, view))
                .toList();
    }

    @PostMapping(path = "/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<AttachmentResponse> upload(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID issueId,
            @RequestPart("file") MultipartFile file)
            throws IOException {
        try (var content = file.getInputStream()) {
            var view = attachments.addToIssue(
                    user.id(), workspaceId, issueId, file.getOriginalFilename(), file.getSize(), content);
            return ResponseEntity.status(HttpStatus.CREATED).body(AttachmentResponse.from(workspaceId, issueId, view));
        }
    }

    /** A file for a comment that is not written yet; the comment request names it in {@code attachmentIds}. */
    @PostMapping(path = "/comments/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<AttachmentResponse> stageForComment(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID issueId,
            @RequestPart("file") MultipartFile file)
            throws IOException {
        try (var content = file.getInputStream()) {
            var view = attachments.stageForComment(
                    user.id(), workspaceId, issueId, file.getOriginalFilename(), file.getSize(), content);
            return ResponseEntity.status(HttpStatus.CREATED).body(AttachmentResponse.from(workspaceId, issueId, view));
        }
    }

    /**
     * The file as a download. Whatever the file is, it is sent as opaque bytes that the browser must save, never as a
     * page: a person's HTML or SVG must not run on our origin.
     */
    @GetMapping("/attachments/{attachmentId}/content")
    ResponseEntity<InputStreamResource> content(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID issueId,
            @PathVariable UUID attachmentId) {
        AttachmentContent content = attachments.open(user.id(), workspaceId, issueId, attachmentId);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .contentLength(content.sizeBytes())
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(content.fileName(), StandardCharsets.UTF_8)
                                .build()
                                .toString())
                .body(new InputStreamResource(content.stream()));
    }

    @DeleteMapping("/attachments/{attachmentId}")
    ResponseEntity<Void> delete(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID issueId,
            @PathVariable UUID attachmentId) {
        attachments.delete(user.id(), workspaceId, issueId, attachmentId);
        return ResponseEntity.noContent().build();
    }
}
