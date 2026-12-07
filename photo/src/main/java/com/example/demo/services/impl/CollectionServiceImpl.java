package com.example.demo.services.impl;

import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Service;

import com.example.demo.factory.UserIdentityFactory;
import com.example.demo.model.Collection;
import com.example.demo.model.Photo;
import com.example.demo.model.DTO.CollectionDTO;
import com.example.demo.model.enums.CollectionAccessLevel;
import com.example.demo.repository.CollectionRepository;
import com.example.demo.services.CollectionService;
import com.example.demo.services.PhotoService;

@Service
public class CollectionServiceImpl implements CollectionService {

    private final CollectionRepository repo;
    private final PhotoService photoService;
    private final UserIdentityFactory userIdentityFactory;

    public CollectionServiceImpl(CollectionRepository repo, PhotoService photoService, UserIdentityFactory userIdentityFactory) {
        this.repo = repo;
        this.photoService = photoService;
        this.userIdentityFactory = userIdentityFactory;
    }

    @Override
    public long createCollection(long userID) {
        return createCollection(userID, Optional.empty(), Optional.empty());
    }

    @Override
    public long createCollection(long userID, String collectionTitle) {
        return createCollection(userID, Optional.of(collectionTitle), Optional.empty());
    }

    @Override
    public long createCollection(long userID, String collectionTitle, Set<Long> photoIDs) {
        return createCollection(userID, Optional.of(collectionTitle), Optional.of(photoIDs));
    }

    @Override
    public boolean deleteCollection(long userID, long collectionID) {
        Optional<Collection> collection = repo.findById(collectionID);
        if (!collection.isEmpty()) {
            Collection c = collection.get();
            Set<Long> owners = c.getOwners();
            if (owners.contains(userID) && owners.size() == 1) {
                repo.delete(c);
                return true;
            }
        }
        return false;
    }

    @Override
    public boolean addOwner(long userID, long collectionID, String newOwnerName) {
        return addRemoveUserToCollection(userID, collectionID, newOwnerName, CollectionAccessLevel.OWNER, true);
    }

    @Override
    public boolean removeOwner(long userID, long collectionID, String ownerID) {
        return addRemoveUserToCollection(userID, collectionID, ownerID, CollectionAccessLevel.OWNER, false);

    }

    @Override
    public boolean addViewer(long userID, long collectionID, String newViewerName) {
        return addRemoveUserToCollection(userID, collectionID, newViewerName, CollectionAccessLevel.VIEWER, true);

    }

    @Override
    public boolean removeViewer(long userID, long collectionID, String viewerName) {
        return addRemoveUserToCollection(userID, collectionID, viewerName, CollectionAccessLevel.VIEWER, false);

    }

    @Override
    public boolean addContributer(long userID, long collectionID, String newContributerName) {
        return addRemoveUserToCollection(userID, collectionID, newContributerName, CollectionAccessLevel.CONTRIBUTER,
                true);
    }

    @Override
    public boolean removeContributer(long userID, long collectionID, String newContributerName) {
        return addRemoveUserToCollection(userID, collectionID, newContributerName, CollectionAccessLevel.CONTRIBUTER,
                false);
    }

    @Override
    public boolean updateCollectionAccess(long userID, long collectionID, String targetUserName,
            CollectionAccessLevel accessLevel, String action) {
        if (userID <= 0 || targetUserName == null || targetUserName.isBlank() || accessLevel == null) {
            return false;
        }

        if (action == null || action.isBlank()) {
            return false;
        }

        return switch (action.toLowerCase()) {
            case "add" -> switch (accessLevel) {
                case VIEWER -> addViewer(userID, collectionID, targetUserName);
                case CONTRIBUTER -> addContributer(userID, collectionID, targetUserName);
                case OWNER -> addOwner(userID, collectionID, targetUserName);
            };
            case "remove" -> switch (accessLevel) {
                case VIEWER -> removeViewer(userID, collectionID, targetUserName);
                case CONTRIBUTER -> removeContributer(userID, collectionID, targetUserName);
                case OWNER -> removeOwner(userID, collectionID, targetUserName);
            };
            default -> false;
        };
    }

    @Override
    public boolean addPhotos(long userID, Set<Long> photoIDs, Set<Long> collectionIDs) {
        return addRemovePhotos(userID, photoIDs, collectionIDs, true);
    }

    @Override
    public boolean removePhotos(long userID, Set<Long> photoIDs, Set<Long> collectionIDs) {
        return addRemovePhotos(userID, photoIDs, collectionIDs, false);

    }

    @Override
    public List<CollectionDTO> findAll(long userID) {
        List<Collection> collections =  repo.findAllByUserID(userID);
        return collections.stream()
                    .map(c -> new CollectionDTO(c.getId(), c.getName(), Set.copyOf(c.getPhotos().stream()
                                                                                    .map(p -> p.getId())
                                                                                    .toList())))
                    .toList();
    }

    private long createCollection(long userID, Optional<String> name, Optional<Set<Long>> photos) {
        try {
            Collection newCollection = new Collection();
            Set<Long> owners = new HashSet<Long>();
            owners.add(userID);
            newCollection.setOwners(owners);
            name.ifPresent(n -> newCollection.setName(n));
            photos.ifPresent(p -> {
                List<Long> photoList = List.copyOf(p);
                newCollection.setPhotos(Set.copyOf(photoService.getByID(userID, photoList)));
            });
            Collection collection = repo.save(newCollection);
            return collection.getId();
        } catch (Exception E) {
            return -1;
        }
    }

    private boolean addRemoveUserToCollection(long userID, long collectionID, String newPersonName,
            CollectionAccessLevel type, boolean add) {
        if (userID <= 0 || newPersonName == null || newPersonName.isBlank()) {
            return false;
        }

        Optional<Collection> collection = repo.findById(collectionID);
        if (collection.isEmpty()) {
            return false;
        }

        Collection c = collection.get();
        if (!c.getOwners().contains(userID)) {
            return false;
        }

        long targetUserId = userIdentityFactory.resolveUserIdByName(userID, newPersonName);
        if (targetUserId <= 0) {
            return false;
        }

        if (add) {
            if (!userIdentityFactory.isFriend(userID, targetUserId)) {
                return false;
            }
        } else {
            if (!isUserInCollectionRole(c, type, targetUserId)) {
                return false;
            }
            if (userIdentityFactory.hasBlockedRelation(userID, targetUserId)
                    || userIdentityFactory.hasBlockedRelation(targetUserId, userID)) {
                return false;
            }
        }

        switch (type) {
            case VIEWER:
                if (add) {
                    c.getViewers().add(targetUserId);
                } else {
                    c.getViewers().remove(targetUserId);
                }
                break;
            case CONTRIBUTER:
                if (add) {
                    c.getContributers().add(targetUserId);
                } else {
                    c.getContributers().remove(targetUserId);
                }
                break;
            case OWNER:
                if (add) {
                    c.getOwners().add(targetUserId);
                } else {
                    c.getOwners().remove(targetUserId);
                }
                break;
            default:
                return false;
        }

        repo.save(c);
        return true;
    }

    private boolean isUserInCollectionRole(Collection collection, CollectionAccessLevel type, long targetUserId) {
        return switch (type) {
            case VIEWER -> collection.getViewers().contains(targetUserId);
            case CONTRIBUTER -> collection.getContributers().contains(targetUserId);
            case OWNER -> collection.getOwners().contains(targetUserId);
        };
    }

    private boolean addRemovePhotos(long userID, Set<Long> photoIDs, Set<Long> collectionIDs, boolean add) {
        if (userID < 1 || photoIDs == null || photoIDs.size() == 0
                || collectionIDs == null || collectionIDs.size() == 0) {
            return false;
        }
        List<Photo> photos = photoService.getByID(userID, List.copyOf(photoIDs)); // only fetches photos owned by the
                                                                                  // user - prevents adding fake users
        List<Collection> collections = repo.findAllById(collectionIDs);
        collections.stream().forEach(c -> {
            if (c.getOwners().contains(userID) || c.getContributers().contains(userID))
                if (add) {
                    c.getPhotos().addAll(photos);
                } else {
                    c.getPhotos().removeAll(photos);
                }
            repo.save(c);
        });
        return true;
    }

}
