package com.example.demo.services;

import java.util.List;
import java.util.Optional;

import com.example.demo.model.DTO.PersonPhotoDTO;
import com.example.demo.model.DTO.PhotoDto;

public interface PersonService {
    /**
     * Find all people detected in faces that a user is yet to name
     * @return
     */
    public List<PersonPhotoDTO> findUnnamedPeople();

    /**
     * Find all people that a user has named
     * @return
     */
    public List<PersonPhotoDTO> findNamedPeople();

    /**
     * Return the most central photo for a given person, limited to the photos owned by the provided user.
     */
    public Optional<PhotoDto> findMostCentralPhotoForPerson(long personId, long userId);

    /**
     * Delete person and all associated tags
     */
    public void deletePersonAndTags(long id);

}
