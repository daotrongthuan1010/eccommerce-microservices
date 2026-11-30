package com.dtthuan3.ecommerce.productservice.controller;

import com.dtthuan3.ecommerce.common.response.ApiResponse;
import com.dtthuan3.ecommerce.common.response.PageResponse;
import com.dtthuan3.ecommerce.productservice.dto.request.CreateProductDraftRequest;
import com.dtthuan3.ecommerce.productservice.dto.response.ProductCardResponse;
import com.dtthuan3.ecommerce.productservice.dto.response.ProductResponse;
import com.dtthuan3.ecommerce.productservice.service.ProductBrowseService;
import com.dtthuan3.ecommerce.productservice.service.ProductService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;

    private final ProductBrowseService productBrowseService;

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'SELLER')")
    public ResponseEntity<ApiResponse<ProductResponse>> createDraft(
            @Valid @RequestBody CreateProductDraftRequest request
    ) {
        // SELLER (khong phai ADMIN) tao thi tu dong gan shop = sub cua minh;
        // ADMIN tao = hang cua san (sellerId null).
        ProductResponse response = productService.createDraft(request, currentSellerId());

        return ResponseEntity
                .status(201)
                .body(ApiResponse.created(response));
    }

    /**
     * San pham cua shop minh (SELLER). ADMIN goi thi thay hang cua san? Khong -
     * endpoint nay scoping theo sub nguoi goi; ADMIN muon quan tri toan san thi
     * dung kenh khac (follow-up).
     */
    @GetMapping("/mine")
    @PreAuthorize("hasAnyRole('ADMIN', 'SELLER')")
    public ApiResponse<com.dtthuan3.ecommerce.common.response.PageResponse<ProductResponse>> mine(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        String sellerId = currentSellerId();
        // ADMIN khong co shop - tra rong thay vi 403 de FE hien thi dong nhat.
        Page<ProductResponse> result = sellerId == null
                ? Page.empty()
                : productService.listMine(sellerId, page, size);
        return ApiResponse.ok(
                "Lấy danh sách sản phẩm của shop thành công",
                com.dtthuan3.ecommerce.common.response.PageResponse.of(
                        result.getContent(),
                        result.getNumber(),
                        result.getSize(),
                        result.getTotalElements(),
                        result.getTotalPages()
                )
        );
    }

    @GetMapping("/{productId}")
    public ResponseEntity<ApiResponse<ProductResponse>> getById(
            @PathVariable UUID productId
    ) {
        return ResponseEntity.ok(
                ApiResponse.ok(
                        "Lấy thông tin sản phẩm thành công",
                        productService.getById(productId)
                )
        );
    }

    /**
     * Marketplace browse (2026-11-05 fe-marketplace D4): danh sach san pham da
     * xuat ban cho trang chu / tim kiem / danh muc. GET cong khai (guest) theo
     * SecurityConfig moi; chi doc, khong PII.
     */
    @GetMapping("/browse")
    public ApiResponse<PageResponse<ProductCardResponse>> browse(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) UUID brandId,
            @RequestParam(required = false) Long minPrice,
            @RequestParam(required = false) Long maxPrice,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "newest") String sort
    ) {
        Page<ProductCardResponse> result = productBrowseService.browse(
                page, size, categoryId, brandId, minPrice, maxPrice, keyword, sort
        );
        return ApiResponse.ok(
                "Lấy danh sách sản phẩm thành công",
                PageResponse.of(
                        result.getContent(),
                        result.getNumber(),
                        result.getSize(),
                        result.getTotalElements(),
                        result.getTotalPages()
                )
        );
    }

    /**
     * Sua nhap san pham (chi DRAFT). SELLER chi sua hang cua shop minh,
     * ADMIN sua moi hang. Ma san pham (productCode) khong doi duoc.
     */
    @PutMapping("/{productId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SELLER')")
    public ApiResponse<ProductResponse> updateDraft(
            @PathVariable UUID productId,
            @Valid @RequestBody com.dtthuan3.ecommerce.productservice.dto.request.UpdateProductDraftRequest request
    ) {
        return ApiResponse.ok(
                "Cập nhật sản phẩm thành công",
                productService.updateDraft(productId, request, currentSellerId(), isAdmin())
        );
    }

    /**
     * Xoa nhap san pham (chi DRAFT chua xuat ban, chua co bien the).
     * Quyen nhu sua.
     */
    @DeleteMapping("/{productId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SELLER')")
    public ResponseEntity<Void> deleteDraft(@PathVariable UUID productId) {
        productService.deleteDraft(productId, currentSellerId(), isAdmin());
        return ResponseEntity.noContent().build();
    }

    /**
     * Quan tri san (ADMIN): phan trang toan bo san pham + loc theo shop
     * (?sellerId=, "__PLATFORM__" = hang cua san) / trang thai (?status=).
     */
    @GetMapping("/admin/list")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<com.dtthuan3.ecommerce.common.response.PageResponse<ProductResponse>> listForAdmin(
            @RequestParam(required = false) String sellerId,
            @RequestParam(required = false) com.dtthuan3.ecommerce.productservice.constant.ProductStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Page<ProductResponse> result = productService.listForAdmin(sellerId, status, page, size);
        return ApiResponse.ok(
                "Lấy danh sách sản phẩm thành công",
                com.dtthuan3.ecommerce.common.response.PageResponse.of(
                        result.getContent(),
                        result.getNumber(),
                        result.getSize(),
                        result.getTotalElements(),
                        result.getTotalPages()
                )
        );
    }
    /**
     * Sub cua nguoi goi khi la SELLER thuan (khong dong thoi la ADMIN).
     * ADMIN tao hang cua san -> null. Chua login / khong co role -> null.
     */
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