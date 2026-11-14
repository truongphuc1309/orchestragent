package com.orchestragent.daemon.provider.claude;

import com.orchestragent.daemon.provider.RunRequest.SkillFile;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Puts an agent's skills where Claude Code looks for project skills: {@code <task folder>/.claude/skills/<name>/SKILL.md}.
 * The names come from the server, but they become folder names here, so each one is checked again: lower-case words
 * joined by single hyphens, nothing that could leave the skills folder.
 *
 * <p>A task folder is reused when work on an issue continues, and skills change, so the skills this class wrote
 * earlier (each folder holds a marker file) are removed first, then the current ones are written. Folders without
 * the marker are not ours and are left alone.
 */
final class SkillFiles {

    static final String MARKER = ".orchestragent-skill";
    private static final Pattern NAME = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");
    private static final int MAX_NAME_LENGTH = 64;

    private SkillFiles() {
    }

    /** @throws IllegalArgumentException for a name that is not a safe folder name, or a repeated one */
    static void install(Path workDir, List<SkillFile> skills) throws IOException {
        Set<String> names = skills.stream().map(SkillFile::name).collect(Collectors.toSet());
        if (names.size() != skills.size()) {
            throw new IllegalArgumentException("Two skills have the same name");
        }
        for (String name : names) {
            if (name.length() > MAX_NAME_LENGTH || !NAME.matcher(name).matches()) {
                throw new IllegalArgumentException("Not a valid skill name: " + name);
            }
        }

        Path root = workDir.resolve(".claude").resolve("skills");
        removeOurs(root);
        if (skills.isEmpty()) {
            return;
        }
        for (SkillFile skill : skills) {
            Path folder = root.resolve(skill.name());
            Files.createDirectories(folder);
            Files.writeString(folder.resolve("SKILL.md"), skill.content(), StandardCharsets.UTF_8);
            Files.writeString(folder.resolve(MARKER), "Written by the Orchestragent daemon for the agent.\n", StandardCharsets.UTF_8);
        }
    }

    /** Deletes the skill folders an earlier run wrote (the ones with the marker). */
    private static void removeOurs(Path root) throws IOException {
        if (!Files.isDirectory(root)) {
            return;
        }
        List<Path> ours;
        try (Stream<Path> children = Files.list(root)) {
            ours = children
                    .filter(child -> Files.isDirectory(child, java.nio.file.LinkOption.NOFOLLOW_LINKS))
                    .filter(child -> Files.exists(child.resolve(MARKER)))
                    .toList();
        }
        for (Path folder : ours) {
            deleteTree(folder);
        }
    }

    private static void deleteTree(Path folder) throws IOException {
        try (Stream<Path> walk = Files.walk(folder)) {
            walk.sorted(java.util.Comparator.reverseOrder()).forEach(path -> {
                try {
                    Files.delete(path);
                } catch (IOException e) {
                    throw new UncheckedIOException(e);
                }
            });
        } catch (UncheckedIOException e) {
            throw e.getCause();
        }
    }
}
