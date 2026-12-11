package com.roadrescue.admin.catalog;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlatformPolicyRepository extends JpaRepository<PlatformPolicyEntity, String> {

    List<PlatformPolicyEntity> findAllByOrderByPolicyKeyAsc();
}
