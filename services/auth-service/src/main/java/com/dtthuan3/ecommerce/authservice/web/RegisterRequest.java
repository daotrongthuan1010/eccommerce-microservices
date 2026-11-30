package com.dtthuan3.ecommerce.authservice.web;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "username is required")
                @Size(min = 3, max = 64, message = "username must be 3-64 chars")
                @Pattern(regexp = "^[a-zA-Z0-9._-]+$", message = "username has invalid characters")
                String username,
        @NotBlank(message = "email is required") @Email(message = "email is invalid") String email,
        @NotBlank(message = "password is required")
                @Size(min = 8, max = 128, message = "password must be at least 8 chars")
                String password,
        @Size(max = 64) String firstName,
        @Size(max = 64) String lastName,
        /**
         * seller=true: tao ho so mo shop PENDING (bang seller_profiles) thay vi gan
         * ngay role SELLER - admin duyet moi cap quyen (flow chuan san TMDT).
         */
        Boolean seller,
        /** Ten shop muon mo (optional - mac dinh "Shop &lt;username&gt;"). */
        @Size(max = 255, message = "shopName must be at most 255 chars") String shopName) {}
