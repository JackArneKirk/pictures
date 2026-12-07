package com.example.demo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.example.demo.model.BackgroundColour;
import com.example.demo.model.User;
import com.example.demo.model.dto.UserSettingsDTO;
import com.example.demo.repository.UserRepository;
import com.example.demo.service.UserService;

@ExtendWith(MockitoExtension.class)
class DemoApplicationTests {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Test
    void contextLoads() {
    }

    @Test
    void getSettingsReturnsDtoFromUserAndRelatedQueries() {
        User user = new User();
        user.setId(1L);
        user.setUsername("alice");
        user.setColour(BackgroundColour.MINT_d4f3e2);

        when(userRepository.findByUsername("alice")).thenReturn(user);
        when(userRepository.findBlockedUsersByUsername(1L)).thenReturn(List.of("bob", "charlie"));
        when(userRepository.findFriendsByUsername(1L)).thenReturn(List.of("dana"));

        UserService userService = new UserService(userRepository, null, null, passwordEncoder);

        UserSettingsDTO settings = userService.getSettings("alice");

        assertEquals("bob,charlie", settings.getBlockedUsers());
        assertEquals("dana", settings.getFriendRequests());
        assertEquals(BackgroundColour.MINT_d4f3e2, settings.getColour());
    }

    @Test
    void addFriendRequiresPendingFriendRequest() {
        User alice = new User();
        alice.setId(1L);
        alice.setUsername("alice");

        User bob = new User();
        bob.setId(2L);
        bob.setUsername("bob");

        when(userRepository.findByUsername("alice")).thenReturn(alice);
        when(userRepository.findByUsername("bob")).thenReturn(bob);

        UserService userService = new UserService(userRepository, null, null, passwordEncoder);

        assertFalse(userService.addFriend("alice", "bob"));
    }

    @Test
    void addFriendAcceptsPendingRequestAndClearsIt() {
        User alice = new User();
        alice.setId(1L);
        alice.setUsername("alice");

        User bob = new User();
        bob.setId(2L);
        bob.setUsername("bob");

        alice.getReceivedFriendRequests().add(bob);
        bob.getSentFriendRequests().add(alice);

        when(userRepository.findByUsername("alice")).thenReturn(alice);
        when(userRepository.findByUsername("bob")).thenReturn(bob);

        UserService userService = new UserService(userRepository, null, null, passwordEncoder);

        assertTrue(userService.addFriend("alice", "bob"));
        assertTrue(alice.getFriends().contains(bob));
        assertTrue(bob.getFriends().contains(alice));
        assertFalse(alice.getSentFriendRequests().contains(bob));
        assertFalse(bob.getReceivedFriendRequests().contains(alice));
    }

}
