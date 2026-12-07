package com.example.demo.service;

import static com.example.demo.constant.Constant.LOG_PREFIX;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.lang.NonNull;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.security.PrivateKey;
import java.security.PublicKey;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.example.demo.controller.UserNotFoundException;
import com.example.demo.model.BackgroundColour;
import com.example.demo.model.Role;
import com.example.demo.model.User;
import com.example.demo.model.dto.UserSettingsDTO;
import com.example.demo.repository.UserRepository;

import io.jsonwebtoken.JwtBuilder;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class UserService {

    private final String CLASS_NAME = UserService.class.getSimpleName();

    private PrivateKey privateKey;

    private PublicKey publicKey;

    private final PasswordEncoder passwordEncoder;

    @Value("${user.token-exp}")
    private int tokenExpiryTime;

    private UserRepository repo;

    public UserService(UserRepository repo, PublicKey publicKey, PrivateKey privateKey, PasswordEncoder passwordEncoder) {
        this.repo = repo;
        this.privateKey = privateKey;
        this.publicKey = publicKey;
        this.passwordEncoder = passwordEncoder;
        log.info("{} -- {} initialised.", LOG_PREFIX, CLASS_NAME);
    }

    public boolean validateTokenForUser(String token, String username){
        try{
            Claims claims = Jwts.parser()
                    .verifyWith(publicKey)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            String userIdStr = claims.get("userID", String.class);
            if (userIdStr == null) return false;
            long id = Long.parseLong(userIdStr);
            User u = repo.findById(id).orElse(null);
            if (u == null) return false;
            return u.getUsername().equals(username);
        } catch (JwtException | IllegalArgumentException e){
            log.warn("{} -- {} token validation failed: {}", LOG_PREFIX, CLASS_NAME, e.getMessage());
            return false;
        }
    }

    public User getUser(String username, PrivateKey privateKey, PublicKey publicKey) {
        User user = repo.findByUsername(username);
        if (user != null) {
            return user;
        }
        return null;
    }

    public String getPublicKey(){
        log.info("Key encoding: {}, key: {}", publicKey.getFormat(), Base64.getEncoder().encodeToString(publicKey.getEncoded()));
        return new String(Base64.getEncoder().encodeToString(publicKey.getEncoded()));
    }

    public String authenticateUser(String username, String pass) {
        User user = repo.findByUsername(username);
        log.info("{} -- {} user: {}. Found: {}", LOG_PREFIX, CLASS_NAME, username, user);
        log.info("{} -- {} does it match? {}", LOG_PREFIX, CLASS_NAME, passwordEncoder.matches(pass, user.getPassHash()));
        if (user != null && passwordEncoder.matches(pass, user.getPassHash())) {
            return generateJWT(user);
        }
        return "";
    }

    private String generateJWT(User user) {

            Instant now = Instant.now();

            String jwt = Jwts.builder()
                    .subject(LOG_PREFIX)
                    .claim("userID", Long.toString(user.getId()))
                    .claim("role", user.getRole().toString())
                    .issuedAt(Date.from(now))
                    .expiration(Date.from(now.plusMillis(100000000)))
                    .signWith(privateKey)
                    .compact();
            //log.info("{} -- {} jwt exp: {}", LOG_PREFIX, CLASS_NAME, Jwts.parser().build().parse(jwt).getPayload());
            return jwt;
        
    }

    public boolean createUser(String username, String email, String password, Role role) {
        try {
            String hashedPass = passwordEncoder.encode(password);//BCrypt.hashpw(password, BCrypt.gensalt());
            User newUser = new User();
            newUser.setUsername(username);
            newUser.setEmail(email);
            newUser.setPassHash(hashedPass);
            newUser.setRole(role);
            log.info("user: ID = {}, uName= {}, email= {}, role={}, pass={}", newUser.getId(), newUser.getUsername(), newUser.getEmail(), newUser.getRole(), newUser.getPassHash());
            repo.save(newUser);
            return true;
        } catch (IllegalArgumentException e) {
            log.error("{} -- {} IllegalArgumentException saving user", LOG_PREFIX, CLASS_NAME);
            return false;
        }
    }

    public UserSettingsDTO getSettings(String username){
        User user = repo.findByUsername(username);
        if (user == null) {
            return new UserSettingsDTO();
        }

        UserSettingsDTO settings = new UserSettingsDTO();
        settings.setBlockedUsers(String.join(",", repo.findBlockedUsersByUsername(user.getId())));
        settings.setFriendRequests(String.join(",", repo.findFriendsByUsername(user.getId())));
        settings.setSentFriendRequests(String.join(",", repo.findSentFriendRequestsByUsername(user.getUsername())));
        settings.setReceivedFriendRequests(String.join(",", repo.findReceivedFriendRequestsByUsername(user.getUsername())));
        settings.setColour(user.getColour());
        return settings;
    }

    /**
     * update all provided settings
     * @param settings
     * @return
     */
    public Boolean updateSettings(@NonNull String username, @NonNull UserSettingsDTO settings){
        String blockUsers = settings.getBlockedUsers();
        User user = repo.findByUsername(username);
        if(user == null){
            throw new UserNotFoundException("No user found for username: " + username);
        }
        if (blockUsers != null && !blockUsers.isEmpty()){
            Arrays.asList(blockUsers.split(",")).stream().forEach(userToBlock -> blockUser(username, userToBlock));;
        }
        String friendRequests = settings.getFriendRequests();
        if (friendRequests != null && !friendRequests.isEmpty()){
            Arrays.asList(friendRequests.split(",")).stream().forEach(reciever -> sendFriendRequest(username, reciever));;
        }
        String sentFriendRequests = settings.getSentFriendRequests();
        if (sentFriendRequests != null && !sentFriendRequests.isEmpty()){
            Arrays.asList(sentFriendRequests.split(",")).stream().forEach(receiver -> sendFriendRequest(username, receiver));
        }
        String receivedFriendRequests = settings.getReceivedFriendRequests();
        if (receivedFriendRequests != null && !receivedFriendRequests.isEmpty()){
            Arrays.asList(receivedFriendRequests.split(",")).stream().forEach(requester -> sendFriendRequest(requester, username));
        }
        BackgroundColour colour = settings.getColour();
        if(colour != null){
            user.setColour(colour);
        }

        long pictureID = settings.getPictureID();
        if(pictureID != 0){
            user.setPictureID(pictureID);
        }
        repo.save(user);
        return true;
    }

    public List<String> getBlockedUsers(String username){
        User u = repo.findByUsername(username);
        return repo.findBlockedUsersByUsername(u.getId());
    }

    public boolean sendFriendRequest(String requesterUsername, String receiverUsername) {
        User requester = repo.findByUsername(requesterUsername);
        User receiver = repo.findByUsername(receiverUsername);

        if (requester == null || receiver == null) {
            return false;
        }
        if (requester.getId() == receiver.getId()) {
            return false;
        }
        if (repo.existsSentFriendRequest(requesterUsername, receiverUsername)) {
            return false;
        }

        boolean requesterBlockedReceiver = requester.getBlockedUsers().stream()
            .anyMatch(u -> u.getUsername().equals(receiverUsername));
        boolean receiverBlockedRequester = receiver.getBlockedUsers().stream()
            .anyMatch(u -> u.getUsername().equals(requesterUsername));

        if (requesterBlockedReceiver || receiverBlockedRequester) {
            return false;
        }

        requester.getSentFriendRequests().add(receiver);
        repo.save(requester);
        return true;
    }

    public List<String> getIncomingFriendRequests(String username) {
        User receiver = repo.findByUsername(username);
        if (receiver == null) {
            return List.of();
        }

        return repo.findReceivedFriendRequestsByUsername(username).stream()
            .filter(requesterUsername -> receiver.getBlockedUsers().stream()
                .noneMatch(blockedUser -> blockedUser.getUsername().equals(requesterUsername)))
            .toList();
    }

    public boolean acceptFriendRequest(String receiverUsername, String requesterUsername) {
        User receiver = repo.findByUsername(receiverUsername);
        User requester = repo.findByUsername(requesterUsername);

        if (receiver == null || requester == null) {
            return false;
        }

        boolean hasPendingRequest = requester.getSentFriendRequests().stream()
            .anyMatch(u -> u.getUsername().equals(receiverUsername));

        if (!hasPendingRequest) {
            return false;
        }

        requester.getSentFriendRequests().remove(receiver);

        receiver.getFriends().add(requester);
        requester.getFriends().add(receiver);

        repo.save(requester);
        repo.save(receiver);
        return true;
    }

    public boolean rejectFriendRequest(String receiverUsername, String requesterUsername) {
        User receiver = repo.findByUsername(receiverUsername);
        User requester = repo.findByUsername(requesterUsername);

        if (receiver == null || requester == null) {
            return false;
        }

        boolean removed = requester.getSentFriendRequests().remove(receiver);
        if (removed) {
            repo.save(requester);
        }

        return removed;
    }

    public String getUsernameForId(long id){
        User u = repo.findById(id).orElse(null);
        return u == null ? null : u.getUsername();
    }

    /**
     * 
     * @param username user to block
     * @return True if user found (and blocked), else false
     */
    public boolean blockUser(String username, String userToBlock){
        
        User u = repo.findByUsername(username);
        User u2b = repo.findByUsername(userToBlock);
        if (u == null || u2b == null){
            return false;
        }
        Set<User> blockedUsers = u.getBlockedUsers();
        blockedUsers.add(u2b);
        u.setBlockedUsers(blockedUsers);
        repo.save(u);
        return true;
    }

    public List<String> getFriends(String username){
        User u = repo.findByUsername(username);
        return repo.findFriendsByUsername(u.getId());
    }

    /**
     * 
     * @param username user to block
     * @return True if user found (and blocked), else false
     */
    public boolean addFriend(String username, String userToAdd){
        User u = repo.findByUsername(username);
        User u2b = repo.findByUsername(userToAdd);
        if (u == null || u2b == null){
            return false;
        }

        boolean hasPendingRequest = u2b.getSentFriendRequests().stream()
            .anyMatch(friend -> friend.getUsername().equals(username));

        if (!hasPendingRequest) {
            return false;
        }

        u2b.getSentFriendRequests().remove(u);

        u.getFriends().add(u2b);
        u2b.getFriends().add(u);

        repo.save(u);
        repo.save(u2b);
        return true;
    }

    public List<String> findUsersByName(String user, String nameToSearch, int numResults){
        User u = repo.findByUsername(user);
        log.info("finding {}", user);
        List<String> doNotSearch = repo.findFriendsByUsername(u.getId());
        doNotSearch.addAll(repo.findBlockedUsersByUsername(u.getId()));
        doNotSearch.add(user);

        List<String> doNotSearchLower = doNotSearch.stream()
            .map(String::toLowerCase)
            .toList();

        log.info("Do not search for: {}", doNotSearchLower.stream().reduce((x,y) -> x + ", " + y).orElse(""));
        List<String> names = repo.findUsersByName(
            nameToSearch,
            doNotSearchLower,
            PageRequest.of(0, numResults)
        );
        return names;
    }

    public boolean deleteFriend(String username, String friendusername) {
        User user = repo.findByUsername(username);
        User friend = repo.findByUsername(friendusername);

        if (user == null || friend == null) {
            return false;
        }

        boolean removed = user.getFriends().remove(friend);
        if (removed) {
            friend.getFriends().remove(user);
            repo.save(user);
            repo.save(friend);
        }

        return removed;
    }

    public boolean unblockUser(String username, String blockedUsername) {
        User user = repo.findByUsername(username);
        User blockedUser = repo.findByUsername(blockedUsername);

        if (user == null || blockedUser == null) {
            return false;
        }

        boolean removed = user.getBlockedUsers().remove(blockedUser);
        if (removed) {
            repo.save(user);
        }

        return removed;
    }

    public List<Long> findUserIDsByName(long user, List<String> friends){
        return repo.matchFriendIDsByUsername(user, friends);
    }

    public List<String> findUsersById(List<Long> ids){
        return repo.findAllById(ids)
                        .stream()
                        .map(x -> x.getUsername())
                        .collect(Collectors.toList());
    }

}
