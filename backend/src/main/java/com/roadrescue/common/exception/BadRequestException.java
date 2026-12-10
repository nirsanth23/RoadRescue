package com.roadrescue.common.exception;

import org.springframework.http.HttpStatus;

public class BadRequestException extends DomainException {
    public BadRequestException(String detail) {
        super(HttpStatus.BAD_REQUEST, "Bad Request", "BAD_REQUEST", detail);
    }
}
