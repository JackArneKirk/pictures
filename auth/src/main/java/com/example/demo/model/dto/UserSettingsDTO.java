package com.example.demo.model.dto;

import com.example.demo.model.BackgroundColour;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UserSettingsDTO {
    private String blockedUsers;
    private String friendRequests;
    private String sentFriendRequests;
    private String receivedFriendRequests;
    private String friends;
    private BackgroundColour colour;
    private long pictureID;
}
