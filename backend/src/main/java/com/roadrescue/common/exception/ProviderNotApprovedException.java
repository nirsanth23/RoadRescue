package com.roadrescue.common.exception;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class ProviderNotApprovedException extends DomainException {
    public ProviderNotApprovedException(
            String approvalStatus, boolean identityVerified, boolean licenceVerified, String detail) {
        super(
                HttpStatus.FORBIDDEN,
                "Provider Approval Required",
                "PROVIDER_NOT_APPROVED",
                detail,
                Map.of(
                        "approvalStatus", approvalStatus,
                        "identityVerified", identityVerified,
                        "licenceVerified", licenceVerified));
    }
}
