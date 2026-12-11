package com.roadrescue.admin.provider;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProviderVerificationItemRepository extends JpaRepository<ProviderVerificationItemEntity, UUID> {

    List<ProviderVerificationItemEntity> findByProviderIdOrderByCheckCodeAsc(UUID providerId);
}
