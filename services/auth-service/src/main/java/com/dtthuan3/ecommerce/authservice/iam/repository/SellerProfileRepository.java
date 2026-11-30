package com.dtthuan3.ecommerce.authservice.iam.repository;

import com.dtthuan3.ecommerce.authservice.iam.entity.SellerProfile;
import com.dtthuan3.ecommerce.authservice.iam.enums.SellerStatus;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SellerProfileRepository extends JpaRepository<SellerProfile, Long> {

    Optional<SellerProfile> findByKeycloakUserId(String keycloakUserId);

    Page<SellerProfile> findByStatus(SellerStatus status, Pageable pageable);

    boolean existsByKeycloakUserId(String keycloakUserId);

    boolean existsByShopNameIgnoreCase(String shopName);
}
