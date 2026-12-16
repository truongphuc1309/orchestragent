package com.orchestragent.domain.shared.enums;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.support.Pictures;
import org.junit.jupiter.api.Test;

class ImageTypeTest {

    @Test
    void theTypeComesFromTheFirstBytes() {
        assertThat(ImageType.detect(Pictures.png("x"))).contains(ImageType.PNG);
        assertThat(ImageType.detect(Pictures.jpeg("x"))).contains(ImageType.JPEG);
        assertThat(ImageType.detect(Pictures.webp("x"))).contains(ImageType.WEBP);
    }

    @Test
    void anythingElseHasNoType() {
        assertThat(ImageType.detect(Pictures.svg())).isEmpty();
        assertThat(ImageType.detect(Pictures.gif())).isEmpty();
        assertThat(ImageType.detect(new byte[0])).isEmpty();
        assertThat(ImageType.detect(new byte[] {(byte) 0x89, 'P', 'N'})).isEmpty();
        // A RIFF file that is not a WebP picture (a WAV sound).
        assertThat(ImageType.detect(new byte[] {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'A', 'V', 'E'})).isEmpty();
    }

    @Test
    void everyTypeIsFoundAgainByItsMediaType() {
        for (ImageType type : ImageType.values()) {
            assertThat(ImageType.ofMediaType(type.mediaType())).isEqualTo(type);
        }
        assertThatThrownBy(() -> ImageType.ofMediaType("image/gif")).isInstanceOf(IllegalArgumentException.class);
    }
}
