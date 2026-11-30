import { createApi } from '@reduxjs/toolkit/query/react';
import { axiosBaseQuery } from '../../app/api';

// Seller onboarding kieu Shopee/Tiki (flow chuan san TMDT):
// - Nguoi ban: POST /auth/seller/apply (tao ho so PENDING), GET /auth/seller/me,
//   PUT /auth/seller/profile (sua khi PENDING / nop lai khi REJECTED).
// - Admin: GET /auth/admin/sellers[?status], POST /auth/admin/sellers/{id}/
//   approve|reject|suspend|reactivate. Approve gan realm role SELLER trong Keycloak.
export interface SellerProfile {
  id: number;
  keycloakUserId: string;
  username: string;
  shopName: string;
  phone?: string | null;
  address?: string | null;
  taxId?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'CLOSED';
  rejectReason?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
}

export interface SellerPage {
  items: SellerProfile[];
  total: number;
  page: number;
  size: number;
}

export const sellerApi = createApi({
  reducerPath: 'sellerApi',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['SellerProfile', 'SellerAdminList'],
  endpoints: (build) => ({
    // POST /auth/seller/apply {shopName,phone?,address?,taxId?}
    applyForShop: build.mutation<SellerProfile, Record<string, unknown>>({
      query: (data) => ({ url: 'auth/seller/apply', method: 'post', data }),
      invalidatesTags: ['SellerProfile'],
    }),
    // GET /auth/seller/me
    getMySellerProfile: build.query<SellerProfile, void>({
      query: () => ({ url: 'auth/seller/me' }),
      providesTags: ['SellerProfile'],
    }),
    // PUT /auth/seller/profile
    updateMySellerProfile: build.mutation<SellerProfile, Record<string, unknown>>({
      query: (data) => ({ url: 'auth/seller/profile', method: 'put', data }),
      invalidatesTags: ['SellerProfile'],
    }),
    // GET /auth/admin/sellers?status=&page=&size=
    listSellerApplications: build.query<
      SellerPage,
      { status?: string; page?: number; size?: number } | void
    >({
      query: (params) => ({
        url: 'auth/admin/sellers',
        params: {
          ...(params?.status ? { status: params.status } : {}),
          ...(params?.page != null ? { page: params.page } : {}),
          ...(params?.size != null ? { size: params.size } : {}),
        },
      }),
      providesTags: ['SellerAdminList'],
    }),
    // POST /auth/admin/sellers/{id}/approve
    approveSeller: build.mutation<SellerProfile, number>({
      query: (id) => ({ url: `auth/admin/sellers/${id}/approve`, method: 'post' }),
      invalidatesTags: ['SellerAdminList'],
    }),
    // POST /auth/admin/sellers/{id}/reject {reason?}
    rejectSeller: build.mutation<SellerProfile, { id: number; reason?: string }>({
      query: ({ id, reason }) => ({
        url: `auth/admin/sellers/${id}/reject`,
        method: 'post',
        data: { reason: reason ?? null },
      }),
      invalidatesTags: ['SellerAdminList'],
    }),
    // POST /auth/admin/sellers/{id}/suspend {reason?}
    suspendSeller: build.mutation<SellerProfile, { id: number; reason?: string }>({
      query: ({ id, reason }) => ({
        url: `auth/admin/sellers/${id}/suspend`,
        method: 'post',
        data: { reason: reason ?? null },
      }),
      invalidatesTags: ['SellerAdminList'],
    }),
    // POST /auth/admin/sellers/{id}/reactivate
    reactivateSeller: build.mutation<SellerProfile, number>({
      query: (id) => ({ url: `auth/admin/sellers/${id}/reactivate`, method: 'post' }),
      invalidatesTags: ['SellerAdminList'],
    }),
  }),
});

export const {
  useApplyForShopMutation,
  useGetMySellerProfileQuery,
  useUpdateMySellerProfileMutation,
  useListSellerApplicationsQuery,
  useApproveSellerMutation,
  useRejectSellerMutation,
  useSuspendSellerMutation,
  useReactivateSellerMutation,
} = sellerApi;
