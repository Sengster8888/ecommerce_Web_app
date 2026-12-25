import { describe, it, expect } from 'vitest';
import { calculateShippingFee } from './shipping.util.js';

describe('calculateShippingFee', () => {
  it('charges Phnom Penh flat rate below free-shipping threshold', () => {
    const res = calculateShippingFee('Phnom Penh', 25);
    expect(res.zone).toBe('PHNOM_PENH');
    expect(res.shippingFee).toBe(2);
    expect(res.isFreeShipping).toBe(false);
    expect(res.remainingForFreeShipping).toBe(25);
  });

  it('recognizes Khmer Phnom Penh spelling', () => {
    const res = calculateShippingFee('ភ្នំពេញ', 20);
    expect(res.zone).toBe('PHNOM_PENH');
    expect(res.shippingFee).toBe(2);
  });

  it('charges provincial flat rate for other Cambodian provinces', () => {
    const res = calculateShippingFee('Siem Reap', 30);
    expect(res.zone).toBe('PROVINCE');
    expect(res.shippingFee).toBe(3.5);
    expect(res.isFreeShipping).toBe(false);
    expect(res.remainingForFreeShipping).toBe(20);
  });

  it('grants free shipping when subtotal meets threshold', () => {
    const res = calculateShippingFee('Battambang', 50);
    expect(res.shippingFee).toBe(0);
    expect(res.isFreeShipping).toBe(true);
    expect(res.remainingForFreeShipping).toBe(0);
  });

  it('returns $0 shipping for an empty cart', () => {
    const res = calculateShippingFee('Siem Reap', 0);
    expect(res.shippingFee).toBe(0);
  });
});
