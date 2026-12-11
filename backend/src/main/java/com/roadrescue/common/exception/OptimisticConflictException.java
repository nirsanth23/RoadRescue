package com.roadrescue.common.exception;

import org.springframework.http.HttpStatus;

public class OptimisticConflictException extends DomainException {
    public OptimisticConflictException(String detail) {
        super(HttpStatus.CONFLICT, "Concurrent Modification", "OPTIMISTIC_LOCK_CONFLICT", detail);
    }
}
