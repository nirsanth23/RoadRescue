package com.roadrescue.common.exception;

import org.springframework.http.HttpStatus;

public class TooManyRequestsException extends DomainException {
    public TooManyRequestsException(String detail) {
        super(HttpStatus.TOO_MANY_REQUESTS, "Too Many Requests", "RATE_LIMITED", detail);
    }
}
