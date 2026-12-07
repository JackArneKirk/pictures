package com.example.demo.model.enums;

import java.security.InvalidParameterException;
import java.util.Arrays;

public enum CollectionAccessLevel {
    VIEWER,
    CONTRIBUTER,
    OWNER;

    public static CollectionAccessLevel from(String level) throws InvalidParameterException {
        if (level == null) {
            throw new InvalidParameterException("Invalid collection access level. Please select one of " +
                    String.join(",",
                            Arrays.stream(values()).map(Enum::name).toList()));
        }

        return switch (level.trim().toLowerCase()) {
            case "viewer" -> VIEWER;
            case "contributer" -> CONTRIBUTER;
            case "owner" -> OWNER;
            default -> throw new InvalidParameterException("Invalid collection access level. Please select one of " +
                    String.join(",",
                            Arrays.stream(values()).map(Enum::name).toList()));
        };
    }
}
