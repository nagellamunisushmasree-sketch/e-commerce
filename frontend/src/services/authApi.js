import { api } from './api';

export const authApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getProfile: builder.query({
      query: () => '/users/profile',
    }),

    clientRegister: builder.mutation({
      query: (userData) => ({
        url: '/auth/client/register',
        method: 'POST',
        body: userData,
      }),
    }),

    registerSeller: builder.mutation({
      query: (sellerData) => ({
        url: '/sellers/register',
        method: 'POST',
        body: sellerData,
      }),
    }),
  }),
});

export const {
  useGetProfileQuery,
  useClientRegisterMutation,
  useRegisterSellerMutation,
} = authApi;