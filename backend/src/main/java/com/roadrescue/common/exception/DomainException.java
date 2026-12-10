package com.roadrescue.common.exception;

import java.util.Collections;
import java.util.Map;
import org.springframework.http.HttpStatus;

public abstract class DomainException extends RuntimeException {

    private final HttpStatus status;
    private final String title;
    private final String errorCode;
    private final Map<String, Object> properties;

    protected DomainException(HttpStatus status, String title, String errorCode, String detail) {
        this(status, title, errorCode, detail, Collections.emptyMap());
    }

    protected DomainException(
            HttpStatus status, String title, String errorCode, String detail, Map<String, Object> properties) {
        super(detail);
        this.status = status;
        this.title = title;
        this.errorCode = errorCode;
        this.properties = Map.copyOf(properties);
    }

    protected DomainException(
            HttpStatus status,
            String title,
            String errorCode,
            String detail,
            Throwable cause,
            Map<String, Object> properties) {
        super(detail, cause);
        this.status = status;
        this.title = title;
        this.errorCode = errorCode;
        this.properties = Map.copyOf(properties);
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getTitle() {
        return title;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public Map<String, Object> getProperties() {
        return properties;
    }
}
