package com.roadrescue.provider;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FuelSupplierProfileRepository extends JpaRepository<FuelSupplierProfileEntity, UUID> {}
