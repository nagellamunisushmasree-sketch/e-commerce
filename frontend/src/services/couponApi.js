import { api } from './api';

export const couponApi = api.injectEndpoints({
    endpoints: (builder) => ({
        // Get all coupons
        getCoupons: builder.query({
            query: () => '/coupons',
            providesTags: ['Coupon'],
        }),

        getEligibleCoupons: builder.query({
            query: () => '/coupons/eligible',
            providesTags: ['Coupon', 'Cart'],
        }),

        // Get coupon by ID
        getCouponById: builder.query({
            query: (id) => `/coupons/${id}`,
            providesTags: ['Coupon'],
        }),

        // Create coupon
        createCoupon: builder.mutation({
        query: (coupon) => ({
            url: '/coupons',
            method: 'POST',
            body: coupon,
        }),
        invalidatesTags: ['Coupon'],
        }),

        // Update coupon
        updateCoupon: builder.mutation({
        query: ({ id, ...coupon }) => ({
            url: `/coupons/${id}`,
            method: 'PATCH',
            body: coupon,
        }),
        invalidatesTags: ['Coupon'],
        }),

        // Deactivate coupon
        deleteCoupon: builder.mutation({
        query: (id) => ({
            url: `/coupons/${id}`,
            method: 'DELETE',
        }),
        invalidatesTags: ['Coupon'],
        }),
    }),
});

export const {
    useGetCouponsQuery,
    useGetEligibleCouponsQuery,
    useGetCouponByIdQuery,
    useCreateCouponMutation,
    useUpdateCouponMutation,
    useDeleteCouponMutation,
} = couponApi;
