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
  }),
});

export const {
  useGetProfileQuery,
  useClientRegisterMutation,
} = authApi;