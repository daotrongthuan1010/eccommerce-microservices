package com.dtthuan3.ecommerce.productservice.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.UUID;

/** 1 don cho duyet xuat ban kem thong tin san pham cho trang admin. */
@Getter
@Builder
public class PublicationApprovalResponse {

    private UUID id;

    private UUID productId;

    private String productCode;

    /** Chu shop (Keycloak sub) - null = hang cua san. */
    private String sellerId;

    private UUID revisionId;

    private String revisionName;

    private String status;

    private UUID submittedBy;

    private LocalDateTime submittedAt;

    private String reason;
}
