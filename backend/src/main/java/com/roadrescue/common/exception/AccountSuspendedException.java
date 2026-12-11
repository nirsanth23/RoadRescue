package com.roadrescue.common.exception;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class AccountSuspendedException extends DomainException {
    public AccountSuspendedException(String reason) {
        super(
                HttpStatus.FORBIDDEN,
                "Account Suspended",
                "ACCOUNT_SUSPENDED",
                reason != null && !reason.isBlank()
                        ? "Your RoadRescue account is suspended: " + reason
                        : "Your RoadRescue account is currently suspended.",
                Map.of("accountStatus", "SUSPENDED"));
    }
}
