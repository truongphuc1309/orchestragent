package com.orchestragent.domain.workspace.valueobject;

import com.orchestragent.domain.workspace.entity.Member;
import com.orchestragent.domain.workspace.entity.Workspace;
import java.util.Objects;

/** A workspace seen by one of its members: the workspace and that person's place in it. */
public record Membership(Workspace workspace, Member member) {

    public Membership {
        Objects.requireNonNull(workspace);
        Objects.requireNonNull(member);
    }
}
