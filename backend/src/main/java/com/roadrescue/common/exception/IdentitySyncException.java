package com.roadrescue.common.exception;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class IdentitySyncException extends DomainException {
    public IdentitySyncException(String detail, Throwable cause) {
        super(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Identity Synchronization Unavailable",
                "IDENTITY_SYNC_FAILED",
                detail,
                cause,
                Map.of("retryable", true));
    }
}
