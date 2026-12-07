package com.example.demo.utils;

import org.springframework.security.core.context.SecurityContextHolder;

import lombok.extern.slf4j.Slf4j;

@Slf4j
public class AuthUtils {
    
    public static long getUserId(){
        String userID = SecurityContextHolder.getContext()
                        .getAuthentication()
                        .getPrincipal().toString();
        log.info("User ID: " + userID);
        return Long.parseLong(userID);
        
    }
}
