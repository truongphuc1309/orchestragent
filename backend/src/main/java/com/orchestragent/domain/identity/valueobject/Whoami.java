package com.orchestragent.domain.identity.valueobject;

import com.orchestragent.domain.identity.entity.Machine;
import com.orchestragent.domain.identity.entity.User;

/** Who a machine token stands for: the account and the connected machine. */
public record Whoami(User user, Machine machine) {
}
