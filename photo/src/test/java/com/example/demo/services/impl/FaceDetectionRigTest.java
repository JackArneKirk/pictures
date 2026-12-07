package com.example.demo.services.impl;

import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.opencv.core.Mat;
import org.opencv.core.Rect;
import org.opencv.imgcodecs.Imgcodecs;
import org.springframework.test.util.ReflectionTestUtils;

import nu.pattern.OpenCV;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.demo.repository.FaceRepository;
import com.example.demo.repository.PersonRepository;

class FaceDetectionRigTest {

    private static final Path IMAGE_DIR = Path.of("/Users/kwirky/code/pics");
    private FaceServiceImpl service;

    @BeforeAll
    static void loadOpenCv() {
        OpenCV.loadShared();
    }

    private FaceServiceImpl service() {
        if (service == null) {
            service = new FaceServiceImpl(
                    org.mockito.Mockito.mock(FaceRepository.class),
                    org.mockito.Mockito.mock(PersonRepository.class));
            ReflectionTestUtils.setField(service, "faceDetectionModelPath",
                    "classpath:models/faces/res10_300x300_ssd_iter_140000.caffemodel");
            ReflectionTestUtils.setField(service, "faceDetectionConfigPath",
                    "classpath:models/faces/deploy.prototxt");
            ReflectionTestUtils.setField(service, "faceDetectionConfidence", 0.35d);
        }
        return service;
    }

    @Test
    void suppliedImages_shouldHaveRepresentativeFaceCounts() {
        assumeTrue(Files.isDirectory(IMAGE_DIR), "External face test images are not mounted");

        assertFaceRange("a951d6af-f7a3-41ec-baf0-c02edd537fff.jpeg", 1, 1);
        assertFaceRange("14292942-e864-4ffa-8f32-432bc1fa1e2e.jpeg", 1, 1);
        assertFaceRange("658ee923-6cf8-4135-a38a-52066a3139b0.jpeg", 1, 2);

        assertFaceRange("62cc277c-7a81-44b3-900a-e6e1f43763df.jpeg", 2, 2);
        assertFaceRange("9bd59e00-9bf5-4388-bdfa-ee816647987b.jpeg", 2, 2);

        assertFaceRange("fc2dffd1-c8bc-4380-ba55-ae95134e0f04.jpeg", 3, 3);
        assertFaceRange("577bb248-ca59-464a-8646-2a9605191fa7.jpeg", 3, 3);
    }

    private void assertFaceRange(String fileName, int minimum, int maximum) {
        Path imagePath = IMAGE_DIR.resolve(fileName);
        assumeTrue(Files.isRegularFile(imagePath), "Missing test image: " + fileName);

        Mat image = Imgcodecs.imread(imagePath.toString(), Imgcodecs.IMREAD_COLOR);
        assumeTrue(image != null && !image.empty(), "Could not decode test image: " + fileName);

        @SuppressWarnings("unchecked")
        List<Rect> detected = (List<Rect>) ReflectionTestUtils.invokeMethod(service(), "detectFaces", image);
        int count = detected == null ? 0 : detected.size();

        System.out.println("FACE_RIG " + fileName + " detected=" + count);

        assertTrue(count >= minimum && count <= maximum,
                () -> fileName + " detected " + count + " faces; expected " + minimum
                        + (minimum == maximum ? "" : "-" + maximum));
    }

    @Test
    void threePersonIndoor_shouldDetectThreeFaces() {
        assumeTrue(Files.isDirectory(IMAGE_DIR), "External face test images are not mounted");
        assertFaceRange("577bb248-ca59-464a-8646-2a9605191fa7.jpeg", 3, 3);
    }
}
