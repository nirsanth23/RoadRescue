package com.roadrescue.provider;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TowingProviderProfileRepository extends JpaRepository<TowingProviderProfileEntity, UUID> {}
