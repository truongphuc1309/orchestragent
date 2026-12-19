package com.orchestragent.presentation.daemon;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.presentation.daemon.request.DeviceAuthorizationRequest;
import com.orchestragent.presentation.daemon.request.DeviceTokenRequest;
import com.orchestragent.presentation.daemon.request.RefreshRequest;
import com.orchestragent.presentation.daemon.request.RevokeRequest;
import com.orchestragent.presentation.daemon.response.DaemonMeResponse;
import com.orchestragent.presentation.daemon.response.DeviceAuthorizationResponse;
import com.orchestragent.presentation.daemon.response.TokenPairResponse;
import com.orchestragent.presentation.daemon.response.WorkspaceMemberResponse;
import com.orchestragent.presentation.daemon.response.WorkspaceOverviewResponse;
import com.orchestragent.presentation.daemon.response.WorkspaceResponse;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The wire records of the server read and write exactly the shapes of contracts/fixtures (the Rust side reads the
 * same files in oa_protocol).
 */
class ContractFixturesTest {

    private static final Path FIXTURES = Path.of("..", "contracts", "fixtures");
    private static final JsonMapper JSON = JsonMapper.builder().build();

    static Stream<Arguments> shapes() {
        return Stream.of(
                Arguments.of("auth/device-authorization-request.json", DeviceAuthorizationRequest.class),
                Arguments.of("auth/device-authorization-response.json", DeviceAuthorizationResponse.class),
                Arguments.of("auth/device-token-request.json", DeviceTokenRequest.class),
                Arguments.of("auth/token-pair.json", TokenPairResponse.class),
                Arguments.of("auth/refresh-request.json", RefreshRequest.class),
                Arguments.of("auth/revoke-request.json", RevokeRequest.class),
                Arguments.of("auth/daemon-me.json", DaemonMeResponse.class),
                Arguments.of("workspace/workspaces.json", WorkspaceResponse[].class),
                Arguments.of("workspace/workspace-overview.json", WorkspaceOverviewResponse.class),
                Arguments.of("workspace/workspace-members.json", WorkspaceMemberResponse[].class));
    }

    @ParameterizedTest
    @MethodSource("shapes")
    void eachFixtureReadsIntoItsRecordAndWritesBackTheSame(String name, Class<?> type) throws IOException {
        JsonNode fixture = JSON.readTree(Files.readString(FIXTURES.resolve(name)));
        Object value = JSON.treeToValue(fixture, type);
        JsonNode written = JSON.readTree(JSON.writeValueAsString(value));
        assertThat((Object) written).isEqualTo(fixture);
    }

    @Test
    void everyProblemFixtureHasAStatusAndACode() throws IOException {
        try (Stream<Path> files = Files.walk(FIXTURES)) {
            var problems = files.filter(p -> p.getFileName().toString().startsWith("problem-")).toList();
            assertThat(problems).hasSize(10);
            for (Path p : problems) {
                JsonNode node = JSON.readTree(Files.readString(p));
                assertThat(node.get("status").asInt()).as(p.toString()).isBetween(400, 599);
                assertThat(node.get("code").asString()).as(p.toString()).isNotBlank();
            }
        }
    }
}
