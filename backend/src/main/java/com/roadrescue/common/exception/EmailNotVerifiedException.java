package com.roadrescue.common.exception;

import org.springframework.http.HttpStatus;

public class EmailNotVerifiedException extends DomainException {
    public EmailNotVerifiedException() {
        super(
                HttpStatus.FORBIDDEN,
                "Email Verification Required",
                "EMAIL_NOT_VERIFIED",
                "Verify your email address before accessing RoadRescue onboarding or protected APIs.");
    }
}
