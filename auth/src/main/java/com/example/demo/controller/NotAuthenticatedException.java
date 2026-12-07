package com.example.demo.controller;

public class NotAuthenticatedException extends RuntimeException {
    public NotAuthenticatedException(String msg){
        super(msg);
    }
}
