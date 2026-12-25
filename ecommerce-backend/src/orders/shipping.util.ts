export interface ShippingCalculationResult {
  shippingFee: number;
  isFreeShipping: boolean;
  freeShippingThreshold: number;
  zone: 'PHNOM_PENH' | 'PROVINCE';
  remainingForFreeShipping: number;
}

export function getShippingConfig() {
  const phnomPenhRate = Number(process.env.SHIPPING_FEE_PHNOM_PENH ?? 2.0);
  const provinceRate = Number(process.env.SHIPPING_FEE_PROVINCE ?? 3.5);
  const freeShippingThreshold = Number(process.env.FREE_SHIPPING_THRESHOLD ?? 50.0);

  return {
    phnomPenhRate: Number.isFinite(phnomPenhRate) ? phnomPenhRate : 2.0,
    provinceRate: Number.isFinite(provinceRate) ? provinceRate : 3.5,
    freeShippingThreshold: Number.isFinite(freeShippingThreshold)
      ? freeShippingThreshold
      : 50.0,
  };
}

export function calculateShippingFee(
  province: string | null | undefined,
  subtotal: number,
): ShippingCalculationResult {
  const { phnomPenhRate, provinceRate, freeShippingThreshold } = getShippingConfig();
  const normalized = (province || '').trim().toLowerCase();
  const isPhnomPenh =
    normalized.includes('phnom penh') ||
    normalized.includes('phnompenh') ||
    normalized.includes('ភ្នំពេញ');

  const zone: 'PHNOM_PENH' | 'PROVINCE' = isPhnomPenh ? 'PHNOM_PENH' : 'PROVINCE';

  if (subtotal <= 0) {
    return {
      shippingFee: 0,
      isFreeShipping: false,
      freeShippingThreshold,
      zone,
      remainingForFreeShipping: freeShippingThreshold,
    };
  }

  if (freeShippingThreshold > 0 && subtotal >= freeShippingThreshold) {
    return {
      shippingFee: 0,
      isFreeShipping: true,
      freeShippingThreshold,
      zone,
      remainingForFreeShipping: 0,
    };
  }

  const shippingFee = isPhnomPenh ? phnomPenhRate : provinceRate;
  const remainingForFreeShipping =
    freeShippingThreshold > 0
      ? Math.max(0, Number((freeShippingThreshold - subtotal).toFixed(2)))
      : 0;

  return {
    shippingFee: Number(shippingFee.toFixed(2)),
    isFreeShipping: shippingFee === 0,
    freeShippingThreshold,
    zone,
    remainingForFreeShipping,
  };
}
