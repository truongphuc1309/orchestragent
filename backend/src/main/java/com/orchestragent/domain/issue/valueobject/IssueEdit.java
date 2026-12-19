package com.orchestragent.domain.issue.valueobject;

import com.orchestragent.domain.issue.enums.Priority;
import com.orchestragent.domain.shared.valueobject.UserId;
import java.util.Optional;

/**
 * The values to change; an empty one stays as it is. {@code assignee} counts only with {@code changesAssignee}, and is then
 * empty for nobody.
 */
public record IssueEdit(Optional<IssueTitle> title, Optional<IssueDescription> description, Optional<StatusId> status,
                        Optional<Priority> priority, boolean changesAssignee, Optional<UserId> assignee) {
}
