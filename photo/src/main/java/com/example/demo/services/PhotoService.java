package com.example.demo.services;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.web.multipart.MultipartFile;

import com.example.demo.model.Photo;
import com.example.demo.model.DTO.GeoResponseDTO;

public interface PhotoService {

    boolean storePhoto(MultipartFile file, Photo photo, long userID);

    List<Photo> findPhotos(List<String> keywords, long userID);

    List<Photo> findPhotos(LocalDateTime date, String operation, int limit, int offset, String[] keywords, long userID);

    List<Photo> searchPhotos(long userID);

    List<Photo> searchPhotosAscending(int offset, int limit, long userID);

    List<Photo> searchPhotosByDate(LocalDateTime date, String operation, int limit, int offset, long userID);

    GeoResponseDTO getGeoData(int limit, long userID);

    int sharePhoto(long userID, List<String> peopleNames, List<Long> photoIDs);

    List<String> getSharedWith(Long userId, Long photoId);

    int revokeShare(Long userID, List<String> people, List<Long> photos);

    List<Photo> getByID(long userID, List<Long> ids);

    

}