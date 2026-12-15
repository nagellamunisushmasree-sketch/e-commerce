import { api } from './api';

export const orderApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getMyOrders: builder.query({
      query: () => '/orders/my-orders',
      providesTags: ['Order'],
    }),

    getOrderById: builder.query({
      query: (id) => `/orders/${id}`,
      providesTags: ['Order'],
    }),

    getAdminOrders: builder.query({
      query: () => '/orders/admin',
      providesTags: ['Order'],
    }),

    getSellerOrders: builder.query({
      query: () => '/orders/seller',
      providesTags: ['Order'],
    }),

    getAdminReports: builder.query({
      query: () => '/reports',
      providesTags: ['Report'],
    }),

    createProductReport: builder.mutation({
      query: ({ orderId, itemId, report }) => ({
        url: `/reports/orders/${orderId}/items/${itemId}`,
        method: 'POST',
        body: { report },
      }),
      invalidatesTags: ['Report'],
    }),

    acceptOrder: builder.mutation({
      query: ({ id, deliveryDate }) => ({
        url: `/orders/${id}/accept`,
        method: 'PATCH',
        body: { deliveryDate },
      }),
      invalidatesTags: ['Order'],
    }),

    setOrderItemRating: builder.mutation({
      query: ({ orderId, itemId, rating, review }) => ({
        url: `/orders/${orderId}/items/${itemId}/rating`,
        method: 'PATCH',
        body: { rating, review },
      }),
      invalidatesTags: ['Order', 'Product'],
    }),

    requestOrderItemReturn: builder.mutation({
      query: ({ orderId, itemId, reason }) => ({
        url: `/orders/${orderId}/items/${itemId}/return`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Order'],
    }),

    acceptOrderItemReturn: builder.mutation({
      query: ({ orderId, itemId, returnDate }) => ({
        url: `/orders/${orderId}/items/${itemId}/return/accept`,
        method: 'PATCH',
        body: { returnDate },
      }),
      invalidatesTags: ['Order'],
    }),

    createOrder: builder.mutation({
      query: (orderData) => ({
        url: '/orders',
        method: 'POST',
        body: orderData,
      }),
      invalidatesTags: ['Order', 'Cart', 'Coupon'],
    }),

    getAdminSales: builder.query({
      query: (sellerId = 'all') => ({
        url: '/sales/admin',
        params: sellerId === 'all' ? undefined : { sellerId },
      }),
      providesTags: ['Order'],
    }),
  }),
});

export const {
  useGetMyOrdersQuery,
  useGetOrderByIdQuery,
  useGetAdminOrdersQuery,
  useGetSellerOrdersQuery,
  useGetAdminReportsQuery,
  useCreateProductReportMutation,
  useAcceptOrderMutation,
  useSetOrderItemRatingMutation,
  useRequestOrderItemReturnMutation,
  useAcceptOrderItemReturnMutation,
  useCreateOrderMutation,
  useGetAdminSalesQuery,
} = orderApi;