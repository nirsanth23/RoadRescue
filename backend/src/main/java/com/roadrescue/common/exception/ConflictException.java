package com.roadrescue.common.exception;

import org.springframework.http.HttpStatus;

public class ConflictException extends DomainException {
    public ConflictException(String errorCode, String detail) {
        super(HttpStatus.CONFLICT, "Conflict", errorCode, detail);
    }
}
