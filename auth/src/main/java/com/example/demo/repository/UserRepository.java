package com.example.demo.repository;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.demo.model.User;

public interface UserRepository extends JpaRepository<User, Long>{

    User findByUsername(String username);

    @Query("""
        SELECT u.username FROM User u
        WHERE LOWER(u.username) LIKE LOWER(CONCAT(:nameToSearch, '%'))
        AND LOWER(u.username) NOT IN :doNotSearchLower
        ORDER BY u.username
        """)
    List<String> findUsersByName(@Param("nameToSearch") String nameToSearch,
        @Param("doNotSearchLower") List<String> doNotSearchLower,
        Pageable pageable);

    @Query("SELECT bu.username FROM User u JOIN u.blockedUsers bu WHERE u.id = :userid")
    List<String> findBlockedUsersByUsername(@Param("userid") long userid);

    @Query("SELECT f.username FROM User u JOIN u.friends f WHERE u.id = :userid")
    List<String> findFriendsByUsername(@Param("userid") long userid);

    @Query("""
            SELECT f.id FROM User u
            JOIN u.friends f ON u.id = :userid
            AND f.username IN :friends
            """)
    List<Long> matchFriendIDsByUsername(@Param("userid") long userid, @Param("friends") List<String> friends);

    @Query("SELECT req.username FROM User u JOIN u.sentFriendRequests req WHERE u.username = :username")
    List<String> findSentFriendRequestsByUsername(@Param("username") String username);

    @Query("SELECT req.username FROM User u JOIN u.receivedFriendRequests req WHERE u.username = :username")
    List<String> findReceivedFriendRequestsByUsername(@Param("username") String username);

    @Query("SELECT CASE WHEN COUNT(req) > 0 THEN true ELSE false END FROM User u JOIN u.sentFriendRequests req WHERE u.username = :requester AND req.username = :receiver")
    boolean existsSentFriendRequest(@Param("requester") String requester, @Param("receiver") String receiver);

} 
