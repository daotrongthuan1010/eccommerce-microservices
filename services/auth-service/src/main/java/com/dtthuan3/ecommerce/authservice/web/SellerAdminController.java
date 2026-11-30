package com.dtthuan3.ecommerce.authservice.web;

import com.dtthuan3.ecommerce.authservice.iam.entity.SellerProfile;
import com.dtthuan3.ecommerce.authservice.iam.enums.SellerStatus;
import com.dtthuan3.ecommerce.authservice.iam.repository.SellerProfileRepository;
import com.dtthuan3.ecommerce.authservice.keycloak.KeycloakAdminClient;
import com.dtthuan3.ecommerce.authservice.security.SecurityUtils;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Admin duyet don mo shop (ADMIN only).
 *
 * <p>Approve: gan realm role SELLER trong Keycloak (strict - role chua co thi 404
 * fail-fast) + chuyen ho so APPROVED. Reject/Suspend/Reject kem ly do. Suspend thu
 * hoi role SELLER, reactivate cap lai.
 */
@RestController
@RequestMapping("/auth/admin/sellers")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class SellerAdminController {

    private static final Logger log = LoggerFactory.getLogger(SellerAdminController.class);

    private final SellerProfileRepository sellerProfiles;
    private final KeycloakAdminClient keycloakAdmin;

    public record DecisionRequest(
            @Size(max = 500, message = "reason must be at most 500 chars") String reason) {}

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> list(
            @RequestParam(defaultValue = "") String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safeSize = Math.min(Math.max(size, 1), 50);
        int safePage = Math.max(page, 0);
        var pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "id"));
        List<SellerProfile> items;
        long total;
        if (status == null || status.isBlank()) {
            var result = sellerProfiles.findAll(pageable);
            items = result.getContent();
            total = result.getTotalElements();
        } else {
            SellerStatus parsed;
            try {
                parsed = SellerStatus.valueOf(status.trim().toUpperCase());
            } catch (IllegalArgumentException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Invalid status: " + status + " (PENDING|APPROVED|REJECTED|SUSPENDED|CLOSED)");
            }
            var result = sellerProfiles.findByStatus(parsed, pageable);
            items = result.getContent();
            total = result.getTotalElements();
        }
        return Map.of("items", items, "total", total, "page", safePage, "size", safeSize);
    }

    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public SellerProfile detail(@PathVariable long id) {
        return sellerProfiles.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Seller application not found: " + id));
    }

    @PostMapping(value = "/{id}/approve", produces = MediaType.APPLICATION_JSON_VALUE)
    public SellerProfile approve(@PathVariable long id) {
        var profile = requireStatus(id, SellerStatus.PENDING, "approve");
        // Fail-fast khi realm chua co role SELLER (nem RealmRoleNotFoundException -> 404).
        keycloakAdmin.assignRealmRole(profile.getKeycloakUserId(), "SELLER");
        profile.setStatus(SellerStatus.APPROVED);
        profile.setRejectReason(null);
        var admin = SecurityUtils.requireUser();
        profile.setApprovedBy(String.valueOf(admin.username()));
        profile.setApprovedAt(Instant.now());
        var saved = sellerProfiles.save(profile);
        log.info("Admin {} approved shop {} (user {})",
                admin.username(), saved.getShopName(), saved.getUsername());
        return saved;
    }

    @PostMapping(value = "/{id}/reject", consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public SellerProfile reject(@PathVariable long id,
            @RequestBody(required = false) DecisionRequest request) {
        var profile = requireStatus(id, SellerStatus.PENDING, "reject");
        profile.setStatus(SellerStatus.REJECTED);
        profile.setRejectReason(request == null ? null : request.reason());
        var saved = sellerProfiles.save(profile);
        log.info("Admin rejected shop {} (user {}): {}",
                saved.getShopName(), saved.getUsername(), saved.getRejectReason());
        return saved;
    }

    @PostMapping(value = "/{id}/suspend", consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public SellerProfile suspend(@PathVariable long id,
            @RequestBody(required = false) DecisionRequest request) {
        var profile = requireStatus(id, SellerStatus.APPROVED, "suspend");
        keycloakAdmin.removeRealmRole(profile.getKeycloakUserId(), "SELLER");
        profile.setStatus(SellerStatus.SUSPENDED);
        profile.setRejectReason(request == null ? null : request.reason());
        var saved = sellerProfiles.save(profile);
        log.info("Admin suspended shop {} (user {})", saved.getShopName(), saved.getUsername());
        return saved;
    }

    @PostMapping(value = "/{id}/reactivate", produces = MediaType.APPLICATION_JSON_VALUE)
    public SellerProfile reactivate(@PathVariable long id) {
        var profile = requireStatus(id, SellerStatus.SUSPENDED, "reactivate");
        keycloakAdmin.assignRealmRole(profile.getKeycloakUserId(), "SELLER");
        profile.setStatus(SellerStatus.APPROVED);
        profile.setRejectReason(null);
        var saved = sellerProfiles.save(profile);
        log.info("Admin reactivated shop {} (user {})", saved.getShopName(), saved.getUsername());
        return saved;
    }

    private SellerProfile requireStatus(long id, SellerStatus expected, String action) {
        var profile = sellerProfiles.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Seller application not found: " + id));
        if (profile.getStatus() != expected) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Can only " + action + " application with status " + expected
                            + " (current: " + profile.getStatus() + ")");
        }
        return profile;
    }
}
