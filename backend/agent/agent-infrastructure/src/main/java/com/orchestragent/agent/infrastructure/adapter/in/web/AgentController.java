package com.orchestragent.agent.infrastructure.adapter.in.web;

import com.orchestragent.agent.application.AgentService;
import com.orchestragent.agent.application.AgentService.AvatarPicture;
import com.orchestragent.agent.infrastructure.adapter.in.web.AgentDtos.AgentRequest;
import com.orchestragent.agent.infrastructure.adapter.in.web.AgentDtos.AgentResponse;
import com.orchestragent.platform.security.CurrentUser;
import jakarta.validation.Valid;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/agents")
class AgentController {

    private static final CacheControl FOREVER = CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable();

    private final AgentService agents;

    AgentController(AgentService agents) {
        this.agents = agents;
    }

    @GetMapping
    List<AgentResponse> list(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @RequestParam(defaultValue = "false") boolean includeArchived) {
        return agents.list(user.id(), workspaceId, includeArchived).stream().map(AgentResponse::from).toList();
    }

    @PostMapping
    ResponseEntity<AgentResponse> create(
            CurrentUser user, @PathVariable UUID workspaceId, @Valid @RequestBody AgentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(AgentResponse.from(agents.create(user.id(), workspaceId, request.toDetails())));
    }

    @GetMapping("/{agentId}")
    AgentResponse get(CurrentUser user, @PathVariable UUID workspaceId, @PathVariable UUID agentId) {
        return AgentResponse.from(agents.get(user.id(), workspaceId, agentId));
    }

    @PutMapping("/{agentId}")
    AgentResponse update(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID agentId,
            @Valid @RequestBody AgentRequest request) {
        return AgentResponse.from(agents.update(user.id(), workspaceId, agentId, request.toDetails()));
    }

    /** A multipart form with the picture in the part {@code file}. Size and format are checked by the server. */
    @PutMapping(path = "/{agentId}/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    AgentResponse changeAvatar(
            CurrentUser user,
            @PathVariable UUID workspaceId,
            @PathVariable UUID agentId,
            @RequestPart("file") MultipartFile file)
            throws IOException {
        return AgentResponse.from(agents.changeAvatar(user.id(), workspaceId, agentId, file.getBytes()));
    }

    @DeleteMapping("/{agentId}/avatar")
    AgentResponse removeAvatar(CurrentUser user, @PathVariable UUID workspaceId, @PathVariable UUID agentId) {
        return AgentResponse.from(agents.removeAvatar(user.id(), workspaceId, agentId));
    }

    /**
     * Serves an agent's picture to members of its workspace; the storage stays private. The address contains the
     * avatar ID, which changes with every upload, so a picture never changes under its address and the browser
     * may keep it for good.
     */
    @GetMapping("/{agentId}/avatar/{avatarId}")
    ResponseEntity<byte[]> avatar(
            CurrentUser user, @PathVariable UUID workspaceId, @PathVariable UUID agentId, @PathVariable UUID avatarId) {
        AvatarPicture picture = agents.avatar(user.id(), workspaceId, agentId, avatarId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(picture.mediaType()))
                .cacheControl(FOREVER)
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().build().toString())
                .body(picture.content());
    }

    @PostMapping("/{agentId}/archive")
    AgentResponse archive(CurrentUser user, @PathVariable UUID workspaceId, @PathVariable UUID agentId) {
        return AgentResponse.from(agents.archive(user.id(), workspaceId, agentId));
    }

    @PostMapping("/{agentId}/restore")
    AgentResponse restore(CurrentUser user, @PathVariable UUID workspaceId, @PathVariable UUID agentId) {
        return AgentResponse.from(agents.restore(user.id(), workspaceId, agentId));
    }
}
