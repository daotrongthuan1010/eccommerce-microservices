package com.dtthuan3.ecommerce.productservice.repository;

import com.dtthuan3.ecommerce.productservice.domain.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ProductRepository
        extends JpaRepository<Product, UUID>, JpaSpecificationExecutor<Product> {

    boolean existsByProductCode(String productCode);

    Optional<Product> findByProductCode(String productCode);

    /** San pham cua 1 shop (SELLER xem hang cua minh) - phan trang theo moi tao. */
    Page<Product> findBySellerId(String sellerId, Pageable pageable);

    /**
     * Marketplace browse (2026-11-05 fe-marketplace D4): chi san pham da xuat ban
     * (status ACTIVE + co publishedRevisionId). Keyword LIKE ten trong published
     * revision — khong join trong page query de giu index don bang, enrich ten
     * o lop service.
     */
    @Query("""
        SELECT p FROM Product p
        WHERE p.status = 'ACTIVE'
          AND p.publishedRevisionId IS NOT NULL
          AND (:categoryId IS NULL OR p.categoryId = :categoryId)
          AND (:brandId IS NULL OR p.brandId = :brandId)
        ORDER BY p.updatedAt DESC
        """)
    Page<Product> findPublishedForBrowse(
            @Param("categoryId") UUID categoryId,
            @Param("brandId") UUID brandId,
            Pageable pageable
    );

    /**
     * Ban List cua findPublishedForBrowse cho nhanh browse co keyword/loc gia/
     * sort gia: cac filter do nam o product_revisions + price_schedules nen
     * phai enrich het roi loc TRUOC khi cat trang. Neu loc sau khi page SQL
     * (cach cu) thi trang 1 co the rong trong khi total van la tong chua loc
     * — bug 2026-11-09: browse?keyword=samssung tra content=[] nhung total=27.
     * Gioi han bang Pageable (service truyen cap 1000) de tranh keo vo han.
     */
    @Query("""
        SELECT p FROM Product p
        WHERE p.status = 'ACTIVE'
          AND p.publishedRevisionId IS NOT NULL
          AND (:categoryId IS NULL OR p.categoryId = :categoryId)
          AND (:brandId IS NULL OR p.brandId = :brandId)
        ORDER BY p.updatedAt DESC
        """)
    java.util.List<Product> findPublishedForBrowseList(
            @Param("categoryId") UUID categoryId,
            @Param("brandId") UUID brandId,
            Pageable pageable
    );
}