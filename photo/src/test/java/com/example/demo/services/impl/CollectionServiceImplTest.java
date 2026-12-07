package com.example.demo.services.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.HashSet;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.example.demo.factory.UserIdentityFactory;
import com.example.demo.model.Collection;
import com.example.demo.repository.CollectionRepository;
import com.example.demo.services.PhotoService;

class CollectionServiceImplTest {

    @Test
    void addViewer_requiresFriendship() {
        CollectionRepository repo = mock(CollectionRepository.class);
        PhotoService photoService = mock(PhotoService.class);
        UserIdentityFactory userIdentityFactory = mock(UserIdentityFactory.class);
        CollectionServiceImpl service = new CollectionServiceImpl(repo, photoService, userIdentityFactory);

        Collection collection = new Collection();
        collection.setId(10L);
        collection.setOwners(new HashSet<>(java.util.List.of(1L)));
        collection.setViewers(new HashSet<>());
        collection.setContributers(new HashSet<>());
        collection.setPhotos(new HashSet<>());

        when(repo.findById(10L)).thenReturn(Optional.of(collection));
        when(userIdentityFactory.resolveUserIdByName(1L, "alice")).thenReturn(2L);
        when(userIdentityFactory.isFriend(1L, 2L)).thenReturn(false);

        assertThat(service.addViewer(1L, 10L, "alice")).isFalse();
        assertThat(collection.getViewers()).doesNotContain(2L);
    }

    @Test
    void removeViewer_requiresCurrentMembershipAndNoBlockers() {
        CollectionRepository repo = mock(CollectionRepository.class);
        PhotoService photoService = mock(PhotoService.class);
        UserIdentityFactory userIdentityFactory = mock(UserIdentityFactory.class);
        CollectionServiceImpl service = new CollectionServiceImpl(repo, photoService, userIdentityFactory);

        Collection collection = new Collection();
        collection.setId(10L);
        collection.setOwners(new HashSet<>(java.util.List.of(1L)));
        collection.setViewers(new HashSet<>(java.util.List.of(2L)));
        collection.setContributers(new HashSet<>());
        collection.setPhotos(new HashSet<>());

        when(repo.findById(10L)).thenReturn(Optional.of(collection));
        when(userIdentityFactory.resolveUserIdByName(1L, "alice")).thenReturn(2L);
        when(userIdentityFactory.hasBlockedRelation(1L, 2L)).thenReturn(false);
        when(userIdentityFactory.hasBlockedRelation(2L, 1L)).thenReturn(false);

        assertThat(service.removeViewer(1L, 10L, "alice")).isTrue();
        assertThat(collection.getViewers()).doesNotContain(2L);
    }

    @Test
    void updateCollectionAccess_usesServicePolicyForRoleChanges() {
        CollectionRepository repo = mock(CollectionRepository.class);
        PhotoService photoService = mock(PhotoService.class);
        UserIdentityFactory userIdentityFactory = mock(UserIdentityFactory.class);
        CollectionServiceImpl service = new CollectionServiceImpl(repo, photoService, userIdentityFactory);

        Collection collection = new Collection();
        collection.setId(10L);
        collection.setOwners(new HashSet<>(java.util.List.of(1L)));
        collection.setViewers(new HashSet<>());
        collection.setContributers(new HashSet<>());
        collection.setPhotos(new HashSet<>());

        when(repo.findById(10L)).thenReturn(Optional.of(collection));
        when(userIdentityFactory.resolveUserIdByName(1L, "alice")).thenReturn(2L);
        when(userIdentityFactory.isFriend(1L, 2L)).thenReturn(true);

        assertThat(service.updateCollectionAccess(1L, 10L, "alice", com.example.demo.model.enums.CollectionAccessLevel.VIEWER, "add")).isTrue();
        assertThat(collection.getViewers()).contains(2L);
    }
}
