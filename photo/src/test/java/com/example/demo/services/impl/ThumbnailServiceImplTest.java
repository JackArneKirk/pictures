package com.example.demo.services.impl;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.image.BufferedImage;

import org.junit.jupiter.api.Test;

class ThumbnailServiceImplTest {

    @Test
    void applyExifOrientation_rotatesPortraitImagesForExifOrientationSix() {
        BufferedImage source = new BufferedImage(2, 4, BufferedImage.TYPE_INT_RGB);
        source.setRGB(0, 0, Color.RED.getRGB());
        source.setRGB(1, 3, Color.BLUE.getRGB());

        BufferedImage rotated = ThumbnailServiceImpl.applyExifOrientation(source, 6);

        assertThat(rotated.getWidth()).isEqualTo(4);
        assertThat(rotated.getHeight()).isEqualTo(2);
        assertThat(rotated.getRGB(3, 0)).isEqualTo(Color.RED.getRGB());
        assertThat(rotated.getRGB(0, 1)).isEqualTo(Color.BLUE.getRGB());
    }
}
