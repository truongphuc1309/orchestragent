package com.orchestragent.agent.application;

import com.orchestragent.agent.application.Views.RuntimeSummary;
import com.orchestragent.agent.domain.MessageType;
import com.orchestragent.agent.domain.TaskStatus;
import com.orchestragent.agent.domain.TaskTrigger;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Read models of agent tasks: what people see in the web app and what a daemon is handed when it claims work. */
public final class TaskViews {

    private TaskViews() {
    }

    /** A task as the web app shows it. */
    public record TaskView(
            UUID id,
            UUID issueId,
            UUID agentId,
            String agentName,
            RuntimeSummary runtime,
            TaskTrigger trigger,
            TaskStatus status,
            int attempt,
            String error,
            String failureReason,
            Long inputTokens,
            Long outputTokens,
            BigDecimal costUsd,
            Instant createdAt,
            Instant startedAt,
            Instant finishedAt) {
    }

    public record TaskMessageView(long seq, MessageType type, String content, Instant createdAt) {
    }

    // ---- what a daemon gets when it claims a task --------------------------------------------------------

    /** A skill for the daemon to put in the task folder: {@code content} is the whole SKILL.md. */
    public record SkillBrief(String name, String content) {
    }

    /**
     * {@code effort} and {@code permissionMode} are the codes the agent asks the tool for (null: the default);
     * {@code skills} are the agent's skills by name.
     */
    public record AgentBrief(
            UUID id,
            String name,
            String instructions,
            String model,
            String effort,
            String permissionMode,
            List<SkillBrief> skills) {
    }

    /** A file the daemon can download for the task: see {@code TaskExecutionService#openAttachment}. */
    public record AttachmentBrief(UUID id, String fileName, long sizeBytes) {
    }

    /** {@code key} is the issue's human-friendly name, {@code WEB-12}; {@code attachments} are the files of the issue itself. */
    public record IssueBrief(
            UUID id, String key, int number, String title, String description, List<AttachmentBrief> attachments) {

        public IssueBrief(UUID id, String key, int number, String title, String description) {
            this(id, key, number, title, description, List.of());
        }
    }

    /** {@code authorType} is member, agent or system; {@code attachments} are the files the comment carries. */
    public record CommentBrief(
            String authorType, String authorName, String body, Instant createdAt, List<AttachmentBrief> attachments) {

        public CommentBrief(String authorType, String authorName, String body, Instant createdAt) {
            this(authorType, authorName, body, createdAt, List.of());
        }
    }

    /**
     * Everything a daemon needs to run a task: who the agent is, the issue and its comments, and, when this
     * agent has worked on the issue before, the session and folder to resume. {@code provider} says which AI
     * tool of the daemon's computer should do the work. {@code teammates} are the names of the other active agents of
     * the workspace, which this agent can call by mentioning them in its result.
     */
    public record ClaimedTask(
            UUID taskId,
            UUID workspaceId,
            UUID runtimeId,
            String provider,
            TaskTrigger trigger,
            int attempt,
            AgentBrief agent,
            IssueBrief issue,
            List<CommentBrief> comments,
            String priorSessionId,
            String priorWorkDir,
            List<String> teammates) {
    }
}
