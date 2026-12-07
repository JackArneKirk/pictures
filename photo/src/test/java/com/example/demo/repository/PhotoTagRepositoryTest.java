package com.example.demo.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import com.example.demo.model.Person;
import com.example.demo.model.Photo;
import com.example.demo.model.PhotoTag;

@DataJpaTest
@ActiveProfiles("test")
class PhotoTagRepositoryTest {

    @Autowired
    private PhotoTagRepository photoTagRepository;

    @Autowired
    private PhotoRepository photoRepository;

    @Autowired
    private PersonRepository personRepository;

    @Test
    void findAllByPersonIdAndPhotoUserId_returnsOnlyTagsFromTheUsersPhotos() {
        Person person = new Person();
        person.setName("Alice");
        personRepository.save(person);

        Photo userOnePhoto = new Photo();
        userOnePhoto.setUserId(1L);
        userOnePhoto.setFileName("user-one.jpg");
        userOnePhoto.setCreatedDate(LocalDateTime.now());
        photoRepository.save(userOnePhoto);

        Photo userTwoPhoto = new Photo();
        userTwoPhoto.setUserId(2L);
        userTwoPhoto.setFileName("user-two.jpg");
        userTwoPhoto.setCreatedDate(LocalDateTime.now());
        photoRepository.save(userTwoPhoto);

        PhotoTag userOneTag = new PhotoTag();
        userOneTag.setPerson(person);
        userOneTag.setPhoto(userOnePhoto);
        userOneTag.setXNorm(0.2f);
        userOneTag.setYNorm(0.8f);

        PhotoTag userTwoTag = new PhotoTag();
        userTwoTag.setPerson(person);
        userTwoTag.setPhoto(userTwoPhoto);
        userTwoTag.setXNorm(0.9f);
        userTwoTag.setYNorm(0.1f);

        photoTagRepository.saveAll(List.of(userOneTag, userTwoTag));

        List<PhotoTag> matchingTags = photoTagRepository.findAllByPersonIdAndPhotoUserId(person.getId(), 1L);

        assertThat(matchingTags).hasSize(1);
        assertThat(matchingTags.get(0).getPhoto().getUserId()).isEqualTo(1L);
        assertThat(matchingTags.get(0).getXNorm()).isEqualTo(0.2f);
    }
}
