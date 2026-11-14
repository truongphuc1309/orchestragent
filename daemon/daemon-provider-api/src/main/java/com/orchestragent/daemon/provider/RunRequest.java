package com.orchestragent.daemon.provider;

import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Objects;

/**
 * One run of a tool.
 *
 * @param prompt what to do, built by the daemon from the agent, the issue and its comments
 * @param workDir the folder the tool works in; it exists. A resumed session runs in the folder of the earlier run
 * @param model the model to ask the tool for, or null for the tool's default
 * @param effort how much effort to ask for ({@code low}, {@code medium}, {@code high}, {@code xhigh} or {@code max}),
 *     or null for the tool's default
 * @param permissionMode what the tool may do without asking ({@code plan}, {@code acceptEdits}, {@code auto},
 *     {@code dontAsk} or {@code bypassPermissions}), or null for the computer's own setting; a computer may refuse
 *     the more powerful modes
 * @param skills the agent's skills, for the provider to make available to the tool (may be empty)
 * @param priorSessionId the tool's session to continue, or null to start a new one
 * @param timeout the longest the run may take; after that the provider stops the tool and fails the run
 */
public record RunRequest(
        String prompt,
        Path workDir,
        String model,
        String effort,
        String permissionMode,
        List<SkillFile> skills,
        String priorSessionId,
        Duration timeout) {

    /** A skill: {@code name} is a folder name (lower-case words joined by hyphens), {@code content} the whole SKILL.md. */
    public record SkillFile(String name, String content) {

        public SkillFile {
            Objects.requireNonNull(name, "name");
            Objects.requireNonNull(content, "content");
        }
    }

    /** A run with no effort, permission mode or skills of its own. */
    public RunRequest(String prompt, Path workDir, String model, String priorSessionId, Duration timeout) {
        this(prompt, workDir, model, null, null, List.of(), priorSessionId, timeout);
    }

    public RunRequest {
        Objects.requireNonNull(prompt, "prompt");
        Objects.requireNonNull(workDir, "workDir");
        Objects.requireNonNull(timeout, "timeout");
        if (timeout.isNegative() || timeout.isZero()) {
            throw new IllegalArgumentException("timeout must be positive");
        }
        model = blankToNull(model);
        effort = blankToNull(effort);
        permissionMode = blankToNull(permissionMode);
        skills = skills == null ? List.of() : List.copyOf(skills);
        priorSessionId = blankToNull(priorSessionId);
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
