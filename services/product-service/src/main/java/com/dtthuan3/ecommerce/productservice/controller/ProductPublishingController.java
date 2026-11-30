
package com.dtthuan3.ecommerce.productservice.controller;

import com.dtthuan3.ecommerce.common.response.ApiResponse;
import com.dtthuan3.ecommerce.productservice.dto.request.PublicationDecisionRequest;
import com.dtthuan3.ecommerce.productservice.dto.response.ProductPublishingHistoryResponse;
import com.dtthuan3.ecommerce.productservice.dto.response.PublicationApprovalResponse;
import com.dtthuan3.ecommerce.productservice.service.ProductPublishingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ProductPublishingController {

    private final ProductPublishingService productPublishingService;

    @PostMapping(
            "/products/{productId}/revisions/{revisionId}/submit-for-approval"
    )
    @PreAuthorize("hasAnyRole('ADMIN', 'SELLER')")
    public ApiResponse<UUID> submitForApproval(
            @PathVariable UUID productId,
            @PathVariable UUID revisionId,
            @RequestHeader("X-Actor-Id") UUID actorId
    ) {
        // SELLER chi duoc gui duyet hang cua shop minh (service check ownership).
        UUID approvalId = productPublishingService.submitForApproval(
                productId,
                revisionId,
                actorId,
                currentSellerId(),
                isAdmin()
        );

        return ApiResponse.created(approvalId);
    }

    /**
     * Don cho duyet xuat ban (ADMIN): loc theo status (?status=PENDING mac dinh).
     */
    @GetMapping("/publication-approvals")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<List<PublicationApprovalResponse>> listApprovals(
            @RequestParam(defaultValue = "PENDING") String status
    ) {
        return ApiResponse.list(productPublishingService.listApprovals(status));
    }

    @PostMapping("/publication-approvals/{approvalId}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> approve(
            @PathVariable UUID approvalId,
            @RequestHeader("X-Actor-Id") UUID actorId
    ) {
        productPublishingService.approve(approvalId, actorId);
        return ApiResponse.ok();
    }

    @PostMapping("/publication-approvals/{approvalId}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> reject(
            @PathVariable UUID approvalId,
            @RequestHeader("X-Actor-Id") UUID actorId,
            @Valid @RequestBody PublicationDecisionRequest request
    ) {
        productPublishingService.reject(
                approvalId,
                actorId,
                request.reason()
        );

        return ApiResponse.ok();
    }

    @GetMapping("/products/{productId}/publishing-history")
    public ApiResponse<List<ProductPublishingHistoryResponse>> getHistory(
            @PathVariable UUID productId
    ) {
        return ApiResponse.list(
                productPublishingService.getPublishingHistory(productId)
        );
    }

    private static String currentSellerId() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (!(auth instanceof JwtAuthenticationToken jwtAuth)) {
            return null;
        }
        boolean isAdmin = jwtAuth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        boolean isSeller = jwtAuth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_SELLER".equals(a.getAuthority()));
        if (isSeller && !isAdmin) {
            return jwtAuth.getToken().getSubject();
        }
        return null;
    }

    private static boolean isAdmin() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (!(auth instanceof JwtAuthenticationToken jwtAuth)) {
            return false;
        }
        return jwtAuth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
