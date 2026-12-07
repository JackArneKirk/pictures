package com.example.demo.repository;


import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.demo.model.Collection;

public interface CollectionRepository extends JpaRepository<Collection, Long>{

    @Query("""
            SELECT c
            FROM Collection c
            WHERE :userID MEMBER OF c.owners
            OR :userID MEMBER OF c.contributers
            OR :userID MEMBER OF c.viewers
    """)
    public List<Collection> findAllByUserID(@Param("userID") long userId);

    
}
