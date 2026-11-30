package com.dtthuan3.ecommerce.authservice.iam.enums;

/**
 * Trang thai ho so mo shop (seller_profiles).
 *
 * <p>State machine: PENDING -&gt; APPROVED | REJECTED; APPROVED &lt;-&gt; SUSPENDED;
 * APPROVED|SUSPENDED -&gt; CLOSED. REJECTED/CLOSED la terminal nhung duoc nop lai
 * (REJECTED -&gt; PENDING khi seller sua don).
 */
public enum SellerStatus {
    PENDING,
    APPROVED,
    REJECTED,
    SUSPENDED,
    CLOSED
}
