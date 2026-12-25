import { apiClient } from '../../../api/axios';
import { ENDPOINTS } from '../../../api/endpoints';

export interface AddToCartDto {
  productId: string | number;
  quantity: number;
  color?: string;
  size?: string;
}

export interface UpdateCartItemDto {
  quantity: number;
  color?: string | null;
  size?: string | null;
}

export const fetchCart = async () => {
  try {
    const response = await apiClient.get(ENDPOINTS.CART.GET);
    return response.data;
  } catch (error) {
    // Try fallback singular / plural endpoint
    try {
      const fallback = await apiClient.get('/carts');
      return fallback.data;
    } catch {
      console.warn('Cart API fetch fallback:', error);
      return null;
    }
  }
};

export const CART_UPDATED_EVENT = 'cart:updated';

export const notifyCartUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT));
  }
};

export const addToCartApi = async (dto: AddToCartDto) => {
  try {
    const response = await apiClient.post(ENDPOINTS.CART.ADD, dto);
    notifyCartUpdated();
    return response.data;
  } catch (error) {
    try {
      const fallback = await apiClient.post('/carts/items', dto);
      notifyCartUpdated();
      return fallback.data;
    } catch {
      console.warn('Backend cart endpoint error:', error);
      throw error;
    }
  }
};

export const updateCartItemApi = async (
  itemId: string | number,
  dto: UpdateCartItemDto,
) => {
  try {
    const response = await apiClient.put(ENDPOINTS.CART.UPDATE(String(itemId)), dto);
    notifyCartUpdated();
    return response.data;
  } catch (error) {
    console.error('Failed to update cart item:', error);
    throw error;
  }
};

export const removeCartItemApi = async (itemId: string | number) => {
  try {
    const response = await apiClient.delete(ENDPOINTS.CART.REMOVE(String(itemId)));
    notifyCartUpdated();
    return response.data;
  } catch (error) {
    console.error('Failed to remove cart item:', error);
    throw error;
  }
};

export const clearCartApi = async () => {
  try {
    const response = await apiClient.delete(ENDPOINTS.CART.CLEAR);
    notifyCartUpdated();
    return response.data;
  } catch (error) {
    console.error('Failed to clear cart:', error);
    throw error;
  }
};
