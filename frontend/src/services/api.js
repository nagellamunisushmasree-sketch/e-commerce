import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

const endpointRoles = {
  getProducts: 'CLIENT',
  getProductById: 'CLIENT',
  getCart: 'CLIENT',
  addToCart: 'CLIENT',
  updateCartItem: 'CLIENT',
  saveCartItemForLater: 'CLIENT',
  removeFromCart: 'CLIENT',
  getSavedItems: 'CLIENT',
  saveItem: 'CLIENT',
  getMyOrders: 'CLIENT',
  setOrderItemRating: 'CLIENT',
  getProfile: 'CLIENT',
  createOrder: 'CLIENT',
  getAddresses: 'CLIENT',
  createAddress: 'CLIENT',
  deleteAddress: 'CLIENT',
  getAdminProducts: ['ADMIN', 'SELLER'],
  uploadProductImage: ['ADMIN', 'SELLER'],
  addProduct: ['ADMIN', 'SELLER'],
  updateProduct: ['ADMIN', 'SELLER'],
  deleteProduct: ['ADMIN', 'SELLER'],
  getAdminOrders: 'ADMIN',
  getAdminReports: 'ADMIN',
  getSellerOrders: 'SELLER',
  getSellerDashboard: 'SELLER',
  createProductReport: 'CLIENT',
  getSellerProfile: 'SELLER',
  acceptOrder: ['ADMIN', 'SELLER'],
  acceptOrderItemReturn: ['ADMIN', 'SELLER'],
  getAdminSales: 'ADMIN',
  getChatMessages: 'CLIENT',
  sendChatMessage: 'CLIENT',
  getAdminConversations: 'ADMIN',
  getAdminChatThread: 'ADMIN',
  replyToChat: 'ADMIN',
  getSellers: 'ADMIN',
  updateSellerStatus: 'ADMIN',
  getCoupons: 'ADMIN',
  getEligibleCoupons: 'CLIENT',
  getCouponById: 'ADMIN',
  createCoupon: 'ADMIN',
  updateCoupon: 'ADMIN',
  deleteCoupon: 'ADMIN',
};

const fetchBase = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  credentials: 'include',
  prepareHeaders: (headers) => {
    const token = localStorage.getItem('token');

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  },
});

const roleAwareBaseQuery = (args, api, extraOptions) => {
  const requiredRole = endpointRoles[api.endpoint];
  const currentRole = localStorage.getItem('role');

  if (
    requiredRole &&
    (Array.isArray(requiredRole)
      ? !requiredRole.includes(currentRole)
      : currentRole !== requiredRole)
  ) {
    const roleLabel = Array.isArray(requiredRole)
      ? requiredRole.map((role) => role.toLowerCase()).join(' or ')
      : requiredRole.toLowerCase();
    return {
      error: {
        status: 403,
        data: {
          message: `This API is only available to ${roleLabel} accounts.`,
        },
      },
    };
  }

  return fetchBase(args, api, extraOptions);
};

export const api = createApi({
  reducerPath: 'api',
  baseQuery: roleAwareBaseQuery,

  tagTypes: ['Product', 'Cart', 'Order', 'SavedItems', 'Address', 'Chat', 'Seller', 'Report','Coupon',],

  endpoints: () => ({}),
});