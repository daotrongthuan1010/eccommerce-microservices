# Seller Onboarding — Mở shop kiểu Shopee/Tiki (đã triển khai)

> Lát cắt MVP từ `docs/SELLER_MANAGEMENT_DESIGN.md` (Phase 2 research 2026-11-07).
> Phạm vi đã làm: role SELLER + flow duyệt mở shop + gắn shop vào sản phẩm + 2 trang FE.
> Chưa làm (xem §6): PUT/DELETE sản phẩm, scoping SELLER ở variant/SKU/media, menu
> `Duyệt shop` trong sider, settlement/analytics per-seller.

## 1. Flow chuẩn

```
Người dùng ──POST /api/auth/register {seller:true, shopName}──▶ PENDING
   │   (hoặc đã có tài khoản: POST /api/auth/seller/apply — trang /seller/apply)
   ▼
Admin ──GET /api/auth/admin/sellers?status=PENDING──▶ danh sách (trang /admin/sellers)
   ├──POST .../{id}/approve ──▶ Keycloak gán role SELLER + APPROVED ──▶ bán được
   └──POST .../{id}/reject {reason} ──▶ REJECTED (sửa đơn → tự về PENDING)
```

State machine: `PENDING → APPROVED | REJECTED`, `APPROVED ⇄ SUSPENDED`
(suspend thu hồi role SELLER, reactivate cấp lại), `REJECTED → PENDING` khi nộp lại.

## 2. Keycloak

- `infra/keycloak/realm.json` đã có role `SELLER` (cùng `ADMIN`, `USER`).
- **Keycloak live KHÔNG tự có role mới**: `--import-realm` chỉ chạy lần đầu.
  Tạo 1 lần trên live (chọn 1):
  - Admin Console → realm `ecommerce` → Realm roles → Create role `SELLER`.
  - Hoặc API (bootstrap admin): `POST {keycloak}/admin/realms/ecommerce/roles`
    body `{"name":"SELLER","description":"..."}`.
- JWT tự mang role mới qua `realm_access.roles` → mọi service map thành
  `ROLE_SELLER` (không phải sửa `JwtRoleConverter`).

## 3. API (qua gateway `/api`, đã có route — không cần thêm gateway)

| Method + path | Quyền | Mô tả |
|---|---|---|
| `POST /auth/register` `{seller, shopName?}` | public | Đăng ký + tạo hồ sơ PENDING (trả `sellerStatus: PENDING`) |
| `POST /auth/seller/apply` | login | Nộp đơn (đã có tài khoản) |
| `GET /auth/seller/me` | login | Hồ sơ shop của mình |
| `PUT /auth/seller/profile` | login | Sửa khi PENDING (REJECTED = nộp lại) |
| `GET /auth/admin/sellers?status=&page=&size=` | ADMIN | List đơn |
| `POST /auth/admin/sellers/{id}/approve` | ADMIN | Duyệt + gán SELLER |
| `POST /auth/admin/sellers/{id}/reject` `{reason?}` | ADMIN | Từ chối |
| `POST /auth/admin/sellers/{id}/suspend` | ADMIN | Tạm khóa + thu hồi SELLER |
| `POST .../{id}/reactivate` | ADMIN | Kích hoạt lại + cấp lại SELLER |
| `POST /product/products` (draft) | ADMIN, SELLER | SELLER tạo → `sellerId` = sub của mình |
| `PUT /product/products/{id}` (chỉ DRAFT, không đổi productCode) | ADMIN (mọi hàng), SELLER (hàng shop mình) | Sửa nháp |
| `DELETE /product/products/{id}` (chỉ DRAFT chưa publish, chưa có biến thể) | ADMIN (mọi hàng), SELLER (hàng shop mình) | Xóa nháp |
| `GET /product/products/mine` | SELLER, ADMIN | Trang sản phẩm của shop mình |
| `GET /product/products/admin/list?sellerId=&status=` | ADMIN | Toàn sàn (`__PLATFORM__` = hàng của sàn) |
| `POST /product/api/v1/products/{id}/revisions/{rev}/submit-for-approval` | ADMIN, SELLER (hàng shop mình) | Seller gửi duyệt (header `X-Actor-Id` = sub) |
| `GET /product/api/v1/publication-approvals?status=` | ADMIN | List đơn chờ duyệt |
| `POST /product/api/v1/publication-approvals/{id}/approve` | ADMIN | Duyệt → hàng ACTIVE lên sàn |
| `POST /product/api/v1/publication-approvals/{id}/reject` `{reason}` | ADMIN | Từ chối → về DRAFT, seller sửa gửi lại |
| `POST /product/products-media/products/{id}/media` (multipart) | ADMIN, SELLER | Upload ảnh chi tiết |

DB: bảng `seller_profiles` (Flyway `V4__seller_profiles.sql` trong auth-service,
tự chạy khi deploy); `products.seller_id` (nullable, `ddl-auto: update` tự thêm cột,
`null` = hàng của sàn).

## 4. FE

- `/register`: tích "Đăng ký bán hàng" → hiện ô tên shop.
- `/seller/apply` (login): nộp đơn / xem trạng thái / sửa-nộp lại.
- `/seller/products` (SELLER: hàng shop mình; ADMIN: toàn sàn + lọc `sellerId`):
  thêm / sửa (nháp DRAFT) / xóa / upload ảnh-video / **Gửi duyệt** (nút ở hàng DRAFT).
- `/admin/publishing` (ADMIN): duyệt đơn xuất bản → hàng ACTIVE lên sàn / từ chối kèm lý do.
- `/admin/sellers` (ADMIN): lọc đơn + Duyệt / Từ chối / Tạm khóa / Kích hoạt lại.
- Menu sider `Mở shop bán hàng` + `Sản phẩm của shop` tự hiện (seed V4).
  Menu `Duyệt shop` chưa seed (muốn khóa theo permission thì tạo qua UI
  Admin → Menus/Actions/Permissions): admin vào thẳng URL `/admin/sellers`.

## 5. Vận hành / deploy

1. Merge → CI build `auth-service`, `product-service`, FE → deploy như bình thường
   (GitHub Actions SSH + kubectl).
2. Auth-service chạy Flyway V4 (tạo `seller_profiles` + seed menu). Nếu Flyway tắt
   ở live (kiểm tra env), chạy tay file SQL.
3. Tạo role `SELLER` trên Keycloak live (§2) — approve sẽ 404 fail-fast nếu thiếu.
4. Test: register seller → PENDING → approve bằng `admin/Admin123` → login seller
   mới, JWT có `SELLER` → `POST /product/products` thành công, `GET .../mine` thấy hàng.

## 6. Follow-up (chưa làm, theo thứ tự ưu tiên)

1. Scoping SELLER cho variant/SKU/media/publishing theo `seller_id`
   (hiện ownership chỉ chặn ở tầng product draft).
2. Ẩn sản phẩm seller bị SUSPENDED khỏi browse (hiện suspend chỉ thu hồi quyền viết).
3. Menu `Duyet shop` khóa theo permission qua UI (xem `docs/RBAC-MODEL.md`).
4. Analytics per-seller + settlement (mục 5, 7 của `SELLER_MANAGEMENT_DESIGN.md`).
