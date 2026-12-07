package com.example.demo.controllers;

import java.security.InvalidParameterException;
import java.util.Arrays;
import java.util.List;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.demo.model.enums.CollectionAccessLevel;
import com.example.demo.services.CollectionService;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestController
public class CollectionController {

    @Autowired
    private CollectionService collectionService;

    @GetMapping("/collection")
    public ResponseEntity<?> getCollections() {
        long id = fetchUserID();
        if (id > 0) {
            return ResponseEntity.ok(collectionService.findAll(id));
        } else {
            return ResponseEntity.badRequest().body("Invalid User");
        }
    }
    

    @PostMapping("/collection/create")
    public ResponseEntity<?> createCollection(@RequestParam(required = false) String title,
            @RequestParam(required = false) Set<Long> photoIDs) {
        long id = fetchUserID();
        long collectionID = 0L;
        if (id > 0) {

            if (photoIDs != null && photoIDs.size() > 0
                    && title != null && title.length() > 0) {
                collectionID = collectionService.createCollection(id, title, photoIDs);
            } else if (title != null && title.length() > 0) {
                collectionID = collectionService.createCollection(id, title);
            } else {
                collectionID = collectionService.createCollection(id);
            }
            return ResponseEntity.ok(collectionID);
        } else {
            return ResponseEntity.badRequest().body("Invalid User");
        }
    }

    @PutMapping("/collection/share")
    public ResponseEntity<?> updateCollectionOwnership(@RequestParam(required = true) long collectionID,
            @RequestParam(required = true) String userName,
            @RequestParam(required = true) String level,
            @RequestParam(required = false, defaultValue = "add") String action) {
        long currentUserId = fetchUserID();
        if (currentUserId <= 0) {
            return ResponseEntity.badRequest().body("Invalid User");
        }

        try {
            CollectionAccessLevel accessLevel = CollectionAccessLevel.from(level);
            boolean success = collectionService.updateCollectionAccess(currentUserId, collectionID, userName,
                    accessLevel, action);
            return success ? ResponseEntity.ok().build() : ResponseEntity.badRequest().body("Cannot update collection access");
        } catch (InvalidParameterException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    private long fetchUserID() {
        Authentication user = SecurityContextHolder.getContext().getAuthentication();
        return Long.valueOf(user.getName());
    }

}
