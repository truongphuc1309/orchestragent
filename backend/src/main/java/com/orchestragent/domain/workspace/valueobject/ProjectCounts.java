package com.orchestragent.domain.workspace.valueobject;

/** How many projects a workspace has, and how many issues of the active ones are not done yet. */
public record ProjectCounts(int active, int archived, int openIssues) {
}
