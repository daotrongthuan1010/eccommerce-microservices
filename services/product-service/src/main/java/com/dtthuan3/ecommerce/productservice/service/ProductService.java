package com.dtthuan3.ecommerce.productservice.service;

import com.dtthuan3.ecommerce.productservice.constant.ProductStatus;
import com.dtthuan3.ecommerce.productservice.dto.request.CreateProductDraftRequest;
import com.dtthuan3.ecommerce.productservice.dto.request.UpdateProductDraftRequest;
import com.dtthuan3.ecommerce.productservice.dto.response.ProductResponse;
import org.springframework.data.domain.Page;

import java.util.UUID;

public interface ProductService {

    /**
     * Tao nhap san pham. sellerId = Keycloak sub cua chu shop (SELLER tao);
     * null = hang cua san do ADMIN tao.
     */
    ProductResponse createDraft(CreateProductDraftRequest request, String sellerId);

    ProductResponse getById(UUID productId);

    /** Trang san pham cua 1 shop (SELLER xem hang cua minh). */
    Page<ProductResponse> listMine(String sellerId, int page, int size);

    /**
     * Sua nhap san pham (chi DRAFT). SELLER chi duoc sua hang cua shop minh
     * (isAdmin=false + sellerId=sub); ADMIN (isAdmin=true) sua moi hang.
     */
    ProductResponse updateDraft(UUID productId, UpdateProductDraftRequest request,
            String sellerId, boolean isAdmin);

    /**
     * Xoa nhap san pham (chi DRAFT chua xuat ban va chua co bien the).
     * Quyen nhu updateDraft.
     */
    void deleteDraft(UUID productId, String sellerId, boolean isAdmin);

    /** Quan tri san (ADMIN): phan trang + loc theo shop / trang thai. */
    Page<ProductResponse> listForAdmin(String sellerId, ProductStatus status, int page, int size);
}