package com.orchestragent.daemon.protocol;

/** A skill of the agent: {@code name} is the folder name (lower-case words joined by hyphens), {@code content} the whole SKILL.md. */
public record SkillInfo(String name, String content) {
}
