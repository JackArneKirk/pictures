package com.example.demo.controllers;

import static com.example.demo.constant.Constant.LOG_PREFIX;
import static com.example.demo.utils.AuthUtils.getUserId;
import static com.example.demo.utils.StringUtils.determinePath;

import java.io.IOException;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.HandlerMapping;

import com.example.demo.model.Photo;
import com.example.demo.model.DTO.GeoResponseDTO;
import com.example.demo.model.DTO.PersonPhotoDTO;
import com.example.demo.model.DTO.PhotoDto;
import com.example.demo.model.DTO.KeywordRequestDTO;
import com.example.demo.model.DTO.SharePhotoDTO;
import com.example.demo.model.DTO.TagDTO;
import com.example.demo.model.DTO.TagnameAndIdDTO;
import com.example.demo.model.DTO.UploadedPhotoDTO;
import com.example.demo.services.FaceService;
import com.example.demo.services.KeywordService;
import com.example.demo.services.PersonService;
import com.example.demo.services.PhotoService;
import com.example.demo.services.TagService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestController
public class AssetControllerImpl implements AssetController {

    @Autowired
    private PhotoService photoService;

    @Autowired
    private KeywordService keywordService;

    @Autowired
    private TagService tagService;

    @Autowired
    private FaceService faceService;

    @Autowired
    private PersonService personService;

    @Value("${file.upload-dir}")
    private String rootFolderPath;

    @Value("${thumbnail.suffix}")
    private String thumbnailSuffix;

    private final List<String> allowedSearchOperations = new ArrayList<String>();
    private static final String CLASS_NAME = AssetControllerImpl.class.getSimpleName();

    @PostConstruct
    private void init() {
        allowedSearchOperations.add(">");
        allowedSearchOperations.add("<");
        allowedSearchOperations.add("=");
        allowedSearchOperations.add(">=");
        allowedSearchOperations.add("<=");
    }

    /**
     * Search functionality
     * 
     * @return
     */
    @GetMapping("/photos")
    public ResponseEntity<?> searchPhotos(@RequestParam(required = false) String operation,
            @RequestParam(required = false) String dateString, @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Integer offset, @RequestParam(required = false) List<String> keywords) {
        if (operation != null && !allowedSearchOperations.contains(operation)) {
            return ResponseEntity.badRequest().body("error");
        }
        List<Photo> photos = new ArrayList<Photo>();
        Long userID = fetchUserID();
        if (keywords != null && keywords.size() > 0) {
            log.info("Keywords: {}", keywords.size());
            photos = photoService.findPhotos(keywords, userID);
        } else {
            photos = photoService.searchPhotosAscending(0, 150, userID);
            log.info("User ID: {} and photos returned: {}", userID, String.join("\n", photos.stream().map(p -> "UserID: " + p.getUserId() + ", ID: " + p.getId()).collect(Collectors.toList())));
        }
        return ResponseEntity.ok()
                .body(photos.stream().map(
                        photo -> new PhotoDto(photo.getId(), photo.getFileName(), photo.getThumbnailPath(),
                                photo.getFolderPath()))
                        .collect(Collectors.toList()));

        // try {
        // DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd-MM-yyyy");
        // LocalDate date = LocalDate.parse(dateString, formatter);
        // List<Photo> photos = photoService.searchPhotosByDate(date.atStartOfDay(),
        // operation, numberOfResults,
        // checkedOffset);
        // return ResponseEntity.ok()
        // .body(photos.stream().map(photo -> new PhotoDto(photo.getFileName(),
        // photo.getThumbnailPath(),
        // photo.getFolderPath())).collect(Collectors.toList()));
        // } catch (DateTimeParseException e) {
        // log.warn("{} -- {} Bad Request when searching by date", LOG_PREFIX,
        // CLASS_NAME);
        // return ResponseEntity.badRequest().body("Date parameter must be in format
        // dd-MM-yyyy");
        // }
    }

    @GetMapping(value = "/photos/file/**", produces = MediaType.IMAGE_JPEG_VALUE)
    public ResponseEntity<?> getPhoto(HttpServletRequest request, @RequestParam(required = false) boolean thumb)
            throws IOException {
        String path = (String) request.getAttribute(HandlerMapping.PATH_WITHIN_HANDLER_MAPPING_ATTRIBUTE);
        String bestMatchPattern = (String) request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        String filePath = new AntPathMatcher().extractPathWithinPattern(bestMatchPattern, path);

        Path fullPath = Paths.get(rootFolderPath + "/" + determinePath(filePath, thumbnailSuffix, thumb));
        if (fullPath.toUri() != null) {
            Resource resource = new UrlResource(fullPath.toUri());
            return resource.exists() ? ResponseEntity.ok().body(resource)
                    : ResponseEntity.status(404).body("File not found");
        } else {
            return ResponseEntity.badRequest().body("Invalid path");
        }
    }

    @PostMapping(value = "/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadAssets(@RequestParam("file") MultipartFile[] files,
            @RequestParam("metadata") String metadata) {
        log.info("{} -- {} Received request to upload multiple files", LOG_PREFIX, CLASS_NAME);

        if (files == null || files.length == 0) {
            return ResponseEntity.badRequest().body(List.of());
        }

        ObjectMapper mapper = new ObjectMapper();
        Long userID = fetchUserID();
        try {
            Photo[] photos = mapper.readValue(metadata, Photo[].class);
            if (photos == null || photos.length == 0 || photos.length != files.length) {
                log.warn("{} -- {} File count {} does not match metadata count {}", LOG_PREFIX, CLASS_NAME,
                        files.length, photos == null ? 0 : photos.length);
                return ResponseEntity.badRequest().body(List.of());
            }

            List<UploadedPhotoDTO> uploadedPhotos = new ArrayList<>();
            for (int i = 0; i < photos.length; i++) {
                if (photoService.storePhoto(files[i], photos[i], userID)) {
                    uploadedPhotos.add(toUploadedPhoto(photos[i]));
                }
            }

            if (uploadedPhotos.isEmpty()) {
                return ResponseEntity.badRequest().body(List.of());
            }

            HttpStatusCode status = uploadedPhotos.size() == photos.length
                    ? HttpStatusCode.valueOf(200)
                    : HttpStatusCode.valueOf(207);
            return ResponseEntity.status(status).body(uploadedPhotos);
        } catch (JsonProcessingException e) {
            log.warn("poorly formatted JSON: could not be adapted to photo[].class");
            return ResponseEntity.badRequest().body(List.of());
        }
    }

    private UploadedPhotoDTO toUploadedPhoto(Photo photo) {
        String fileName = photo.getFileName();
        String filePath = photo.getFolderPath() == null
                ? fileName
                : Paths.get(photo.getFolderPath(), fileName).toString();

        String thumbnailPath = photo.getThumbnailPath();
        if (thumbnailPath == null && fileName != null) {
            int dotIndex = fileName.lastIndexOf('.');
            if (dotIndex > 0) {
                thumbnailPath = Paths.get(photo.getFolderPath(),
                        fileName.substring(0, dotIndex) + thumbnailSuffix
                                + fileName.substring(dotIndex)).toString();
            }
        }

        return new UploadedPhotoDTO(photo.getId(), fileName, filePath, thumbnailPath);
    }

    @PostMapping("/keywords")
    public ResponseEntity<?> createKeywords(@RequestBody KeywordRequestDTO request) {
        if (request == null || request.getKeywords() == null || request.getKeywords().isEmpty()) {
            return ResponseEntity.badRequest().body("keywords must be provided");
        }
        if (request.isDelete()) {
            return ResponseEntity.badRequest().body("delete mode not supported for /keywords");
        }

        try {
            List<String> createdIDs = keywordService.createKeywords(Set.copyOf(request.getKeywords()))
                    .stream()
                    .map(Object::toString)
                    .collect(Collectors.toList());
            return ResponseEntity.ok().body(createdIDs);
        } catch (Exception e) {
            log.error("{} -- {} exception saving keywords: {}. Error: {}", LOG_PREFIX, CLASS_NAME,
                    request.getKeywords(), e.getMessage());
            return ResponseEntity.badRequest().build();
        }
    }

    @PostMapping("/tags")
    public ResponseEntity<?> createTags(@RequestBody List<TagDTO> tagDTOs) {
        try {
            tagService.createTags(tagDTOs);
            return new ResponseEntity<>(HttpStatusCode.valueOf(200));
        } catch (Exception e) {
            log.error("{} -- {} exception saving tags: {}. Error: {}", LOG_PREFIX, CLASS_NAME, tagDTOs, e.getMessage());
            return ResponseEntity.badRequest().build();
        }
    }

    @GetMapping("/geos")
    public ResponseEntity<GeoResponseDTO> getPhotoGeos() {
        Long userID = fetchUserID();
        return ResponseEntity.ok().body( photoService.getGeoData(1000, userID));
    }

    @GetMapping("/similarity")
    public ResponseEntity<?> getFaceSimilarity(@RequestParam long id1, @RequestParam long id2) {
        float similarity = faceService.compareSimilarity(id1, id2);
        return ResponseEntity.ok().body(similarity);
    }

    @GetMapping("/photo/keywords")
    public ResponseEntity<?> getKeywords(@RequestParam long photoID) {
        List<String> keywords = keywordService.getKeywords(photoID);
        if (keywords == null) {
            return ResponseEntity.badRequest().body("Invalid ID");
        }
        return ResponseEntity.ok().body(String.join(", ", keywords));
    }

    @PutMapping("/photo/share")
    public ResponseEntity<?> sharePhoto(@RequestBody SharePhotoDTO request) {
        Long userID = fetchUserID();
        int result = photoService.sharePhoto(userID, request.getPeople(), request.getPhotos());
        return determineShareResponse(result, "Shared successfully");
    }

    @GetMapping("/photo/share")
    public ResponseEntity<?> getSharedWith(@RequestParam long photoID){
        long userID = fetchUserID();
        List<String> result = photoService.getSharedWith(userID, photoID);
        return ResponseEntity.ok(result);

    }

    @DeleteMapping("/photo/share")
    public ResponseEntity<?> revokeShare(@RequestBody SharePhotoDTO request){
        Long userID = fetchUserID();
        int result = photoService.revokeShare(userID, request.getPeople(), request.getPhotos());
        return determineShareResponse(result, "Share revoked successfully");
    }

    private ResponseEntity<?> determineShareResponse(int result, String message){
        switch (result) {
            case 0:
                return ResponseEntity.ok(message);
            case 1:
                return ResponseEntity.status(404).body("Photo not found");
            case 2:
                return ResponseEntity.status(404).body("Photo not found");
            default:
                return ResponseEntity.status(500).body("Unknown error");
        }
    }

    @GetMapping("/tags")
    public ResponseEntity<List<TagnameAndIdDTO>> getTags(@RequestParam(required = true) long photoID) {
        return ResponseEntity.ok().body(tagService.fetchTagsByPhoto(photoID));
    }

    @PostMapping("/person/name")
    public ResponseEntity<?> setName(@RequestParam(required = true) long personID,
            @RequestParam(required = true) String name) {
        // TODO - error handling + more useful response
        faceService.setName(personID, name);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/person/unnamed")
    public ResponseEntity<List<PersonPhotoDTO>> getUnnamed() {
        // TODO - error handling + more useful response
        List<PersonPhotoDTO> unnamedPeople = personService.findUnnamedPeople();
        return ResponseEntity.ok().body(unnamedPeople);
    }

    @GetMapping("/person/named")
    public ResponseEntity<List<PersonPhotoDTO>> getNamed() {
        // TODO - error handling + more useful response
        List<PersonPhotoDTO> namedPeople = personService.findNamedPeople();
        return ResponseEntity.ok().body(namedPeople);
    }

    @GetMapping("/person/central-image")
    public ResponseEntity<?> getMostCentralImage(@RequestParam(required = true) long personID) {
        if (personID <= 0) {
            return ResponseEntity.badRequest().body("personID must be greater than zero");
        }
        long userID = fetchUserID();
        return personService.findMostCentralPhotoForPerson(personID, userID)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    private long fetchUserID(){
        Authentication user = SecurityContextHolder.getContext().getAuthentication();
        return Long.valueOf(user.getName());
    }
}
