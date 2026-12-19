package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.issue.entity.IssueEvent;
import java.util.List;

/** Everything the page of an issue shows. The events are in the order they happened. */
public record IssueDetails(IssueView view, IssueDescription description, List<IssueEvent> events) {
}
