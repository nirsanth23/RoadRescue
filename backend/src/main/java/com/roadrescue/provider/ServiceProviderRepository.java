package com.roadrescue.provider;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ServiceProviderRepository extends JpaRepository<ServiceProviderEntity, UUID> {

    Optional<ServiceProviderEntity> findByUserAccountId(UUID userAccountId);

    Optional<ServiceProviderEntity> findByUserAccountKeycloakSubject(String keycloakSubject);
}
