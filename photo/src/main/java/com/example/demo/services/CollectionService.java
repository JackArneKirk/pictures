package com.example.demo.services;

import java.util.List;
import java.util.Set;

import com.example.demo.model.DTO.CollectionDTO;
import com.example.demo.model.enums.CollectionAccessLevel;

public interface CollectionService {
    long createCollection(long userID);
    long createCollection(long userID, String collectionTitle);
    long createCollection(long userID, String collectionTitle, Set<Long> photoIDs);
    boolean deleteCollection(long userID, long collectionID);
    boolean addOwner(long userID, long collectionID, String newOwnerID);
    boolean removeOwner(long userID, long collectionID, String ownerID);
    boolean addViewer(long userID, long collectionID, String newViewerID);
    boolean removeViewer(long userID, long collectionID, String viewerID);
    boolean addContributer(long userID, long collectionID, String newContributerID);
    boolean removeContributer(long userID, long collectionID, String newContributerID);
    boolean updateCollectionAccess(long userID, long collectionID, String targetUserName,
            CollectionAccessLevel accessLevel, String action);
    boolean addPhotos(long userID, Set<Long> photoIDs, Set<Long> collectionIDs);
    boolean removePhotos(long userID, Set<Long> photoIDs, Set<Long> collectionIDs);
    List<CollectionDTO> findAll(long userID);
}
