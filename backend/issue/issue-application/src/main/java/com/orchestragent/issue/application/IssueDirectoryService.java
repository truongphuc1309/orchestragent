package com.orchestragent.issue.application;

import com.orchestragent.issue.contract.ActorType;
import com.orchestragent.issue.contract.CommentDetails;
import com.orchestragent.issue.contract.IssueDetails;
import com.orchestragent.issue.contract.IssueDirectory;
import com.orchestragent.issue.domain.Actor;
import com.orchestragent.issue.domain.Comment;
import com.orchestragent.issue.domain.CommentRepository;
import com.orchestragent.issue.domain.Issue;
import com.orchestragent.issue.domain.IssueId;
import com.orchestragent.issue.domain.IssueRepository;
import com.orchestragent.issue.domain.Status;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The issue context's answer to other contexts. It never leaks an issue of another workspace. */
@Service
class IssueDirectoryService implements IssueDirectory {

    private final IssueRepository issues;
    private final CommentRepository comments;
    private final ActorNames names;
    private final Workflow workflow;

    IssueDirectoryService(IssueRepository issues, CommentRepository comments, ActorNames names, Workflow workflow) {
        this.issues = issues;
        this.comments = comments;
        this.names = names;
        this.workflow = workflow;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<IssueDetails> find(UUID workspaceId, UUID issueId) {
        Map<UUID, Status> statuses = workflow.existing(workspaceId);
        return issues.find(workspaceId, new IssueId(issueId)).map(issue -> details(issue, statuses));
    }

    @Override
    @Transactional(readOnly = true)
    public List<CommentDetails> listComments(UUID workspaceId, UUID issueId) {
        if (issues.find(workspaceId, new IssueId(issueId)).isEmpty()) {
            return List.of();
        }
        List<Comment> found = comments.findByIssue(workspaceId, new IssueId(issueId));
        List<Actor> authors = new ArrayList<>();
        for (Comment comment : found) {
            if (comment.authorId() != null) {
                authors.add(new Actor(comment.authorType(), comment.authorId()));
            }
        }
        ActorNames.Lookup lookup = names.resolve(workspaceId, authors);
        return found.stream()
                .map(comment -> new CommentDetails(
                        comment.id().value(),
                        contract(comment.authorType()),
                        comment.authorId(),
                        lookup.author(comment.authorType(), comment.authorId()).name(),
                        comment.body(),
                        comment.createdAt()))
                .toList();
    }

    private static IssueDetails details(Issue issue, Map<UUID, Status> statuses) {
        Status status = statuses.get(issue.statusId().value());
        Actor assignee = issue.assignee();
        return new IssueDetails(
                issue.id().value(),
                issue.workspaceId(),
                issue.projectId().value(),
                issue.key().toString(),
                issue.number(),
                issue.title(),
                issue.description(),
                status.category().code(),
                assignee == null ? null : contract(assignee.type()),
                assignee == null ? null : assignee.id(),
                contract(issue.creator().type()),
                issue.creator().id());
    }

    private static ActorType contract(com.orchestragent.issue.domain.ActorType type) {
        return ActorType.valueOf(type.name());
    }
}
