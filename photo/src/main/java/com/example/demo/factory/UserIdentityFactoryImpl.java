package com.example.demo.factory;

import java.util.List;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

import reactor.core.publisher.Mono;

@Service
public class UserIdentityFactoryImpl implements UserIdentityFactory {

    private final WebClient webClient;

    public UserIdentityFactoryImpl(WebClient webClient) {
        this.webClient = webClient;
    }

    @Override
    public long resolveUserIdByName(long userId, String username) {
        if (userId <= 0 || username == null || username.isBlank()) {
            return 0L;
        }

        try {
            List<Long> ids = webClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/admin/friends/find")
                            .queryParam("user", userId)
                            .queryParam("friends", List.of(username.trim()))
                            .build())
                    .retrieve()
                    .bodyToMono(new ParameterizedTypeReference<List<Long>>() {})
                    .onErrorResume(e -> Mono.just(List.of()))
                    .block();

            if (ids == null || ids.isEmpty()) {
                return 0L;
            }
            return ids.getFirst();
        } catch (Exception e) {
            return 0L;
        }
    }

    @Override
    public boolean isFriend(long userId, long targetUserId) {
        if (userId <= 0 || targetUserId <= 0) {
            return false;
        }

        try {
            Boolean isFriend = webClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/admin/friends/exists")
                            .queryParam("user", userId)
                            .queryParam("otherUser", targetUserId)
                            .build())
                    .retrieve()
                    .bodyToMono(Boolean.class)
                    .onErrorResume(e -> Mono.just(false))
                    .block();
            return Boolean.TRUE.equals(isFriend);
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public boolean hasBlockedRelation(long userId, long targetUserId) {
        if (userId <= 0 || targetUserId <= 0) {
            return true;
        }

        try {
            Boolean blocked = webClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/admin/friends/blocked")
                            .queryParam("user", userId)
                            .queryParam("otherUser", targetUserId)
                            .build())
                    .retrieve()
                    .bodyToMono(Boolean.class)
                    .onErrorResume(e -> Mono.just(true))
                    .block();
            return Boolean.TRUE.equals(blocked);
        } catch (Exception e) {
            return true;
        }
    }
}
