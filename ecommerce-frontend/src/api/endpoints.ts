export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';


export const ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    VERIFY_OTP: '/auth/verify-otp',
    SEND_OTP: '/auth/otp/send',
    REFRESH: '/auth/refresh',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
    ME_STATS: '/auth/me/stats',
    UPDATE_PROFILE: '/auth/profile',
    CHANGE_PASSWORD: '/auth/password/change',
    FORGOT_PASSWORD: '/auth/password/forgot',
    RESET_PASSWORD: '/auth/password/reset',
    GOOGLE_OAUTH: '/auth/google',
  },
  PRODUCTS: {
    LIST: '/products',
    DETAIL: (id: string) => `/products/${id}`,
    CATEGORIES: '/categories',
  },
  CART: {
    GET: '/cart',
    ADD: '/cart/items',
    UPDATE: (itemId: string) => `/cart/items/${itemId}`,
    REMOVE: (itemId: string) => `/cart/items/${itemId}`,
    CLEAR: '/cart',
  },
  ORDERS: {
    LIST: '/orders',
    CHECKOUT: '/orders/checkout',
    CREATE: '/orders',
    DETAIL: (id: string) => `/orders/${id}`,
    TRACKING: (id: string) => `/orders/${id}/tracking`,
    CANCEL: (id: string) => `/orders/${id}/cancel`,
    DOWNLOAD_INVOICE: (id: string) => `/orders/${id}/invoice/pdf`,
  },
  ADDRESSES: {
    LIST: '/addresses',
    CREATE: '/addresses',
    DETAIL: (id: string) => `/addresses/${id}`,
    SET_DEFAULT: (id: string) => `/addresses/${id}/default`,
    DELETE: (id: string) => `/addresses/${id}`,
  },
  DISCOUNTS: {
    VALIDATE: '/discounts/validate',
  },
  ADMIN: {
    ORDERS: '/admin/orders',
    UPDATE_ORDER_STATUS: (id: string) => `/admin/orders/${id}/status`,
    ADD_TRACKING_NOTE: (id: string) => `/orders/${id}/tracking-notes`,
    DASHBOARD_OVERVIEW: '/admin/dashboard',
    DASHBOARD_SALES: '/admin/dashboard/sales',
    DASHBOARD_ORDERS: '/admin/dashboard/orders',
    DASHBOARD_TOP_PRODUCTS: '/admin/dashboard/top-products',
    DASHBOARD_LOW_STOCK: '/admin/dashboard/low-stock',
    CATEGORIES: '/admin/categories',
    CATEGORY_DETAIL: (id: string) => `/admin/categories/${id}`,
    PRODUCTS: '/admin/products',
    PRODUCT_DETAIL: (id: string) => `/admin/products/${id}`,
  },
  PAYMENTS: {
    INITIATE: '/payments',
    GET_STATUS: (id: string) => `/payments/${id}`,
    SIMULATE_WEBHOOK: (id: string) => `/payments/${id}/simulate-webhook`,
  },
  REVIEWS: {
    SUBMIT_RATING: (productId: string | number) => `/products/${productId}/ratings`,
    GET_SUMMARY: (productId: string | number) => `/products/${productId}/ratings/summary`,
  },
};

