import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  fetchCart,
  addToCartApi,
  updateCartItemApi,
  removeCartItemApi,
  clearCartApi,
  CART_UPDATED_EVENT,
  type AddToCartDto,
} from '../features/cart/api/cart.api';
import { validateDiscountApi } from '../features/checkout/api/checkout.api';
import { parsePrice } from '../utils/price.utils';
import { useAuth } from '../features/auth/hooks/useAuth';

export const exchangeRate = 4100; // 1 USD = 4,100 KHR

export interface CartContextValue {
  cartItems: any[];
  loading: boolean;
  updatingItemId: string | number | null;
  subtotal: number;
  totalCount: number;
  discountAmount: number;
  grandTotalUsd: number;
  grandTotalKhr: number;
  promoCode: string;
  setPromoCode: React.Dispatch<React.SetStateAction<string>>;
  appliedPromo: string | null;
  promoError: string | null;
  cartError: string | null;
  clearCartError: () => void;
  addToCart: (dto: AddToCartDto, productPreview?: any) => Promise<void>;
  handleUpdateQuantity: (itemId: string | number, newQuantity: number) => Promise<void>;
  handleUpdateVariant: (
    itemId: string | number,
    updates: { quantity: number; color?: string | null; size?: string | null },
  ) => Promise<void>;
  handleRemoveItem: (itemId: string | number) => Promise<void>;
  handleClearCart: () => Promise<void>;
  handleApplyPromo: () => Promise<void>;
  handleRemovePromo: () => void;
  refreshCart: (silent?: boolean) => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<string | number | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);

  // Promo Code State
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [promoError, setPromoError] = useState<string | null>(null);

  const isMutatingRef = useRef(false);

  const refreshCart = useCallback(async (silent = false) => {
    if (!isAuthenticated) {
      setCartItems([]);
      setAppliedPromo(null);
      setDiscountAmount(0);
      setLoading(false);
      return;
    }

    if (!silent) {
      setLoading(true);
    }
    try {
      const data = await fetchCart();
      if (data && Array.isArray(data.items)) {
        setCartItems(data.items);
      } else {
        setCartItems([]);
      }
    } catch (err) {
      console.error('Error loading cart data:', err);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [isAuthenticated]);

  // Load cart when auth state / user changes
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      void refreshCart(false);
    } else {
      setCartItems([]);
      setAppliedPromo(null);
      setDiscountAmount(0);
      setLoading(false);
    }
  }, [isAuthenticated, user?.id, refreshCart]);

  // Listen to global cart:updated events triggered by any cart API call
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleExternalUpdate = () => {
      if (!isMutatingRef.current && isAuthenticated) {
        void refreshCart(true);
      }
    };
    window.addEventListener(CART_UPDATED_EVENT, handleExternalUpdate);
    return () => window.removeEventListener(CART_UPDATED_EVENT, handleExternalUpdate);
  }, [isAuthenticated, refreshCart]);

  // Derived Totals
  const subtotal = useMemo(
    () =>
      cartItems.reduce((acc, item) => {
        const price = parsePrice(item.product?.price || 0);
        return acc + price * (Number(item.quantity) || 0);
      }, 0),
    [cartItems],
  );

  const totalCount = useMemo(
    () => cartItems.reduce((acc, item) => acc + (Number(item.quantity) || 0), 0),
    [cartItems],
  );

  const grandTotalUsd = Math.max(0, subtotal - discountAmount);
  const grandTotalKhr = Math.round(grandTotalUsd * exchangeRate);

  // Add item to cart with instant optimistic count update + authoritative backend sync
  const addToCart = useCallback(
    async (dto: AddToCartDto, productPreview?: any) => {
      setCartError(null);
      const qty = Math.max(1, Number(dto.quantity) || 1);
      const previousItems = cartItems;

      // Optimistically update cart items so nav badges update immediately
      setCartItems((prev) => {
        const matchIndex = prev.findIndex(
          (item) =>
            String(item.productId) === String(dto.productId) &&
            (item.selectedColor || null) === (dto.color || null) &&
            (item.selectedSize || null) === (dto.size || null),
        );

        if (matchIndex >= 0) {
          return prev.map((item, idx) =>
            idx === matchIndex
              ? { ...item, quantity: (Number(item.quantity) || 0) + qty }
              : item,
          );
        }

        return [
          ...prev,
          {
            id: `temp-${Date.now()}-${dto.productId}`,
            productId: dto.productId,
            quantity: qty,
            selectedColor: dto.color || null,
            selectedSize: dto.size || null,
            product: productPreview || { id: dto.productId, price: 0 },
          },
        ];
      });

      isMutatingRef.current = true;
      try {
        await addToCartApi(dto);
        await refreshCart(true);
      } catch (err: any) {
        // Roll back optimistic update on failure
        setCartItems(previousItems);
        setCartError(err?.response?.data?.message || 'Failed to add item to cart.');
        throw err;
      } finally {
        isMutatingRef.current = false;
      }
    },
    [cartItems, refreshCart],
  );

  // Remove Single Item
  const handleRemoveItem = useCallback(async (itemId: string | number) => {
    setCartError(null);
    setUpdatingItemId(itemId);
    isMutatingRef.current = true;
    try {
      await removeCartItemApi(itemId);
      setCartItems((prev) => prev.filter((item) => String(item.id) !== String(itemId)));
    } catch (err: any) {
      console.error('Failed to remove item:', err);
      setCartError(err?.response?.data?.message || 'Unable to remove item.');
    } finally {
      isMutatingRef.current = false;
      setUpdatingItemId(null);
    }
  }, []);

  // Update Item Quantity
  const handleUpdateQuantity = useCallback(
    async (itemId: string | number, newQuantity: number) => {
      if (newQuantity < 1) {
        await handleRemoveItem(itemId);
        return;
      }

      setCartError(null);
      setUpdatingItemId(itemId);
      isMutatingRef.current = true;
      try {
        await updateCartItemApi(itemId, { quantity: newQuantity });
        setCartItems((prev) =>
          prev.map((item) =>
            String(item.id) === String(itemId) ? { ...item, quantity: newQuantity } : item,
          ),
        );
      } catch (err: any) {
        console.error('Failed to update quantity:', err);
        setCartError(err?.response?.data?.message || 'Unable to update item quantity.');
      } finally {
        isMutatingRef.current = false;
        setUpdatingItemId(null);
      }
    },
    [handleRemoveItem],
  );

  // Update Item Variant (Color / Size)
  const handleUpdateVariant = useCallback(
    async (
      itemId: string | number,
      updates: { quantity: number; color?: string | null; size?: string | null },
    ) => {
      setCartError(null);
      setUpdatingItemId(itemId);
      isMutatingRef.current = true;
      try {
        await updateCartItemApi(itemId, updates);
        setCartItems((prev) =>
          prev.map((item) =>
            String(item.id) === String(itemId)
              ? {
                  ...item,
                  quantity: updates.quantity,
                  selectedColor: updates.color !== undefined ? updates.color : item.selectedColor,
                  selectedSize: updates.size !== undefined ? updates.size : item.selectedSize,
                }
              : item,
          ),
        );
      } catch (err: any) {
        console.error('Failed to update cart item variant:', err);
        setCartError(
          err?.response?.data?.message ||
            'Unable to change variant (out of stock or duplicate item in cart).',
        );
      } finally {
        isMutatingRef.current = false;
        setUpdatingItemId(null);
      }
    },
    [],
  );

  // Clear Entire Cart
  const handleClearCart = useCallback(async () => {
    setLoading(true);
    isMutatingRef.current = true;
    try {
      await clearCartApi();
      setCartItems([]);
      setAppliedPromo(null);
      setDiscountAmount(0);
    } catch (err) {
      console.error('Failed to clear cart:', err);
    } finally {
      isMutatingRef.current = false;
      setLoading(false);
    }
  }, []);

  // Apply Promo Voucher Code
  const handleApplyPromo = useCallback(async () => {
    if (!promoCode.trim()) return;
    setPromoError(null);

    const itemsContext = cartItems.map((item) => ({
      productId: item.productId,
      categoryId: item.product?.categoryId,
      unitPrice: parsePrice(item.product?.price || 0),
      quantity: item.quantity,
    }));

    const result = await validateDiscountApi(promoCode.trim(), subtotal, itemsContext);
    if (result.isValid || result.discountAmount > 0) {
      const code = promoCode.trim().toUpperCase();
      setAppliedPromo(code);
      setDiscountAmount(result.discountAmount);
      sessionStorage.setItem('applied_promo_code', code);
      setPromoError(null);
    } else {
      setPromoError(result.message || 'Invalid or expired promo code.');
    }
  }, [cartItems, promoCode, subtotal]);

  const handleRemovePromo = useCallback(() => {
    setAppliedPromo(null);
    setDiscountAmount(0);
    setPromoCode('');
    sessionStorage.removeItem('applied_promo_code');
    setPromoError(null);
  }, []);

  const clearCartError = useCallback(() => setCartError(null), []);

  const value = useMemo<CartContextValue>(
    () => ({
      cartItems,
      loading,
      updatingItemId,
      subtotal,
      totalCount,
      discountAmount,
      grandTotalUsd,
      grandTotalKhr,
      promoCode,
      setPromoCode,
      appliedPromo,
      promoError,
      cartError,
      clearCartError,
      addToCart,
      handleUpdateQuantity,
      handleUpdateVariant,
      handleRemoveItem,
      handleClearCart,
      handleApplyPromo,
      handleRemovePromo,
      refreshCart,
    }),
    [
      cartItems,
      loading,
      updatingItemId,
      subtotal,
      totalCount,
      discountAmount,
      grandTotalUsd,
      grandTotalKhr,
      promoCode,
      appliedPromo,
      promoError,
      cartError,
      clearCartError,
      addToCart,
      handleUpdateQuantity,
      handleUpdateVariant,
      handleRemoveItem,
      handleClearCart,
      handleApplyPromo,
      handleRemovePromo,
      refreshCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCartContext = (): CartContextValue => {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCartContext must be used within a CartProvider');
  }
  return ctx;
};
