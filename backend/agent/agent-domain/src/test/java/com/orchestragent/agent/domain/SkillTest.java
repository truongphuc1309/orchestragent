package com.orchestragent.agent.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.shared.error.ValidationException;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SkillTest {

    private static final Instant T0 = Instant.parse("2026-01-01T10:00:00Z");
    private static final Instant T1 = Instant.parse("2026-01-01T11:00:00Z");

    private static final String PLAIN = "---\nname: code-review\ndescription: Reviews a change for bugs.\n---\n\n# Steps\n\n1. Read the diff.\n";

    private final Agent agent = Agent.create(
            UUID.randomUUID(), "Builder", "", new RuntimeId(UUID.randomUUID()), null, UUID.randomUUID(), T0);

    private static void assertRefused(String text, String code) {
        assertThatThrownBy(() -> Skill.parse(text))
                .as(text)
                .isInstanceOf(ValidationException.class)
                .extracting("code")
                .isEqualTo(code);
    }

    // ---- reading a SKILL.md ------------------------------------------------------------------------------

    @Test
    void readsTheNameAndTheDescriptionAndKeepsTheText() {
        Skill.Parsed parsed = Skill.parse(PLAIN);

        assertThat(parsed.name()).isEqualTo("code-review");
        assertThat(parsed.description()).isEqualTo("Reviews a change for bugs.");
        assertThat(parsed.content()).isEqualTo(PLAIN.strip() + "\n");
    }

    @Test
    void windowsLineEndingsAndAByteOrderMarkAreNormalised() {
        Skill.Parsed parsed = Skill.parse("﻿---\r\nname: code-review\r\ndescription: Reviews.\r\n---\r\nBody\r\n");

        assertThat(parsed.name()).isEqualTo("code-review");
        assertThat(parsed.content()).isEqualTo("---\nname: code-review\ndescription: Reviews.\n---\nBody\n");
    }

    @Test
    void valuesMayBeQuoted() {
        Skill.Parsed parsed = Skill.parse("---\nname: \"code-review\"\ndescription: 'Reviews: carefully'\n---\n");

        assertThat(parsed.name()).isEqualTo("code-review");
        assertThat(parsed.description()).isEqualTo("Reviews: carefully");
    }

    @Test
    void aFoldedBlockDescriptionBecomesOneLine() {
        Skill.Parsed parsed = Skill.parse("---\nname: release\ndescription: >\n  Ships the release.\n  Use it on Fridays.\n---\nBody\n");

        assertThat(parsed.description()).isEqualTo("Ships the release. Use it on Fridays.");
    }

    @Test
    void aLiteralBlockDescriptionKeepsItsLines() {
        Skill.Parsed parsed = Skill.parse("---\nname: release\ndescription: |\n  First line.\n  Second line.\n---\n");

        assertThat(parsed.description()).isEqualTo("First line.\nSecond line.");
    }

    @Test
    void aPlainValueMayContinueOnIndentedLines() {
        Skill.Parsed parsed = Skill.parse("---\nname: release\ndescription: Ships the release\n  and tells everyone.\n---\n");

        assertThat(parsed.description()).isEqualTo("Ships the release and tells everyone.");
    }

    @Test
    void otherKeysAreAllowedAndKept() {
        String text = "---\nname: release\ndescription: Ships.\nallowed-tools: Read, Grep\nmodel: sonnet\n---\nBody\n";

        assertThat(Skill.parse(text).content()).isEqualTo(text);
    }

    @Test
    void theBodyMayBeEmptyAndMayContainDashes() {
        assertThat(Skill.parse("---\nname: a\ndescription: d\n---\n").name()).isEqualTo("a");
        assertThat(Skill.parse("---\nname: a\ndescription: d\n---\nText\n---\nMore\n").content()).endsWith("More\n");
    }

    @Test
    void aTextWithoutAFrontmatterBlockIsRefused() {
        assertRefused("Just some markdown", "skill.invalid_format");
        assertRefused("", "skill.invalid_format");
        assertRefused(null, "skill.invalid_format");
        assertRefused("# Heading\n---\nname: a\ndescription: d\n---\n", "skill.invalid_format");
        assertRefused("---\nname: a\ndescription: d\nBody that never closes the block", "skill.invalid_format");
    }

    @Test
    void theNameMustBeLowerCaseWordsJoinedByHyphens() {
        for (String bad : new String[] {"Code-Review", "code_review", "code review", "-code", "code-", "code--review", "../x", "a/b", "x".repeat(65), "'  '"}) {
            assertRefused("---\nname: " + bad + "\ndescription: d\n---\n", "skill.invalid_name");
        }
        assertRefused("---\ndescription: d\n---\n", "skill.invalid_name");
        assertThat(Skill.parse("---\nname: " + "x".repeat(64) + "\ndescription: d\n---\n").name()).hasSize(64);
        assertThat(Skill.parse("---\nname: step-2-check\ndescription: d\n---\n").name()).isEqualTo("step-2-check");
    }

    @Test
    void theDescriptionIsRequiredAndLimited() {
        assertRefused("---\nname: a\n---\n", "skill.invalid_description");
        assertRefused("---\nname: a\ndescription:\n---\n", "skill.invalid_description");
        assertRefused("---\nname: a\ndescription: " + "x".repeat(1025) + "\n---\n", "skill.invalid_description");
        assertThat(Skill.parse("---\nname: a\ndescription: " + "x".repeat(1024) + "\n---\n").description()).hasSize(1024);
    }

    @Test
    void theTextHasALimit() {
        String body = "x".repeat(Skill.MAX_CONTENT_LENGTH);

        assertRefused("---\nname: a\ndescription: d\n---\n" + body, "skill.too_large");
        assertThat(Skill.parse("---\nname: a\ndescription: d\n---\n" + "x".repeat(Skill.MAX_CONTENT_LENGTH - 40)).name())
                .isEqualTo("a");
    }

    // ---- the skill itself --------------------------------------------------------------------------------

    @Test
    void aNewSkillBelongsToTheAgentAndKeepsWhatItWasGiven() {
        Skill skill = Skill.create(agent, PLAIN, T0);

        assertThat(skill.agentId()).isEqualTo(agent.id());
        assertThat(skill.workspaceId()).isEqualTo(agent.workspaceId());
        assertThat(skill.name()).isEqualTo("code-review");
        assertThat(skill.description()).isEqualTo("Reviews a change for bugs.");
        assertThat(skill.content()).isEqualTo(PLAIN.strip() + "\n");
        assertThat(skill.createdAt()).isEqualTo(T0);
        assertThat(skill.updatedAt()).isEqualTo(T0);
    }

    @Test
    void replacingTheTextChangesTheNameAndDescriptionWithIt() {
        Skill skill = Skill.create(agent, PLAIN, T0);

        boolean changed = skill.replace("---\nname: security-review\ndescription: Looks for holes.\n---\nBody\n", T1);

        assertThat(changed).isTrue();
        assertThat(skill.name()).isEqualTo("security-review");
        assertThat(skill.description()).isEqualTo("Looks for holes.");
        assertThat(skill.updatedAt()).isEqualTo(T1);
    }

    @Test
    void replacingWithTheSameTextChangesNothing() {
        Skill skill = Skill.create(agent, PLAIN, T0);

        assertThat(skill.replace(PLAIN.replace("\n", "\r\n"), T1)).isFalse();
        assertThat(skill.updatedAt()).isEqualTo(T0);
    }

    @Test
    void aRefusedReplacementLeavesTheSkillAsItWas() {
        Skill skill = Skill.create(agent, PLAIN, T0);

        assertThatThrownBy(() -> skill.replace("---\nname: Bad Name\ndescription: d\n---\n", T1))
                .isInstanceOf(ValidationException.class);

        assertThat(skill.name()).isEqualTo("code-review");
        assertThat(skill.content()).isEqualTo(PLAIN.strip() + "\n");
        assertThat(skill.updatedAt()).isEqualTo(T0);
    }
}
