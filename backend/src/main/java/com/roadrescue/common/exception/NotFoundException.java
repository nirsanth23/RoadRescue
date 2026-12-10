package com.roadrescue.common.exception;

import org.springframework.http.HttpStatus;

public class NotFoundException extends DomainException {
    public NotFoundException(String detail) {
        super(HttpStatus.NOT_FOUND, "Not Found", "NOT_FOUND", detail);
    }
}
