package com.example.demo.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.demo.model.Photo;
import com.example.demo.model.DTO.PhotoDto;

public interface PhotoRepository extends JpaRepository<Photo, Long> {

    List<Photo> findAllByUserId(long userId);

    Page<Photo> findAllByUserId(long userId, Pageable pageable);

    @Query("""
                SELECT p FROM Photo p
                JOIN p.tags t
                JOIN t.keyword k
                WHERE k.name IN :keywords
                AND p.userId = :userID
                GROUP BY p HAVING COUNT(DISTINCT k.name) = :count
            """)
    List<Photo> searchByKeyword(@Param("keywords") Set<String> keyword, @Param("count") long count,
            @Param("userID") long userId);

    @Query("""
            SELECT p FROM Photo p
            WHERE  p.createdDate > :date
            AND p.userId = :userID
            ORDER BY p.createdDate ASC LIMIT :limit OFFSET :offset
            """)
    List<Photo> searchByDateBefore(@Param("date") LocalDateTime date, @Param("userID") long userId, int limit,
            int offset);

    @Query("""
            SELECT p FROM Photo p
            WHERE  p.createdDate > :date
            AND p.userId = :userID
            ORDER BY p.createdDate ASC LIMIT :limit OFFSET :offset
            """)
    List<Photo> searchByDateAfter(@Param("date") LocalDateTime date, @Param("userID") long userId, int limit,
            int offset);

    Optional<Photo> findFirstByTagsPersonId(long personId);

    @Query("""
            SELECT new com.example.demo.model.DTO.PhotoDto(p.id, p.fileName, p.thumbnailPath, p.folderPath)
            FROM Photo p
            LEFT JOIN PhotoTag pt
            LEFT JOIN Person per WHERE per.id = :personID
            AND p.userId = :userID
            """)
    List<PhotoDto> findPhotosByPerson(@Param("personID") long personId, @Param("userID") long userId);


    @Query ("""
        SELECT DISTINCT p
        FROM Photo p
        JOIN p.sharedWith su
        WHERE su = :userID       
        """)
    List<Photo> findSharedPhotos(@Param ("userID") long userId);

    @Query("""
        SELECT s
        FROM Photo p
        JOIN p.sharedWith s
        WHERE p.id = :photoID
        AND p.userId = :userID                  
    """)
    List<Long> findSharedWith(@Param("userID") long userId, @Param("photoID") long photoId);

    @Query( """
           SELECT p FROM Photo p    
           WHERE p.userId = :userID
           AND p.id IN :photoIDs           
   """
    )
    List<Photo> findByUserIDInList(@Param("userID") long userId, @Param("photoIDs") List<Long> photoIDs);

}


