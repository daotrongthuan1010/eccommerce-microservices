package com.dtthuan3.ecommerce.authservice.iam.entity;

import com.dtthuan3.ecommerce.authservice.iam.entity.base.BaseEntity;
import com.dtthuan3.ecommerce.authservice.iam.enums.SellerStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Ho so mo shop cua nguoi ban (1 user Keycloak - 1 shop).
 *
 * <p>Dang ky seller (checkbox "Dang ky ban hang" hoac POST /auth/seller/apply)
 * tao ban ghi PENDING; admin duyet (POST /auth/admin/sellers/{id}/approve) thi
 * gan realm role SELLER trong Keycloak + chuyen APPROVED. Tu choi thi REJECTED
 * kem ly do, seller duoc sua don nop lai.
 */
@Entity
@Table(name = "seller_profiles", indexes = {
        @Index(name = "idx_seller_user", columnList = "keycloak_user_id", unique = true),
        @Index(name = "idx_seller_status", columnList = "status")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SellerProfile extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Keycloak user id (sub) cua chu shop. */
    @Column(name = "keycloak_user_id", length = 36, nullable = false, unique = true)
    private String keycloakUserId;

    @Column(name = "username", length = 100, nullable = false)
    private String username;

    @Column(name = "shop_name", length = 255, nullable = false)
    private String shopName;

    @Column(name = "phone", length = 32)
    private String phone;

    @Column(name = "address", length = 500)
    private String address;

    /** Ma so thue (KYC nhe Phase 1 - tu khai, chua xac minh). */
    @Column(name = "tax_id", length = 32)
    private String taxId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 20, nullable = false)
    @Builder.Default
    private SellerStatus status = SellerStatus.PENDING;

    @Column(name = "reject_reason", length = 500)
    private String rejectReason;

    @Column(name = "approved_by", length = 100)
    private String approvedBy;

    @Column(name = "approved_at")
    private Instant approvedAt;
}
