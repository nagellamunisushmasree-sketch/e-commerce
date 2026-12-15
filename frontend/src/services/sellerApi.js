import { api } from './api';

export const sellerApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getSellerProfile: builder.query({
      query: () => '/sellers/profile',
      providesTags: ['Seller'],
    }),

    getSellerDashboard: builder.query({
      query: () => '/sellers/dashboard',
    }),

    // Get all seller applications
    getSellers: builder.query({
      query: () => '/sellers',
      providesTags: ['Seller'],
    }),

    getSellerProducts: builder.query({
      query:(id) => `/sellers/${id}/products`,
    }),

    // Approve or reject seller
    updateSellerStatus: builder.mutation({
      query: ({ id, status }) => ({
        url: `/sellers/${id}/status`,
        method: 'PATCH',
        body: { status },
      }),
      invalidatesTags: ['Seller'],
    }),
  }),
});

export const {
  useGetSellerProfileQuery,
  useGetSellerProductsQuery,
  useGetSellersQuery,
  useUpdateSellerStatusMutation,
  useGetSellerDashboardQuery,
} = sellerApi;
