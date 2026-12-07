package com.example.demo.controllers;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.multipart.MultipartFile;

import com.example.demo.model.Photo;
import com.example.demo.services.PhotoService;

class AssetControllerImplTest {

    private MockMvc mockMvc;
    private PhotoService photoService;

    @BeforeEach
    void setUp() {
        AssetControllerImpl controller = new AssetControllerImpl();
        photoService = mock(PhotoService.class);
        ReflectionTestUtils.setField(controller, "photoService", photoService);
        ReflectionTestUtils.setField(controller, "rootFolderPath", "/tmp/uploads");
        ReflectionTestUtils.setField(controller, "thumbnailSuffix", "_thumb");

        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("1", null));
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void sharePhoto_acceptsObjectBodyWithPeopleAndPhotos() throws Exception {
        when(photoService.sharePhoto(1L, List.of("Jazzy"), List.of(37L))).thenReturn(0);

        mockMvc.perform(put("/photo/share")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"people\":[\"Jazzy\"],\"photos\":[37]}"))
                .andExpect(status().isOk())
                .andExpect(content().string("Shared successfully"));
    }

    @Test
    void uploadPhotos_bulkUploadSuccess() throws Exception {
        MockMultipartFile file1 = new MockMultipartFile("files", "photo1.jpg", MediaType.IMAGE_JPEG_VALUE, "photo1".getBytes());
        MockMultipartFile file2 = new MockMultipartFile("files", "photo2.jpg", MediaType.IMAGE_JPEG_VALUE, "photo2".getBytes());

        mockMvc.perform(multipart("/photo/upload")
                .file(file1)
                .file(file2)
                .param("paramName", "paramValue"))
                .andExpect(status().isOk())
                .andExpect(content().string("Upload successful"));
    }

    @Test
    void uploadAssets_returnsUploadedPhotoDetails() throws Exception {
        doAnswer(invocation -> {
            Photo photo = invocation.getArgument(1);
            photo.setId(42L);
            photo.setFileName("generated.jpg");
            photo.setFolderPath("/tmp/uploads");
            return true;
        }).when(photoService).storePhoto(any(MultipartFile.class), any(Photo.class), eq(1L));

        MockMultipartFile file = new MockMultipartFile("file", "photo.jpg", "image/jpeg", "image".getBytes());

        mockMvc.perform(multipart("/photos")
                .file(file)
                .param("metadata", "[{\"title\":\"Holiday\"}]"))
                .andExpect(status().isOk())
                .andExpect(content().json("[{\"photoID\":42,\"fileName\":\"generated.jpg\",\"filePath\":\"/tmp/uploads/generated.jpg\",\"thumbnailPath\":\"/tmp/uploads/generated_thumb.jpg\"}]"));
    }
}
