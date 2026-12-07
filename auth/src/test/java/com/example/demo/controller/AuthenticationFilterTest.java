package com.example.demo.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.concurrent.atomic.AtomicBoolean;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class AuthenticationFilterTest {

    @Test
    void createEndpointAllowsIPv4MappedLoopbackAddress() throws Exception {
        AuthenticationFilter filter = new AuthenticationFilter(null);
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/create");
        request.setRemoteAddr("::ffff:127.0.0.1");

        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean chainCalled = new AtomicBoolean(false);

        filter.doFilterInternal(request, response, (req, res) -> chainCalled.set(true));

        assertTrue(chainCalled.get());
        assertEquals(200, response.getStatus());
    }

    @Test
    void createEndpointAllowsIPv6LoopbackAddress() throws Exception {
        AuthenticationFilter filter = new AuthenticationFilter(null);
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/create");
        request.setRemoteAddr("0:0:0:0:0:0:0:1");

        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean chainCalled = new AtomicBoolean(false);

        filter.doFilterInternal(request, response, (req, res) -> chainCalled.set(true));

        assertTrue(chainCalled.get());
        assertEquals(200, response.getStatus());
    }
}
