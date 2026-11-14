package com.orchestragent.daemon.provider.claude;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.daemon.provider.RunRequest.SkillFile;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class SkillFilesTest {

    @TempDir
    Path workDir;

    private Path skill(String name) {
        return workDir.resolve(".claude").resolve("skills").resolve(name);
    }

    @Test
    void writesEachSkillWhereClaudeCodeLooksForIt() throws IOException {
        SkillFiles.install(workDir, List.of(
                new SkillFile("code-review", "---\nname: code-review\ndescription: Reviews code\n---\nBe kind.\n"),
                new SkillFile("release", "---\nname: release\ndescription: Ships\n---\n")));

        assertThat(Files.readString(skill("code-review").resolve("SKILL.md"), StandardCharsets.UTF_8))
                .isEqualTo("---\nname: code-review\ndescription: Reviews code\n---\nBe kind.\n");
        assertThat(skill("release").resolve("SKILL.md")).exists();
        assertThat(skill("release").resolve(SkillFiles.MARKER)).exists();
    }

    @Test
    void doesNothingWithoutSkills() throws IOException {
        SkillFiles.install(workDir, List.of());

        assertThat(workDir.resolve(".claude")).doesNotExist();
    }

    @Test
    void aReusedFolderLosesSkillsThatWereRemovedAndGetsTheCurrentText() throws IOException {
        SkillFiles.install(workDir, List.of(new SkillFile("old", "old text"), new SkillFile("kept", "first text")));

        SkillFiles.install(workDir, List.of(new SkillFile("kept", "second text")));

        assertThat(skill("old")).doesNotExist();
        assertThat(Files.readString(skill("kept").resolve("SKILL.md"))).isEqualTo("second text");
    }

    @Test
    void removingTheLastSkillRemovesItsFolder() throws IOException {
        SkillFiles.install(workDir, List.of(new SkillFile("only", "text")));

        SkillFiles.install(workDir, List.of());

        assertThat(skill("only")).doesNotExist();
    }

    @Test
    void foldersThatAreNotOursAreLeftAlone() throws IOException {
        Files.createDirectories(skill("their-own"));
        Files.writeString(skill("their-own").resolve("SKILL.md"), "mine");

        SkillFiles.install(workDir, List.of(new SkillFile("other", "text")));
        SkillFiles.install(workDir, List.of());

        assertThat(Files.readString(skill("their-own").resolve("SKILL.md"))).isEqualTo("mine");
    }

    @Test
    void aNameThatCouldLeaveTheSkillsFolderIsRefusedAndNothingIsWritten() throws IOException {
        for (String bad : new String[] {"../escape", "a/b", "A-Upper", "", "two--hyphens", "-lead", "trail-", "x".repeat(65), "with space", "..", "dot.name"}) {
            assertThatThrownBy(() -> SkillFiles.install(workDir, List.of(new SkillFile("fine", "t"), new SkillFile(bad, "t"))))
                    .as(bad)
                    .isInstanceOf(IllegalArgumentException.class);
        }
        try (Stream<Path> files = Files.walk(workDir)) {
            assertThat(files.filter(Files::isRegularFile)).isEmpty();
        }
    }

    @Test
    void twoSkillsWithTheSameNameAreRefused() {
        assertThatThrownBy(() -> SkillFiles.install(workDir, List.of(new SkillFile("same", "a"), new SkillFile("same", "b"))))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
