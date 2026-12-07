package com.example.demo.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import com.example.demo.model.Photo;

@DataJpaTest
@ActiveProfiles("test")
class PhotoRepositoryTest {

    @Autowired
    private PhotoRepository photoRepository;

    @Test
    void findAllByUserId_returnsOnlyPhotosForThatUser() {
        Photo photoForUserOne = new Photo();
        photoForUserOne.setUserId(1L);
        photoForUserOne.setFileName("one.jpg");
        photoForUserOne.setCreatedDate(LocalDateTime.now());

        Photo photoForUserTwo = new Photo();
        photoForUserTwo.setUserId(2L);
        photoForUserTwo.setFileName("two.jpg");
        photoForUserTwo.setCreatedDate(LocalDateTime.now());

        photoRepository.saveAll(List.of(photoForUserOne, photoForUserTwo));

        List<Photo> photos = photoRepository.findAllByUserId(1L);

        assertThat(photos).hasSize(1);
        assertThat(photos.get(0).getUserId()).isEqualTo(1L);
        assertThat(photos.get(0).getFileName()).isEqualTo("one.jpg");
    }
}
