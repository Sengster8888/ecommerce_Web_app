import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { fetchCart } from '../../cart/api/cart.api';
import { useCart } from '../../cart/hooks/useCart';
import {
  fetchUserAddresses,
  createAddressApi,
  validateDiscountApi,
  estimateShippingApi,
  submitCheckoutApi,
} from '../api/checkout.api';
import type { ShippingEstimate } from '../api/checkout.api';
import type { Address, CreateAddressDto, CheckoutPaymentMethod } from '../types/checkout.types';
import { parsePrice } from '../../../utils/price.utils';

export const exchangeRate = 4100; // 1 USD = 4,100 KHR

export const useCheckout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshCart } = useCart();

  const [cartItems, setCartItems] = useState<any[]>([]);
  const [cartLoading, setCartLoading] = useState(true);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | number | null>(null);
  
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>('khqr');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [validPromoCode, setValidPromoCode] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [shippingEstimate, setShippingEstimate] = useState<ShippingEstimate | null>(null);

  // New Address Form State
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [newAddrForm, setNewAddrForm] = useState<CreateAddressDto>({
    label: 'Home',
    recipientName: '',
    phone: '',
    province: 'Phnom Penh',
    city: '',
    commune: '',
    streetLine: '',
    isDefault: false,
  });

  const loadCheckoutData = useCallback(async () => {
    setCartLoading(true);
    try {
      const [cartData, addressList] = await Promise.all([
        fetchCart(),
        fetchUserAddresses(),
      ]);

      let items: any[] = [];
      if (cartData && cartData.items) {
        items = cartData.items;
        setCartItems(items);
      } else {
        setCartItems([]);
      }

      if (addressList && addressList.length > 0) {
        setAddresses(addressList);
        const defaultAddr = addressList.find((a) => a.isDefault) || addressList[0];
        setSelectedAddressId(defaultAddr.id);
      } else {
        setAddresses([]);
      }

      // Automatically evaluate discounts with backend API
      if (items.length > 0) {
        const cartSubtotal = items.reduce((acc, item) => {
          const price = parsePrice(item.product?.price || 0);
          return acc + price * item.quantity;
        }, 0);

        const itemsContext = items.map((item) => ({
          productId: item.productId,
          categoryId: item.product?.categoryId,
          unitPrice: parsePrice(item.product?.price || 0),
          quantity: item.quantity,
        }));

        const passedPromo =
          (location.state as any)?.promoCode ||
          sessionStorage.getItem('applied_promo_code');

        if (passedPromo && String(passedPromo).trim()) {
          const code = String(passedPromo).trim();
          setPromoCode(code);
          const result = await validateDiscountApi(code, cartSubtotal, itemsContext);
          if (result && (result.isValid || result.discountAmount > 0)) {
            setAppliedPromo(code.toUpperCase());
            setValidPromoCode(code.toUpperCase());
            setDiscountAmount(result.discountAmount);
          } else {
            const autoRes = await validateDiscountApi('', cartSubtotal, itemsContext);
            if (autoRes && autoRes.discountAmount > 0) {
              setAppliedPromo(autoRes.code || autoRes.name || 'STORE_VOUCHER');
              setValidPromoCode(autoRes.code || null);
              setDiscountAmount(autoRes.discountAmount);
            }
          }
        } else {
          const autoRes = await validateDiscountApi('', cartSubtotal, itemsContext);
          if (autoRes && autoRes.discountAmount > 0) {
            setAppliedPromo(autoRes.code || autoRes.name || 'STORE_VOUCHER');
            setValidPromoCode(autoRes.code || null);
            setDiscountAmount(autoRes.discountAmount);
          }
        }
      }
    } catch (err) {
      console.error('Error loading checkout data:', err);
    } finally {
      setCartLoading(false);
    }
  }, [location.state]);

  useEffect(() => {
    loadCheckoutData();
  }, [loadCheckoutData]);

  // Subtotal Calculation
  const subtotal = cartItems.reduce((acc, item) => {
    const price = parsePrice(item.product?.price || 0);
    return acc + price * item.quantity;
  }, 0);

  const totalCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  // Province-based shipping fee synced with backend
  const selectedAddress = addresses.find((a) => String(a.id) === String(selectedAddressId));

  useEffect(() => {
    if (subtotal <= 0) {
      setShippingEstimate(null);
      return;
    }

    let cancelled = false;
    const fetchEstimate = async () => {
      const estimate = await estimateShippingApi({
        addressId: selectedAddressId ?? undefined,
        province: selectedAddress?.province,
        subtotal,
      });
      if (!cancelled && estimate) {
        setShippingEstimate(estimate);
      }
    };

    fetchEstimate();
    return () => {
      cancelled = true;
    };
  }, [selectedAddressId, selectedAddress?.province, subtotal]);

  // Fallback mirrors backend defaults ($2 Phnom Penh, $3.50 provinces, free >= $50)
  const fallbackShippingFee = (() => {
    if (subtotal <= 0 || subtotal >= 50) return 0;
    const prov = (selectedAddress?.province || 'Phnom Penh').toLowerCase();
    return prov.includes('phnom penh') || prov.includes('ភ្នំពេញ') ? 2 : 3.5;
  })();

  const shippingFee = shippingEstimate ? shippingEstimate.shippingFee : fallbackShippingFee;
  const isFreeShipping = shippingEstimate ? shippingEstimate.isFreeShipping : shippingFee === 0;
  const freeShippingThreshold = shippingEstimate ? shippingEstimate.freeShippingThreshold : 50;
  const remainingForFreeShipping = shippingEstimate
    ? shippingEstimate.remainingForFreeShipping
    : Math.max(0, Number((50 - subtotal).toFixed(2)));

  // Final Total
  const finalTotalUsd = Math.max(0, subtotal - discountAmount + shippingFee);
  const finalTotalKhr = Math.round(finalTotalUsd * exchangeRate);

  // Promo Code Validation
  const handleApplyPromo = async () => {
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
      setAppliedPromo(promoCode.trim().toUpperCase());
      setValidPromoCode(promoCode.trim().toUpperCase());
      setDiscountAmount(result.discountAmount);
      setPromoError(null);
    } else {
      setPromoError(result.message || 'Invalid or expired promo code.');
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setValidPromoCode(null);
    setDiscountAmount(0);
    setPromoCode('');
    setPromoError(null);
  };

  // Add Address Handler
  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddrForm.recipientName || !newAddrForm.phone || !newAddrForm.streetLine || !newAddrForm.city) {
      alert('Please fill in all required address fields.');
      return;
    }

    setIsSavingAddress(true);
    try {
      const created = await createAddressApi(newAddrForm);
      if (created) {
        setAddresses((prev) => [...prev, created]);
        setSelectedAddressId(created.id);
        setShowNewAddressForm(false);
        setNewAddrForm({
          label: 'Home',
          recipientName: '',
          phone: '',
          province: 'Phnom Penh',
          city: '',
          commune: '',
          streetLine: '',
          isDefault: false,
        });
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save address. Please try again.');
    } finally {
      setIsSavingAddress(false);
    }
  };

  // Submit Order Checkout
  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      setSubmitError('Please select or add a delivery address to proceed.');
      return;
    }

    if (cartItems.length === 0) {
      setSubmitError('Your cart is empty.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const order = await submitCheckoutApi({
        addressId: selectedAddressId,
        paymentMethod,
        promoCode: validPromoCode || undefined,
      });

      // Refresh global cart state immediately (COD clears cart on checkout)
      void refreshCart(true);

      // Redirect to Order Detail / Confirmation page
      if (order && order.id) {
        navigate(`/orders/${order.id}`);
      } else {
        navigate('/orders');
      }
    } catch (err: any) {
      setSubmitError(err.response?.data?.message || 'Failed to place order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    cartItems,
    cartLoading,
    addresses,
    selectedAddressId,
    setSelectedAddressId,
    paymentMethod,
    setPaymentMethod,
    promoCode,
    setPromoCode,
    appliedPromo,
    discountAmount,
    promoError,
    subtotal,
    totalCount,
    shippingFee,
    isFreeShipping,
    freeShippingThreshold,
    remainingForFreeShipping,
    finalTotalUsd,
    finalTotalKhr,
    handleApplyPromo,
    handleRemovePromo,
    showNewAddressForm,
    setShowNewAddressForm,
    newAddrForm,
    setNewAddrForm,
    handleCreateAddress,
    isSavingAddress,
    handlePlaceOrder,
    isSubmitting,
    submitError,
  };
};
