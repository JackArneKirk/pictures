package com.example.demo.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import com.example.demo.model.Collection;

@DataJpaTest
@ActiveProfiles("test")
class CollectionRepositoryTest {

    @Autowired
    private CollectionRepository collectionRepository;

    @Test
    void findAllByUserID_returnsCollectionsWhereUserHasAccess() {
        Collection userOwned = new Collection();
        userOwned.setId(1L);
        userOwned.setName("Owned by user 7");
        userOwned.setOwners(Set.of(7L));
        userOwned.setContributers(Set.of());
        userOwned.setViewers(Set.of());

        Collection other = new Collection();
        other.setId(2L);
        other.setName("Owned by another user");
        other.setOwners(Set.of(99L));
        other.setContributers(Set.of());
        other.setViewers(Set.of());

        collectionRepository.saveAll(List.of(userOwned, other));

        List<Collection> matches = collectionRepository.findAllByUserID(7L);

        assertThat(matches).hasSize(1);
        assertThat(matches.get(0).getId()).isEqualTo(1L);
    }
}
