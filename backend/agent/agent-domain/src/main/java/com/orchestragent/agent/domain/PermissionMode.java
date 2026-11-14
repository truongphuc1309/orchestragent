package com.orchestragent.agent.domain;

import com.orchestragent.shared.error.ValidationException;
import java.util.Arrays;

/**
 * What the AI tool may do without asking, as the agent asks for it. The codes are the ones Claude Code takes after
 * {@code --permission-mode}. {@code manual} is left out on purpose: nobody can answer a question while an agent
 * runs, so it would only make every tool call fail. An agent without a mode uses the setting of the computer it
 * runs on, and a computer decides for itself whether it honours {@link #BYPASS_PERMISSIONS}.
 */
public enum PermissionMode {
    PLAN("plan"),
    ACCEPT_EDITS("acceptEdits"),
    AUTO("auto"),
    DONT_ASK("dontAsk"),
    BYPASS_PERMISSIONS("bypassPermissions");

    private final String code;

    PermissionMode(String code) {
        this.code = code;
    }

    public String code() {
        return code;
    }

    /** Blank means "the computer's setting" and is null; anything else must be a known code (case matters). */
    public static PermissionMode fromCode(String code) {
        if (code == null || code.isBlank()) {
            return null;
        }
        String trimmed = code.trim();
        return Arrays.stream(values())
                .filter(mode -> mode.code.equals(trimmed))
                .findFirst()
                .orElseThrow(() -> new ValidationException(
                        "agent.invalid_permission_mode", "Unknown permission mode: " + code));
    }
}
