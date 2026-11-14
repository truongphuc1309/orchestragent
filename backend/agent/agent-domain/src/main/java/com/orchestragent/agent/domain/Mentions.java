package com.orchestragent.agent.domain;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Finds the agents a comment mentions. A mention is {@code @} followed by an agent's name, ignoring case, as in
 * {@code @Code Reviewer, please check this}. Agent names may hold spaces, so the text is matched against the names
 * of the workspace's agents (the longest name wins) instead of being cut at the first space.
 *
 * <p>A mention must start a word ({@code a@b.com} is no mention) and must end where the name ends: {@code @Builder2}
 * does not mention an agent named {@code Builder}.
 */
public final class Mentions {

    private Mentions() {
    }

    /** The agents mentioned in {@code text}, once each, in the order of their first mention. */
    public static List<Agent> in(String text, Collection<Agent> candidates) {
        if (text == null || text.indexOf('@') < 0 || candidates.isEmpty()) {
            return List.of();
        }
        List<Agent> longestFirst = candidates.stream()
                .sorted(Comparator.comparingInt((Agent agent) -> agent.name().length()).reversed())
                .toList();
        Set<Agent> found = new LinkedHashSet<>();
        int i = 0;
        while (i < text.length()) {
            if (text.charAt(i) != '@' || (i > 0 && isWordCharacter(text.charAt(i - 1)))) {
                i++;
                continue;
            }
            Agent match = null;
            for (Agent agent : longestFirst) {
                if (matchesAt(text, i + 1, agent.name())) {
                    match = agent;
                    break;
                }
            }
            if (match == null) {
                i++;
            } else {
                found.add(match);
                i += 1 + match.name().length();
            }
        }
        return new ArrayList<>(found);
    }

    private static boolean matchesAt(String text, int start, String name) {
        int end = start + name.length();
        if (end > text.length() || !text.regionMatches(true, start, name, 0, name.length())) {
            return false;
        }
        boolean nameEndsInWord = isWordCharacter(name.charAt(name.length() - 1));
        return !nameEndsInWord || end == text.length() || !isWordCharacter(text.charAt(end));
    }

    private static boolean isWordCharacter(char c) {
        return Character.isLetterOrDigit(c) || c == '_';
    }
}
