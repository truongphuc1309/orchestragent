package com.orchestragent.agent.application;

import com.orchestragent.agent.domain.Agent;
import com.orchestragent.agent.domain.AgentId;
import com.orchestragent.agent.domain.AgentRepository;
import com.orchestragent.agent.domain.AgentTask;
import com.orchestragent.agent.domain.Mentions;
import com.orchestragent.agent.domain.TaskRepository;
import com.orchestragent.agent.domain.TaskTrigger;
import com.orchestragent.issue.contract.ActorType;
import com.orchestragent.issue.contract.CommentAdded;
import com.orchestragent.issue.contract.CommentDetails;
import com.orchestragent.issue.contract.IssueAssigneeChanged;
import com.orchestragent.issue.contract.IssueDeleted;
import com.orchestragent.issue.contract.IssueDetails;
import com.orchestragent.issue.contract.IssueDirectory;
import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Decides when an agent gets work, from what happens on issues. These are the rules:
 *
 * <ul>
 *   <li>An issue is assigned to an agent, and is not done or cancelled: a task is queued (trigger
 *       {@code assigned}).
 *   <li>A person comments on an issue assigned to an agent: a task is queued (trigger {@code comment}), unless
 *       one is already waiting, because that one will read every comment anyway.
 *   <li>A reviewer sends the issue back with a comment: same, with trigger {@code changes_requested}.
 *   <li>A comment mentions an agent by name ({@code @Reviewer}): a task is queued for it (trigger {@code mention}),
 *       even when the issue is not assigned to it. This works for comments of people and of agents, so an agent can
 *       call another agent. Chains are bounded (see {@link #commentAdded}).
 *   <li>A comment of the system never starts work.
 *   <li>An issue is unassigned from an agent, reassigned, or deleted: that agent's tasks on it are cancelled.
 * </ul>
 *
 * The events arrive at least once, so every method is idempotent: a task remembers the event it came from.
 */
@Service
public class TaskPlanner {

    private final TaskRepository tasks;
    private final AgentRepository agents;
    private final IssueDirectory issues;
    private final TaskEvents events;
    private final Clock clock;

    TaskPlanner(TaskRepository tasks, AgentRepository agents, IssueDirectory issues, TaskEvents events, Clock clock) {
        this.tasks = tasks;
        this.agents = agents;
        this.issues = issues;
        this.events = events;
        this.clock = clock;
    }

    @Transactional
    public void assigneeChanged(IssueAssigneeChanged event) {
        UUID newAgent = event.newAssigneeType() == ActorType.AGENT ? event.newAssigneeId() : null;

        // Whoever else was working on the issue stops: the issue now belongs to someone else (or to nobody).
        Instant now = clock.instant();
        for (AgentTask task : tasks.findActiveByIssue(event.issueId())) {
            if (!task.agentId().value().equals(newAgent) && task.cancel(now)) {
                tasks.save(task);
                events.changed(task);
            }
        }

        if (newAgent == null || tasks.existsBySourceEvent(event.eventId(), new AgentId(newAgent))) {
            return;
        }
        Optional<IssueDetails> issue = issues.find(event.workspaceId(), event.issueId());
        // The event may be old: only act when the issue is still assigned to this agent and still open.
        if (issue.isEmpty() || issue.get().isClosed() || !isAssignedTo(issue.get(), newAgent)) {
            return;
        }
        activeAgent(event.workspaceId(), newAgent).ifPresent(agent -> {
            if (!tasks.existsQueuedForIssue(event.issueId(), agent.id())) {
                queue(agent, event.issueId(), TaskTrigger.ASSIGNED, null, event.eventId(), now, 0);
            }
        });
    }

    /**
     * Who a new comment wakes up: the agent the issue is assigned to (when a person wrote it), and every active
     * agent the text mentions by name (when a person or another agent wrote it). The assignee keeps its own trigger
     * ({@code comment} or {@code changes_requested}); the others get {@code mention}. Comments of the system wake
     * nobody.
     *
     * <p>An agent that mentions another agent starts a chain, so it is bounded: the comment must come from an agent
     * whose own task we know (else nothing is queued), the issue must still be open, an agent never wakes itself,
     * and a task further than {@link AgentTask#MAX_CHAIN_DEPTH} hops from a person is never queued.
     */
    @Transactional
    public void commentAdded(CommentAdded event) {
        if (event.authorType() == ActorType.SYSTEM) {
            return;
        }
        Optional<IssueDetails> found = issues.find(event.workspaceId(), event.issueId());
        if (found.isEmpty()) {
            return;
        }
        IssueDetails issue = found.get();
        boolean byAgent = event.authorType() == ActorType.AGENT;

        int depth = 0;
        if (byAgent) {
            // The task that wrote this comment is the author's latest completed one on the issue.
            Optional<AgentTask> authorTask = event.authorId() == null
                    ? Optional.empty()
                    : tasks.findLastCompleted(event.issueId(), new AgentId(event.authorId()));
            if (authorTask.isEmpty() || issue.isClosed()) {
                return;
            }
            depth = authorTask.get().chainDepth() + 1;
            if (depth > AgentTask.MAX_CHAIN_DEPTH) {
                return;
            }
        }

        Map<AgentId, TaskTrigger> targets = new LinkedHashMap<>();
        Map<AgentId, Agent> byId = new HashMap<>();
        if (!byAgent && issue.assigneeType() == ActorType.AGENT) {
            activeAgent(event.workspaceId(), issue.assigneeId()).ifPresent(agent -> {
                byId.put(agent.id(), agent);
                targets.put(agent.id(), event.changesRequested() ? TaskTrigger.CHANGES_REQUESTED : TaskTrigger.COMMENT);
            });
        }
        String body = commentBody(event);
        if (!body.isEmpty()) {
            for (Agent mentioned : Mentions.in(body, agents.findByWorkspace(event.workspaceId(), false))) {
                boolean author = byAgent && mentioned.id().value().equals(event.authorId());
                if (!author && !targets.containsKey(mentioned.id())) {
                    byId.put(mentioned.id(), mentioned);
                    targets.put(mentioned.id(), TaskTrigger.MENTION);
                }
            }
        }

        Instant now = clock.instant();
        for (Map.Entry<AgentId, TaskTrigger> target : targets.entrySet()) {
            Agent agent = byId.get(target.getKey());
            // A waiting task of this agent will read all comments, this one included.
            if (tasks.existsBySourceEvent(event.eventId(), agent.id())
                    || tasks.existsQueuedForIssue(event.issueId(), agent.id())) {
                continue;
            }
            queue(agent, event.issueId(), target.getValue(), event.commentId(), event.eventId(), now, depth);
        }
    }

    private String commentBody(CommentAdded event) {
        return issues.listComments(event.workspaceId(), event.issueId()).stream()
                .filter(comment -> comment.id().equals(event.commentId()))
                .map(CommentDetails::body)
                .filter(Objects::nonNull)
                .findFirst()
                .orElse("");
    }

    @Transactional
    public void issueDeleted(IssueDeleted event) {
        Instant now = clock.instant();
        for (AgentTask task : tasks.findActiveByIssue(event.issueId())) {
            if (task.cancel(now)) {
                tasks.save(task);
                events.changed(task);
            }
        }
    }

    private void queue(
            Agent agent, UUID issueId, TaskTrigger trigger, UUID commentId, UUID eventId, Instant now, int chainDepth) {
        AgentTask task = AgentTask.queue(
                agent.workspaceId(), issueId, agent.id(), agent.runtimeId(), trigger, commentId, eventId, 1, chainDepth, now);
        tasks.save(task);
        events.changed(task);
    }

    private Optional<Agent> activeAgent(UUID workspaceId, UUID agentId) {
        return agents.find(workspaceId, new AgentId(agentId)).filter(agent -> !agent.isArchived());
    }

    private static boolean isAssignedTo(IssueDetails issue, UUID agentId) {
        return issue.assigneeType() == ActorType.AGENT && agentId.equals(issue.assigneeId());
    }
}
