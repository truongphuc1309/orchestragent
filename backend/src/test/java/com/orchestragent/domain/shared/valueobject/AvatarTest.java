package com.orchestragent.domain.shared.valueobject;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.orchestragent.domain.shared.enums.ImageType;
import com.orchestragent.domain.shared.exception.DomainException;
import com.orchestragent.support.Pictures;
import org.junit.jupiter.api.Test;

class AvatarTest {

    private static void refused(byte[] content, String code) {
        assertThatThrownBy(() -> Avatar.forUpload(content)).isInstanceOfSatisfying(DomainException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void everyUploadGetsItsOwnIdAndItsRealType() {
        Avatar first = Avatar.forUpload(Pictures.jpeg("a"));
        Avatar second = Avatar.forUpload(Pictures.jpeg("a"));
        assertThat(first.type()).isEqualTo(ImageType.JPEG);
        assertThat(first.id()).isNotEqualTo(second.id());
    }

    @Test
    void twoMegabytesAreAcceptedAndOneByteMoreIsNot() {
        assertThat(Avatar.forUpload(Pictures.pngOfSize(2 * 1024 * 1024)).type()).isEqualTo(ImageType.PNG);
        refused(Pictures.pngOfSize(2 * 1024 * 1024 + 1), "avatar.too_large");
    }

    @Test
    void anEmptyFileAndOtherFormatsAreRefused() {
        refused(new byte[0], "avatar.empty");
        refused(Pictures.svg(), "avatar.unsupported_type");
        refused(Pictures.gif(), "avatar.unsupported_type");
    }
}
