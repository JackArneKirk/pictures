package com.example.demo.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.demo.model.CredentialsDTO;
import com.example.demo.model.Role;
import com.example.demo.model.dto.BlockUserRequestDTO;
import com.example.demo.model.dto.UserSettingsDTO;
import com.example.demo.model.dto.UserTargetRequestDTO;
import com.example.demo.service.UserService;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestController
public class AuthControllerImpl implements AuthController{

    @Autowired
    private UserService userService;

    @GetMapping("/publicKey")
    public ResponseEntity<String> getPublicKey(){
        return ResponseEntity.ok(userService.getPublicKey());
    }

    
    @PostMapping("/login")
    public ResponseEntity<String> getJwt(@RequestBody CredentialsDTO loginRequest){
        String isAuthenticated = userService.authenticateUser(loginRequest.getUsername(), loginRequest.getPassword());
        if(isAuthenticated.isBlank()){
            return new ResponseEntity<String>("user not authenticated", null, 403);
        }
        return new ResponseEntity<String>(isAuthenticated, null, 200);
    }

    @PostMapping("/create")
    public ResponseEntity<Boolean> createUser(@RequestParam String username, @RequestParam String email, @RequestParam String password){

        userService.createUser(username, email, password, Role.USER);
        return new ResponseEntity<Boolean>(true, null, 200);
    }

    @GetMapping("/blocked")
    public ResponseEntity<?> getBlockedUsers(){
        String username = getUsername();
        if (username.isBlank()){ 
            return new ResponseEntity<String>("unauthorized", null, 401);
        }
        List<String> blockedUsers = userService.getBlockedUsers(username);
        return ResponseEntity.ok(blockedUsers);
    }

    @PostMapping("/users/blocked")
    public ResponseEntity<?> blockUser(@RequestBody BlockUserRequestDTO request){
        String username = getUsername();
        if (!username.isBlank() && request != null && userService.blockUser(username, request.getUserToBlock()))
            return ResponseEntity.ok("");
        else
            return ResponseEntity.badRequest().body("No user found to block");
    }

    @DeleteMapping("/users/blocked")
    public ResponseEntity<?> unblockUser(@RequestBody BlockUserRequestDTO request){
        String username = getUsername();
        if (!username.isBlank() && request != null && userService.unblockUser(username, request.getUserToBlock()))
            return ResponseEntity.ok("User unblocked");
        else
            return ResponseEntity.badRequest().body("No user found to unblock");
    }

    @GetMapping("/friend")
    public ResponseEntity<?> getFriends(){
        String username = getUsername();
        if (username.isBlank()){ 
            return new ResponseEntity<String>("unauthorized", null, 401);
        }
        List<String> friends = userService.getFriends(username);
        return ResponseEntity.ok(friends);
    }

    @PostMapping("/users/friend-requests")
    public ResponseEntity<?> createFriendRequest(@RequestBody UserTargetRequestDTO request){
        String username = getUsername();
        if (!username.isBlank() && request != null && userService.sendFriendRequest(username, request.getUserToBefriend()))
            return ResponseEntity.ok("Friend request sent");
        else
            return ResponseEntity.badRequest().body("No user found to send request to");
    }

    @DeleteMapping("/users/friend-requests")
    public ResponseEntity<?> deleteFriendRequest(@RequestBody UserTargetRequestDTO request){
        String username = getUsername();
        if (!username.isBlank() && request != null && userService.rejectFriendRequest(username, request.getUserToBefriend()))
            return ResponseEntity.ok("Friend request deleted");
        else
            return ResponseEntity.badRequest().body("No user found to delete request from");
    }

    @PostMapping("/users/friends")
    public ResponseEntity<?> addFriend(@RequestBody UserTargetRequestDTO request){
        String username = getUsername();
        if (!username.isBlank() && request != null && userService.addFriend(username, request.getUserToBefriend()))
            return ResponseEntity.ok("Friend added");
        else
            return ResponseEntity.badRequest().body("No pending friend request found");
    }

    @DeleteMapping("/users/friends")
    public ResponseEntity<?> deleteFriend(@RequestBody UserTargetRequestDTO request){
        String username = getUsername();
        if (!username.isBlank() && request != null && userService.deleteFriend(username, request.getUserToBefriend()))
            return ResponseEntity.ok("Friend deleted");
        else
            return ResponseEntity.badRequest().body("No user found to delete");
    }

    @PostMapping("/settings")
    public ResponseEntity<?> updateSettings(@RequestBody UserSettingsDTO settings){
        String username = getUsername();
        log.info("USername: {}", username);
        if(!username.isBlank() && settings != null && userService.updateSettings(username, settings)){
            return ResponseEntity.ok("Settings Updated");
        }
        return ResponseEntity.badRequest().body("User not found.");
    }

    @GetMapping("/settings")
    public ResponseEntity<?> fetchSettings(){
        String username = getUsername();
        if(!username.isBlank()){
            UserSettingsDTO settings = userService.getSettings(username);
            return ResponseEntity.ok(settings);
        }
        return ResponseEntity.badRequest().body("Invalid user");
    }

    @GetMapping("/users/search")
    public ResponseEntity<?> findByUsername(@RequestParam String partialUsername, @RequestParam int numResults){
        log.info("finding by username...");
        String username = getUsername();
        if(!username.isBlank()){
            List<String> returnedNames = userService.findUsersByName(username, partialUsername, numResults);
            return ResponseEntity.ok(returnedNames);
        }
        return ResponseEntity.badRequest().body("Invalid user");
    }

    @GetMapping("/admin/friends/find")
    public ResponseEntity<?> findByUsername(@RequestParam long user, @RequestParam List<String> friends){
        List<Long> returnedIDs = userService.findUserIDsByName(user, friends);
        return ResponseEntity.ok(returnedIDs);
    }

    @GetMapping ("/admin/people/find")
    public ResponseEntity<?> findByID(@RequestParam List<Long> ids){
        List<String> names = userService.findUsersById(ids);
        return ResponseEntity.ok(names);
    }


    private String getUsername(){
        String user = "";
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() != null){
            long authId = Long.parseLong(auth.getPrincipal().toString());
            user = userService.getUsernameForId(authId);
        }
        return user;
    }
}
