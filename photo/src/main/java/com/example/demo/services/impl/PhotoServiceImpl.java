package com.example.demo.services.impl;

import java.io.File;
import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;

import static com.example.demo.constant.Constant.LOG_PREFIX;
import static com.example.demo.constant.Constant.RESULT_SET_LIMIT;

import static com.example.demo.utils.AuthUtils.getUserId;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.reactive.function.client.WebClient;

import com.example.demo.model.Photo;
import com.example.demo.model.DTO.FaceTagDTO;
import com.example.demo.model.DTO.GeoDataDTO;
import com.example.demo.model.DTO.GeoResponseDTO;
import com.example.demo.model.DTO.PhotoDto;
import com.example.demo.repository.PhotoRepository;
import com.example.demo.services.FaceService;
import com.example.demo.services.MetadataService;
import com.example.demo.services.PhotoService;
import com.example.demo.services.TagService;
import com.example.demo.services.ThumbnailService;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import reactor.core.publisher.Mono;

@Slf4j
@Service
public class PhotoServiceImpl implements PhotoService {

    private static final String CLASS_NAME = PhotoServiceImpl.class.getSimpleName();

    @Value("${file.upload-dir}")
    private String rootFolderPath;

    private PhotoRepository repo;

    @Autowired
    private ThumbnailService thumbnailService;

    @Autowired
    private MetadataService metadataService;

    @Autowired
    private FaceService faceService;

    @Autowired
    private TagService tagService;

    private final WebClient webClient;

    public PhotoServiceImpl(PhotoRepository repo, WebClient webClient) {
        this.repo = repo;
        this.webClient = webClient;
    }

    @PostConstruct
    public void init() {
        log.info("{} -- {} initialised. Root folder dir: {}", LOG_PREFIX, CLASS_NAME, rootFolderPath);
    }

    /**
     * 1. Set basic metadata properties (file size, path etc)
     * 2. Store file
     * 3. Create thumbnail
     * 4. Detect / recognise and tag faces
     */
    @Override
    public boolean storePhoto(MultipartFile file, Photo photo, long userID) {

        if (file.getContentType() == null || !file.getContentType().startsWith("image")) {
            log.warn("{} -- {} Attached file is not an image, but type: {}", LOG_PREFIX, CLASS_NAME,
                    file.getContentType());
            return false;
        }
        setBasicMetadata(file, photo, userID);
        try {
            file.transferTo(new File(rootFolderPath + "/" + photo.getFileName()));
            repo.save(photo); // TODO - do something with response (happy vs non-happy path)
            thumbnailService.createThumbnail(photo);
            metadataService.processAndStoreMetadata(photo, repo);
            CompletableFuture<List<FaceTagDTO>> foundFaces = faceService.detectFaces(photo);
            log.info("FACES DETECTED!");
            foundFaces.whenComplete((list, status) -> {
                log.info("Tagging #{} faces...", list.size());
                list.forEach(x -> System.out.println("Photo ID when adding tag: " + photo.getId()));
                list.forEach(tag -> tagService.createFaceTag(tag, photo));
            });

        } catch (OptimisticLockingFailureException | IllegalArgumentException e) {
            log.error("{} -- {} occurred when trying to save asset metadata to database", CLASS_NAME,
                    e.getClass().getSimpleName());
            return false;
        } catch (IOException e) {
            log.error("{} -- {} occurred when trying to save asset to file system at path: {}\nerror:{}", CLASS_NAME,
                    e.getClass().getSimpleName(), rootFolderPath + "/" + photo.getFileName(), e.getMessage());
            return false;
        }
        return true;
    }

    private void setBasicMetadata(MultipartFile file, Photo photo, long userID) {
        photo.setId(0);
        photo.setCreatedDate(LocalDateTime.now());
        photo.setFolderPath(rootFolderPath);
        photo.setUserId(userID);
        setFilePath(photo, file);
        setSize(photo, file);
    }

    @Override 
    public List<Photo> getByID(long userID, List<Long> ids){
        return repo.findByUserIDInList(userID, ids);
    }

    @Override
    public List<Photo> findPhotos(List<String> keywords, long userID) {
        log.info("{} -- {} finding photos...... {}", LOG_PREFIX, CLASS_NAME, String.join(", ", keywords));
        String dateString = "12-01-2026";
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd-MM-yyyy");
        LocalDate date = LocalDate.parse(dateString, formatter);
        return findPhotos(date.atStartOfDay(), ">", 150, 0, keywords.toArray(new String[keywords.size()]), userID);
    }

    @Override
    public List<Photo> findPhotos(LocalDateTime date, String operation, int limit, int offset, String[] keywords, long userID) {
        int checkedNumberOfResults = limit > 0 && limit < RESULT_SET_LIMIT ? limit : RESULT_SET_LIMIT;
        int checkedOffset = offset >= 0 ? offset : 0;
        if (keywords == null) {
            return searchPhotosAscending(checkedOffset, checkedNumberOfResults, userID);
        } else {
            log.info("{} -- {} SEARCHING for keywords: {}", LOG_PREFIX, CLASS_NAME, String.join(", ", keywords));
            return repo.searchByKeyword(Set.of(keywords), keywords.length, userID);
        }
    }

    @Override
    public List<Photo> searchPhotos(long userID) {
        return repo.findAllByUserId(userID);
    }

    @Override
    public List<Photo> searchPhotosAscending(int offset, int limit, long userID) {
        Pageable mostRecent = PageRequest.of(offset / limit, limit, Sort.by("createdDate").descending());
        return repo.findAllByUserId(userID, mostRecent).getContent();
    }

    @Override
    public List<Photo> searchPhotosByDate(LocalDateTime date, String operation, int limit, int offset, long userID) {
        log.info("{} -- {} Searching for assets created {} {}", LOG_PREFIX, CLASS_NAME, operation, date.toString());
        if (operation.equals(">")) {
            return repo.searchByDateBefore(date, userID,limit, offset);
        } else if (operation.equals("<")) {
            return repo.searchByDateAfter(date, userID, limit, offset);
        }
        throw new IllegalArgumentException("Operation Invalid");
    }

    @Override
    public GeoResponseDTO getGeoData(int limit, long userID) {
        limit = limit > 10000 ? 10000 : limit;
        Pageable geoLimit = PageRequest.of(0, limit);
        Page<Photo> photos = repo.findAllByUserId(userID ,geoLimit);
        List<GeoDataDTO> geoPoints = photos.stream()
                .filter(photo -> photo.getLatitude() != null && photo.getLongitude() != null)
                .map(photo -> new GeoDataDTO(photo))
                .collect(Collectors.toList());
        return new GeoResponseDTO(geoPoints);
    }

    public List<PhotoDto> findAllPhotosByPerson(long id){
        return repo.findPhotosByPerson(id, getUserId());
    }

    @Override
    public int sharePhoto(long userID, List<String> peopleNames, List<Long> photoIDs) {
        return changeShare(userID, peopleNames, photoIDs, true);
    }

    @Override
    public int revokeShare(Long userID, List<String> peopleNames, List<Long> photoIDs) {
        return changeShare(userID, peopleNames, photoIDs, false);
    }

    @Override 
    public List<String> getSharedWith(Long userId, Long photoId){

            List<Long> sharedWithIDs = repo.findSharedWith(userId, photoId);
            if(sharedWithIDs.size() == 0){
                return null;
            }

            return webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/admin/people/find")
                        .queryParam("ids", sharedWithIDs)
                        .build())
                .retrieve()
                .bodyToMono(new ParameterizedTypeReference<List<String>>() {})
                .block();
    }

    private void setSize(Photo photo, MultipartFile file) {
        if (photo.getSize() <= 0) {
            photo.setSize(file.getSize());
        }
    }

    private void setFilePath(Photo photo, MultipartFile file) {
        if (photo.getFileName() == null || photo.getFileName().isBlank()) {
            photo.setFileName(UUID.randomUUID().toString() + "." + file.getContentType().split("/")[1]);
        }
    }

    private void setUser(Photo photo, long userID){
        photo.setUserId(userID);
    }

    private int changeShare(Long userID, List<String> peopleNames, List<Long> photoIDs, boolean createShare) {
                if (peopleNames == null || peopleNames.isEmpty() || photoIDs == null || photoIDs.isEmpty()) {
            return 1;
        }

        List<Long> people = webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/admin/friends/find")
                        .queryParam("user", userID)
                        .queryParam("friends", peopleNames)
                        .build())
                .retrieve()
                .bodyToMono(new ParameterizedTypeReference<List<Long>>() {})
                .block();

        if (people == null || people.isEmpty()) {
            return 2;
        }

        List<Photo> photos = repo.findAllById(photoIDs);
        if (photos.size() != photoIDs.size()) {
            return 1;
        }

        for (Photo photo : photos) {
            Set<Long> currentlyShared = photo.getSharedWith();
            if(createShare){
                currentlyShared.addAll(people);
            } else{
                currentlyShared.removeAll(people);
            }
            photo.setSharedWith(currentlyShared);
            repo.save(photo);
        }

        return 0;
    }

}
