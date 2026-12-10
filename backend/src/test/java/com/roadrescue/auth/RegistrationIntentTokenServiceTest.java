package com.roadrescue.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.config.RegistrationIntentProperties;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class RegistrationIntentTokenServiceTest {

    private static final String SECRET = "test-only-registration-intent-hmac-secret-key-2026";

    @Test
    void issuesAndVerifiesPublicRegistrationIntentTokens() {
        RegistrationIntentTokenService service = new RegistrationIntentTokenService(
                new RegistrationIntentProperties(SECRET, Duration.ofMinutes(15)), new ObjectMapper());

        for (UserRole role :
                new UserRole[] {UserRole.CUSTOMER, UserRole.MECHANIC, UserRole.TOWING_PROVIDER, UserRole.FUEL_SUPPLIER
                }) {
            var issued = service.issue(role);
            assertThat(issued.intendedRole()).isEqualTo(role);
            assertThat(service.verify(issued.intentToken())).isEqualTo(role);
        }
    }

    @Test
    void rejectsAdminTamperedAndExpiredTokens() throws InterruptedException {
        RegistrationIntentTokenService service = new RegistrationIntentTokenService(
                new RegistrationIntentProperties(SECRET, Duration.ofMinutes(15)), new ObjectMapper());

        assertThatThrownBy(() -> service.issue(UserRole.ADMIN))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("not allowed");

        var valid = service.issue(UserRole.CUSTOMER);
        String[] parts = valid.intentToken().split("\\.");
        String tampered = parts[0] + "x." + parts[1];

        assertThatThrownBy(() -> service.verify(tampered))
                .isInstanceOf(BadRequestException.class)
                .extracting("errorCode")
                .isEqualTo("INVALID_REGISTRATION_INTENT");

        RegistrationIntentTokenService shortLived = new RegistrationIntentTokenService(
                new RegistrationIntentProperties(SECRET, Duration.ofSeconds(1)), new ObjectMapper());
        var expiring = shortLived.issue(UserRole.MECHANIC);
        Thread.sleep(1100);
        assertThatThrownBy(() -> shortLived.verify(expiring.intentToken()))
                .isInstanceOf(BadRequestException.class)
                .extracting("errorCode")
                .isEqualTo("EXPIRED_REGISTRATION_INTENT");
    }
}
