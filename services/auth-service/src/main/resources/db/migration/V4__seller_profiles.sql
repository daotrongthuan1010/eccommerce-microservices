-- V4: Ho so mo shop (seller onboarding kieu Shopee/Tiki).
-- Dang ky seller tao ban ghi PENDING; admin duyet -> gan realm role SELLER
-- trong Keycloak + chuyen APPROVED. 1 user Keycloak = 1 shop (unique keycloak_user_id).
CREATE TABLE IF NOT EXISTS seller_profiles (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  keycloak_user_id VARCHAR(36) NOT NULL UNIQUE,
  username VARCHAR(100) NOT NULL,
  shop_name VARCHAR(255) NOT NULL,
  phone VARCHAR(32) NULL,
  address VARCHAR(500) NULL,
  tax_id VARCHAR(32) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  reject_reason VARCHAR(500) NULL,
  approved_by VARCHAR(100) NULL,
  approved_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  created_by VARCHAR(100) NULL,
  updated_by VARCHAR(100) NULL
);
CREATE INDEX idx_seller_status ON seller_profiles (status);

-- Menu sider "Mo shop" (public nhu V3: khong gan permission -> moi user da login deu thay).
INSERT IGNORE INTO menus (code, name, path, icon, parent_id, order_no, is_active, is_default) VALUES
  ('SELLER_APPLY', 'Mo shop ban hang', '/seller/apply', 'shopping', NULL, 135, 1, 0),
  ('SELLER_PRODUCTS', 'San pham cua shop', '/seller/products', 'shopping', NULL, 136, 1, 0);
UPDATE menus SET name = 'Mo shop ban hang', path = '/seller/apply', icon = 'shopping',
  parent_id = NULL, order_no = 135, is_active = 1, is_default = 0 WHERE code = 'SELLER_APPLY';
UPDATE menus SET name = 'San pham cua shop', path = '/seller/products', icon = 'shopping',
  parent_id = NULL, order_no = 136, is_active = 1, is_default = 0 WHERE code = 'SELLER_PRODUCTS';
