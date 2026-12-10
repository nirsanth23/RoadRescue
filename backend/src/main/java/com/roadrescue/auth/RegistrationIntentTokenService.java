package com.roadrescue.auth;

import com.roadrescue.common.exception.BadRequestException;
import com.roadrescue.config.RegistrationIntentProperties;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

@Service
public class RegistrationIntentTokenService {

    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();

    private final byte[] hmacKeyBytes;
    private final RegistrationIntentProperties properties;
    private final ObjectMapper objectMapper;

    public RegistrationIntentTokenService(RegistrationIntentProperties properties, ObjectMapper objectMapper) {
        if (properties.secret() == null || properties.secret().isBlank()) {
            throw new IllegalStateException("app.security.registration-intent.secret must be configured.");
        }
        this.hmacKeyBytes = properties.secret().getBytes(StandardCharsets.UTF_8);
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    public IssuedRegistrationIntent issue(UserRole intendedRole) {
        if (intendedRole == null || !intendedRole.isPublicOnboardingAllowed()) {
            throw new BadRequestException("Requested registration role is not allowed.");
        }

        Instant expiresAt = Instant.now().plus(properties.ttl());
        IntentPayload payload =
                new IntentPayload(UUID.randomUUID().toString(), intendedRole, expiresAt.getEpochSecond());

        try {
            byte[] payloadBytes = objectMapper.writeValueAsBytes(payload);
            String encodedPayload = URL_ENCODER.encodeToString(payloadBytes);
            String signature = sign(encodedPayload);
            return new IssuedRegistrationIntent(encodedPayload + "." + signature, intendedRole, expiresAt);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to issue registration intent token.", ex);
        }
    }

    public UserRole verify(String token) {
        if (token == null || token.isBlank()) {
            throw new BadRequestException(
                    "INVALID_REGISTRATION_INTENT", "Registration intent token is missing or invalid.");
        }

        String[] parts = token.trim().split("\\.");
        if (parts.length != 2 || parts[0].isBlank() || parts[1].isBlank()) {
            throw new BadRequestException(
                    "INVALID_REGISTRATION_INTENT", "Registration intent token format is invalid.");
        }

        String encodedPayload = parts[0];
        String expectedSignature = sign(encodedPayload);
        if (!MessageDigest.isEqual(
                expectedSignature.getBytes(StandardCharsets.UTF_8), parts[1].getBytes(StandardCharsets.UTF_8))) {
            throw new BadRequestException(
                    "INVALID_REGISTRATION_INTENT", "Registration intent signature validation failed.");
        }

        IntentPayload payload;
        try {
            byte[] decodedBytes = URL_DECODER.decode(encodedPayload);
            payload = objectMapper.readValue(decodedBytes, IntentPayload.class);
        } catch (Exception ex) {
            throw new BadRequestException("INVALID_REGISTRATION_INTENT", "Registration intent token is corrupted.");
        }

        if (payload == null || payload.role() == null || !payload.role().isPublicOnboardingAllowed()) {
            throw new BadRequestException(
                    "INVALID_REGISTRATION_INTENT", "Registration intent does not specify a valid public portal role.");
        }

        if (payload.expEpochSeconds() <= Instant.now().getEpochSecond()) {
            throw new BadRequestException(
                    "EXPIRED_REGISTRATION_INTENT", "Registration intent expired. Confirm your portal track below.");
        }

        return payload.role();
    }

    private String sign(String encodedPayload) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(hmacKeyBytes, HMAC_ALGORITHM));
            byte[] digest = mac.doFinal(encodedPayload.getBytes(StandardCharsets.UTF_8));
            return URL_ENCODER.encodeToString(digest);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to compute HMAC signature.", ex);
        }
    }

    private record IntentPayload(String jti, UserRole role, long expEpochSeconds) {}

    public record IssuedRegistrationIntent(String intentToken, UserRole intendedRole, Instant expiresAt) {}
}
