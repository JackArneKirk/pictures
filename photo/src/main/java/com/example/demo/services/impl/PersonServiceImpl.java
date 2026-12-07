package com.example.demo.services.impl;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

import com.example.demo.model.Person;
import com.example.demo.model.Photo;
import com.example.demo.model.PhotoTag;
import com.example.demo.model.DTO.PersonPhotoDTO;
import com.example.demo.model.DTO.PhotoDto;
import com.example.demo.repository.PersonRepository;
import com.example.demo.repository.PhotoRepository;
import com.example.demo.repository.PhotoTagRepository;
import com.example.demo.services.PersonService;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import reactor.core.publisher.Mono;

@Slf4j
@Service
public class PersonServiceImpl implements PersonService {

    private PersonRepository personRepo;

    private PhotoTagRepository tagRepo;

    private PhotoRepository photoRepo;

    public PersonServiceImpl(PersonRepository personRepo, PhotoTagRepository tagRepo, PhotoRepository photoRepo) {
        this.personRepo = personRepo;
        this.tagRepo = tagRepo;
        this.photoRepo = photoRepo;
    }

    @Override
    public List<PersonPhotoDTO> findUnnamedPeople() {
        return findPeople(false);
    }

    @Override
    public List<PersonPhotoDTO> findNamedPeople() {
        return findPeople(true);
    }

    @Override
    public Optional<PhotoDto> findMostCentralPhotoForPerson(long personId, long userId) {
        if (personId <= 0 || userId <= 0) {
            return Optional.empty();
        }

        return tagRepo.findAllByPersonIdAndPhotoUserId(personId, userId)
                .stream()
                .filter(tag -> tag.getPhoto() != null)
                .filter(tag -> tag.getPhoto().getFileName() != null && !tag.getPhoto().getFileName().isBlank())
                .min(Comparator.comparingDouble(tag -> distanceFromCentre(tag.getXNorm(), tag.getYNorm())))
                .map(tag -> {
                    Photo photo = tag.getPhoto();
                    return new PhotoDto(photo.getId(), photo.getFileName(), photo.getThumbnailPath(), photo.getFolderPath());
                });
    }

    @Override
    public void deletePersonAndTags(long id) {
        Optional<Person> personToDelete = personRepo.findById(id);
        personToDelete.ifPresent(x -> personRepo.delete(x));
    }

    private List<PersonPhotoDTO> findPeople(boolean isNamed) {
        List<PersonPhotoDTO> people = (isNamed ? personRepo.findPeopleWithName() : personRepo.findPeopleWithNoName())
                .stream()
                .map(person -> {
                    Optional<Photo> photoOfPerson = photoRepo.findFirstByTagsPersonId(person.getId());
                    if (photoOfPerson.isPresent()) {
                        return new PersonPhotoDTO(person.getId(), person.getName(),
                                photoOfPerson.get().getThumbnailPath(), photoOfPerson.get().getFileName());
                    }
                    return null;
                })
                .filter(dto -> dto != null)
                .toList();
        return people;
    }

    private double distanceFromCentre(float xNorm, float yNorm) {
        double dx = xNorm - 0.5d;
        double dy = yNorm - 0.5d;
        return Math.sqrt((dx * dx) + (dy * dy));
    }
}
