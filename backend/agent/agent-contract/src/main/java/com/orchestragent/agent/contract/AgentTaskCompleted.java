package com.orchestragent.agent.contract;

import com.orchestragent.shared.event.DomainEvent;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * A task finished successfully. {@code output} is the agent's final answer; the issue context turns it into
 * a comment of the agent and moves the issue to review. When the agent was only mentioned ({@code mentioned}), the
 * comment is written but the issue's review state is left alone.
 */
public record AgentTaskCompleted(
        UUID eventId,
        Instant occurredAt,
        UUID workspaceId,
        UUID issueId,
        UUID taskId,
        UUID agentId,
        String output,
        boolean mentioned)
        implements DomainEvent {

    /** A task of the agent the issue is assigned to. */
    public AgentTaskCompleted(
            UUID eventId, Instant occurredAt, UUID workspaceId, UUID issueId, UUID taskId, UUID agentId, String output) {
        this(eventId, occurredAt, workspaceId, issueId, taskId, agentId, output, false);
    }

    public AgentTaskCompleted {
        Objects.requireNonNull(eventId, "eventId");
        Objects.requireNonNull(occurredAt, "occurredAt");
        Objects.requireNonNull(workspaceId, "workspaceId");
        Objects.requireNonNull(issueId, "issueId");
        Objects.requireNonNull(taskId, "taskId");
        Objects.requireNonNull(agentId, "agentId");
        output = output == null ? "" : output;
    }
}
