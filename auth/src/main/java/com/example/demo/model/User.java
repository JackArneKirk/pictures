package com.example.demo.model;

import java.util.HashSet;
import java.util.Set;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private long id;

    @Column(unique = true, nullable = false)
    private String username;
    private String email;
    private String passHash;
    //private String folderPath;
    private Role role;

    //settings
    private BackgroundColour colour;

    @ManyToMany
    @JoinTable(
        name = "friend_requests",
        joinColumns = @JoinColumn(name = "requester_id"),
        inverseJoinColumns = @JoinColumn(name = "receiver_id"),
        uniqueConstraints = @UniqueConstraint(columnNames = {"requester_id", "receiver_id"})
    )
    private Set<User> sentFriendRequests = new HashSet<>();

    @ManyToMany(mappedBy = "sentFriendRequests")
    private Set<User> receivedFriendRequests = new HashSet<>();

    @ManyToMany
    @JoinTable(
        name = "friendships",
        joinColumns = @JoinColumn(name = "user_id"),
        inverseJoinColumns = @JoinColumn( name = "friend_id")
    )
    private Set<User> friends = new HashSet<>();
    @ManyToMany
    @JoinTable(
        name = "blocks",
        joinColumns = @JoinColumn(name = "user_id"),
        inverseJoinColumns = @JoinColumn( name = "enemy_id")
    )
    private Set<User> blockedUsers = new HashSet<>();
    private long pictureID;

    
}
