package com.orchestragent.agent.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MentionsTest {

    private static final Instant NOW = Instant.parse("2026-01-01T10:00:00Z");

    private final UUID workspace = UUID.randomUUID();
    private final RuntimeId runtime = RuntimeId.generate();

    private final Agent builder = agent("Builder");
    private final Agent reviewer = agent("Reviewer");
    private final Agent codeReviewer = agent("Code Reviewer");
    private final List<Agent> all = List.of(builder, reviewer, codeReviewer);

    private Agent agent(String name) {
        return Agent.create(workspace, name, "Do it.", runtime, null, UUID.randomUUID(), NOW);
    }

    private List<Agent> mentioned(String text) {
        return Mentions.in(text, all);
    }

    @Test
    void findsAnAgentByNameIgnoringCase() {
        assertThat(mentioned("@Builder do it")).containsExactly(builder);
        assertThat(mentioned("@builder do it")).containsExactly(builder);
        assertThat(mentioned("@BUILDER")).containsExactly(builder);
    }

    @Test
    void theLongestNameWinsAndNamesMayHoldSpaces() {
        assertThat(mentioned("@Code Reviewer, take a look")).containsExactly(codeReviewer);
        assertThat(mentioned("@Reviewer, take a look")).containsExactly(reviewer);
    }

    @Test
    void listsEachAgentOnceInTheOrderOfItsFirstMention() {
        assertThat(mentioned("@Reviewer then @Builder then @reviewer again")).containsExactly(reviewer, builder);
    }

    @Test
    void anAtSignInsideAWordIsNotAMention() {
        assertThat(mentioned("mail x@Builder.com")).isEmpty();
        assertThat(mentioned("foo@Reviewer")).isEmpty();
    }

    @Test
    void aMentionMustEndWhereTheNameEnds() {
        assertThat(mentioned("@Builder2 and @Reviewers and @Builder_x")).isEmpty();
    }

    @Test
    void punctuationAfterTheNameIsFine() {
        assertThat(mentioned("(@Builder) ok? @Reviewer! @Builder.")).containsExactly(builder, reviewer);
    }

    @Test
    void aMentionAtTheStartOrEndOfTheTextWorks() {
        assertThat(mentioned("@Builder")).containsExactly(builder);
        assertThat(mentioned("thanks @Reviewer")).containsExactly(reviewer);
    }

    @Test
    void unknownNamesAndEmptyInputGiveNothing() {
        assertThat(mentioned("@Nobody")).isEmpty();
        assertThat(mentioned("@")).isEmpty();
        assertThat(mentioned("")).isEmpty();
        assertThat(mentioned(null)).isEmpty();
        assertThat(Mentions.in("@Builder", List.of())).isEmpty();
    }

    @Test
    void aNameEndingInPunctuationDoesNotNeedAWordBreak() {
        Agent bang = agent("Bot!");

        assertThat(Mentions.in("@Bot!!", List.of(bang))).containsExactly(bang);
    }
}
