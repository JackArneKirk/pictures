package com.example.demo.model;

import java.util.Set;

import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;


@AllArgsConstructor 
@NoArgsConstructor 
@Getter 
@Setter 
@Entity 
public class Collection {
    @Id 
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private long id;
    private String name;
    @ElementCollection 
    private Set<Long> owners;
    @ElementCollection 
    private Set<Long> contributers;
    @ElementCollection 
    private Set<Long> viewers;
    @ManyToMany 
    @JoinTable (        
        name = "album_entries",
        joinColumns = @JoinColumn(name = "album_id"),
        inverseJoinColumns = @JoinColumn( name = "photo_id")
    )
    private Set<Photo> photos;
    @ManyToOne 
    @JoinColumn(name = "album_cover_photo_id")
    private Photo albumCover;
}
