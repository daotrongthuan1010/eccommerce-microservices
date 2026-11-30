
package com.dtthuan3.ecommerce.productservice.service;

import com.dtthuan3.ecommerce.productservice.dto.response.ProductPublishingHistoryResponse;

import java.util.List;
import java.util.UUID;

public interface ProductPublishingService {

    UUID submitForApproval(
            UUID productId,
            UUID revisionId,
            UUID actorId
    );

    /**
     * Bien the co kiem tra so huu: SELLER (isAdmin=false) chi duoc gui duyet
     * hang cua shop minh (sellerId = sub dang goi).
     */
    UUID submitForApproval(
            UUID productId,
            UUID revisionId,
            UUID actorId,
            String sellerId,
            boolean isAdmin
    );

    void approve(
            UUID approvalId,
            UUID actorId
    );

    void reject(
            UUID approvalId,
            UUID actorId,
            String reason
    );

    List<ProductPublishingHistoryResponse> getPublishingHistory(
            UUID productId
    );

    /** Don cho duyet (mac dinh PENDING) kem thong tin san pham cho trang admin. */
    List<com.dtthuan3.ecommerce.productservice.dto.response.PublicationApprovalResponse> listApprovals(
            String status
    );
}
