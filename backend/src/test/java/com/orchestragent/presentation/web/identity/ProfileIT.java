package com.orchestragent.presentation.web.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.orchestragent.domain.shared.interfaces.repository.IFileStorage;
import com.orchestragent.support.BrowserClient;
import com.orchestragent.support.IntegrationTest;
import com.orchestragent.support.Pictures;
import java.net.http.HttpResponse;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The Profile page's requests: what a person changes about themselves, and who gets a picture. */
class ProfileIT extends IntegrationTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    IFileStorage files;

    private static JsonNode json(HttpResponse<String> response) {
        return JSON.readTree(response.body());
    }

    private static void refused(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(json(response).get("code").asString()).isEqualTo(code);
    }

    private static HttpResponse<String> upload(BrowserClient b, byte[] content) {
        return b.putFile("/api/me/avatar", "photo.png", "image/png", content);
    }

    private static String key(String avatarUrl) {
        String[] parts = avatarUrl.split("/");
        return "identity/avatars/" + parts[3] + "/" + parts[5];
    }

    @Test
    void aNewAccountHasTheGoogleNameAnEmptyBioAndNoPicture() {
        JsonNode me = json(signedIn("ada").get("/api/me"));
        assertThat(me.get("displayName").asString()).isEqualTo("Test User");
        assertThat(me.get("bio").asString()).isEmpty();
        assertThat(me.get("avatarUrl").isNull()).isTrue();
    }

    @Test
    void nameAndBioAreChangedSeparatelyAndTheEmailNever() {
        BrowserClient b = signedIn("ada");
        String email = json(b.get("/api/me")).get("email").asString();

        HttpResponse<String> named = b.patch("/api/me",
                "{\"displayName\": \" Ana Silva \", \"email\": \"x@evil.example\"}");
        assertThat(named.statusCode()).isEqualTo(200);
        assertThat(json(named).get("displayName").asString()).isEqualTo("Ana Silva");
        b.patch("/api/me", "{\"bio\": \"one\\r\\ntwo\"}");

        JsonNode me = json(b.get("/api/me"));
        assertThat(me.get("displayName").asString()).isEqualTo("Ana Silva");
        assertThat(me.get("bio").asString()).isEqualTo("one\ntwo");
        assertThat(me.get("email").asString()).isEqualTo(email);
        String id = me.get("id").asString();
        assertThat(jdbc.sql("SELECT updated_by FROM identity.users WHERE id = ?").param(UUID.fromString(id))
                .query(String.class).single()).isEqualTo(id);

        assertThat(json(b.patch("/api/me", "{\"bio\": \"\"}")).get("bio").asString()).isEmpty();
    }

    @Test
    void valuesOutsideTheRulesAreRefusedAndChangeNothing() {
        BrowserClient b = signedIn("ada");
        refused(b.patch("/api/me", "{\"displayName\": \"  \"}"), 400, "profile.name_required");
        refused(b.patch("/api/me", "{\"displayName\": \"" + "a".repeat(101) + "\"}"), 400, "profile.name_too_long");
        refused(b.patch("/api/me", "{\"displayName\": \"a\\nb\"}"), 400, "profile.name_invalid");
        refused(b.patch("/api/me", "{\"displayName\": \"New\", \"bio\": \"" + "a".repeat(501) + "\"}"), 400,
                "profile.bio_too_long");
        refused(b.patch("/api/me", "{\"bio\": \"a\\bb\"}"), 400, "profile.bio_invalid");
        assertThat(b.patch("/api/me", "not json").statusCode()).isEqualTo(400);
        assertThat(json(b.get("/api/me")).get("displayName").asString()).isEqualTo("Test User");
    }

    @Test
    void signingInAgainKeepsTheProfileAndFollowsTheEmail() {
        String subject = "sub-" + UUID.randomUUID();
        BrowserClient b = browser();
        b.signInWithGoogle(subject, BrowserClient.claims("old@example.com", true, "Ada Lovelace"), "/");
        b.patch("/api/me", "{\"displayName\": \"Countess\", \"bio\": \"First programmer\"}");
        String avatarUrl = json(upload(b, Pictures.png("1"))).get("avatarUrl").asString();

        BrowserClient later = browser();
        later.signInWithGoogle(subject, BrowserClient.claims("new@example.com", true, "Ada Lovelace"), "/");
        JsonNode me = json(later.get("/api/me"));
        assertThat(me.get("email").asString()).isEqualTo("new@example.com");
        assertThat(me.get("displayName").asString()).isEqualTo("Countess");
        assertThat(me.get("bio").asString()).isEqualTo("First programmer");
        assertThat(me.get("avatarUrl").asString()).isEqualTo(avatarUrl);
    }

    @Test
    void aPictureIsServedWithItsRealTypeAndHeadersThatKeepItAPicture() {
        BrowserClient ada = signedIn("ada");
        // Declared as PNG, really a JPEG.
        String url = json(upload(ada, Pictures.jpeg("me"))).get("avatarUrl").asString();
        assertThat(json(ada.get("/api/me")).get("avatarUrl").asString()).isEqualTo(url);

        HttpResponse<byte[]> picture = signedIn("bob").getBytes(url);
        assertThat(picture.statusCode()).isEqualTo(200);
        assertThat(picture.body()).isEqualTo(Pictures.jpeg("me"));
        assertThat(picture.headers().allValues("Content-Type")).containsExactly("image/jpeg");
        assertThat(picture.headers().allValues("X-Content-Type-Options")).containsExactly("nosniff");
        assertThat(picture.headers().allValues("Content-Security-Policy"))
                .containsExactly("default-src 'none'; sandbox");
        assertThat(picture.headers().allValues("Cache-Control")).singleElement().asString()
                .contains("private").contains("immutable").contains("max-age=31536000");

        assertThat(browser().getBytes(url).statusCode()).isEqualTo(401);
        var machine = connectMachine(ada, UUID.randomUUID(), null);
        assertThat(cli().get(url, machine.text("accessToken")).status()).isEqualTo(401);
    }

    @Test
    void aReplacedOrRemovedPictureIsGone() {
        BrowserClient b = signedIn("ada");
        String first = json(upload(b, Pictures.png("1"))).get("avatarUrl").asString();
        String second = json(upload(b, Pictures.webp("2"))).get("avatarUrl").asString();
        assertThat(second).isNotEqualTo(first);
        refused(b.get(first), 404, "not_found");
        assertThat(files.read(key(first))).isEmpty();
        assertThat(files.read(key(second))).isPresent();
        String id = second.split("/")[3];
        assertThat(jdbc.sql("SELECT updated_by FROM identity.users WHERE id = ?").param(UUID.fromString(id))
                .query(String.class).single()).isEqualTo(id);

        HttpResponse<String> removed = b.delete("/api/me/avatar");
        assertThat(removed.statusCode()).isEqualTo(200);
        assertThat(json(removed).get("avatarUrl").isNull()).isTrue();
        refused(b.get(second), 404, "not_found");
        assertThat(files.read(key(second))).isEmpty();
        assertThat(b.delete("/api/me/avatar").statusCode()).isEqualTo(200);
    }

    @Test
    void unknownPeopleAndPicturesAreNotFound() {
        BrowserClient b = signedIn("ada");
        String mine = json(upload(b, Pictures.png("1"))).get("avatarUrl").asString();
        String avatarId = mine.substring(mine.lastIndexOf('/') + 1);
        refused(b.get("/api/users/" + UUID.randomUUID() + "/avatar/" + avatarId), 404, "not_found");
        refused(b.get(mine.replace(avatarId, UUID.randomUUID().toString())), 404, "not_found");
    }

    @Test
    void filesThatAreNotPicturesAreRefusedWhateverTheySay() {
        BrowserClient b = signedIn("ada");
        String before = json(upload(b, Pictures.png("1"))).get("avatarUrl").asString();
        refused(upload(b, Pictures.svg()), 400, "avatar.unsupported_type");
        refused(upload(b, Pictures.gif()), 400, "avatar.unsupported_type");
        refused(upload(b, new byte[0]), 400, "avatar.empty");
        assertThat(json(b.get("/api/me")).get("avatarUrl").asString()).isEqualTo(before);
    }

    @Test
    void sizesAreLimitedByTheRuleAndThenByTheServer() {
        BrowserClient b = signedIn("ada");
        int mb = 1024 * 1024;
        assertThat(upload(b, Pictures.pngOfSize(2 * mb)).statusCode()).isEqualTo(200);
        refused(upload(b, Pictures.pngOfSize(2 * mb + 1)), 400, "avatar.too_large");
        refused(upload(b, Pictures.pngOfSize(3 * mb)), 400, "avatar.too_large");
        refused(upload(b, Pictures.pngOfSize(11 * mb)), 413, "upload.too_large");
    }

    @Test
    void writesNeedASessionAndTheCsrfHeader() {
        BrowserClient b = signedIn("ada");
        b.ensureCsrf();
        assertThat(b.putFileWithoutCsrf("/api/me/avatar", "a.png", "image/png", Pictures.png("1")).statusCode())
                .isEqualTo(403);
        assertThat(json(b.get("/api/me")).get("avatarUrl").isNull()).isTrue();

        // A browser whose session is gone but that still has its CSRF cookie.
        BrowserClient stranger = b.copy();
        stranger.cookies().remove("oa_access");
        stranger.cookies().remove("oa_refresh");
        assertThat(stranger.patch("/api/me", "{\"displayName\": \"X\"}").statusCode()).isEqualTo(401);
        assertThat(upload(stranger, Pictures.png("1")).statusCode()).isEqualTo(401);
        assertThat(stranger.delete("/api/me/avatar").statusCode()).isEqualTo(401);
    }
}
