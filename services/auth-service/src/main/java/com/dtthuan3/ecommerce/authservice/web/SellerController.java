package com.dtthuan3.ecommerce.authservice.web;

import com.dtthuan3.ecommerce.authservice.iam.entity.SellerProfile;
import com.dtthuan3.ecommerce.authservice.iam.enums.SellerStatus;
import com.dtthuan3.ecommerce.authservice.iam.repository.SellerProfileRepository;
import com.dtthuan3.ecommerce.authservice.security.SecurityUtils;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Tu phuc vu cho nguoi ban: nop don mo shop, xem trang thai, sua don khi chua duyet.
 *
 * <p>Don tao ho so PENDING; admin duyet o {@code /auth/admin/sellers} moi cap role SELLER.
 * Moi user Keycloak chi co 1 shop (unique keycloak_user_id).
 */
@RestController
@RequestMapping("/auth/seller")
@PreAuthorize("isAuthenticated()")
@RequiredArgsConstructor
public class SellerController {

    private static final Logger log = LoggerFactory.getLogger(SellerController.class);

    private final SellerProfileRepository sellerProfiles;

    public record ApplyRequest(
            @NotBlank(message = "shopName is required")
            @Size(max = 255, message = "shopName must be at most 255 chars")
            String shopName,
            @Size(max = 32) String phone,
            @Size(max = 500) String address,
            @Size(max = 32) String taxId) {}

    public record UpdateProfileRequest(
            @Size(max = 255) String shopName,
            @Size(max = 32) String phone,
            @Size(max = 500) String address,
            @Size(max = 32) String taxId) {}

    /** Nop don mo shop (hoac nop lai khi bi tu choi). */
    @PostMapping(value = "/apply", consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public SellerProfile apply(@Valid @RequestBody ApplyRequest request) {
        var user = SecurityUtils.requireUser();
        var existing = sellerProfiles.findByKeycloakUserId(user.subject());
        if (existing.isPresent()) {
            var current = existing.get().getStatus();
            if (current == SellerStatus.APPROVED || current == SellerStatus.SUSPENDED
                    || current == SellerStatus.PENDING) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Shop application already exists with status: " + current);
            }
            // REJECTED/CLOSED: cho nop lai -> dua ve PENDING voi thong tin moi.
            var profile = existing.get();
            applyFields(profile, request);
            profile.setStatus(SellerStatus.PENDING);
            profile.setRejectReason(null);
            var saved = sellerProfiles.save(profile);
            log.info("User {} re-applied for shop {}", user.username(), saved.getShopName());
            return saved;
        }
        if (sellerProfiles.existsByShopNameIgnoreCase(request.shopName().trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Shop name already taken: " + request.shopName().trim());
        }
        var saved = sellerProfiles.save(SellerProfile.builder()
                .keycloakUserId(user.subject())
                .username(String.valueOf(user.username()))
                .shopName(request.shopName().trim())
                .phone(request.phone())
                .address(request.address())
                .taxId(request.taxId())
                .status(SellerStatus.PENDING)
                .build());
        log.info("User {} applied for shop {}", user.username(), saved.getShopName());
        return saved;
    }

    /** Xem ho so shop cua chinh minh. */
    @GetMapping(value = "/me", produces = MediaType.APPLICATION_JSON_VALUE)
    public SellerProfile me() {
        var user = SecurityUtils.requireUser();
        return sellerProfiles.findByKeycloakUserId(user.subject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No shop application for user: " + user.username()));
    }

    /** Sua don khi chua duyet (PENDING) - REJECTED sua la tu dong nop lai. */
    @PutMapping(value = "/profile", consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public SellerProfile updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        var user = SecurityUtils.requireUser();
        var profile = sellerProfiles.findByKeycloakUserId(user.subject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No shop application for user: " + user.username()));
        if (profile.getStatus() != SellerStatus.PENDING
                && profile.getStatus() != SellerStatus.REJECTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Shop profile can only be edited while PENDING or REJECTED");
        }
        if (request.shopName() != null && !request.shopName().isBlank()) {
            profile.setShopName(request.shopName().trim());
        }
        if (request.phone() != null) {
            profile.setPhone(request.phone());
        }
        if (request.address() != null) {
            profile.setAddress(request.address());
        }
        if (request.taxId() != null) {
            profile.setTaxId(request.taxId());
        }
        if (profile.getStatus() == SellerStatus.REJECTED) {
            profile.setStatus(SellerStatus.PENDING);
            profile.setRejectReason(null);
        }
        return sellerProfiles.save(profile);
    }

    private static void applyFields(SellerProfile profile, ApplyRequest request) {
        profile.setShopName(request.shopName().trim());
        profile.setPhone(request.phone());
        profile.setAddress(request.address());
        profile.setTaxId(request.taxId());
    }
}
