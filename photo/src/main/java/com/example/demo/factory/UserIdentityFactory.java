package com.example.demo.factory;

public interface UserIdentityFactory {
    long resolveUserIdByName(long userId, String username);
    boolean isFriend(long userId, long targetUserId);
    boolean hasBlockedRelation(long userId, long targetUserId);
}
