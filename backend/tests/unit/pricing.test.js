import { describe, expect, it } from 'vitest';
import { couponDiscount, deliveryFeeFor, orderTotals, priceLine } from '../../src/utils/pricing.js';

const pizza = {
  id: 'p1',
  name: 'Fajita Pizza',
  price: 1490,
  available: true,
  sizes: [
    { label: 'Regular (9")', delta: 0 },
    { label: 'Medium (12")', delta: 450 },
  ],
  addons: [
    { id: 'extra-cheese', name: 'Extra Cheese', price: 150 },
    { id: 'garlic-dip', name: 'Garlic Dip', price: 90 },
  ],
};
const settings = { deliveryFee: 150, freeDeliveryAbove: 2500 };
const line = (over = {}) => ({ itemId: 'p1', qty: 1, size: '', addonIds: [], instructions: '', ...over });

describe('priceLine', () => {
  it('uses the first size when none is chosen', () => {
    expect(priceLine(line(), pizza)).toMatchObject({ price: 1490, size: 'Regular (9")', name: 'Fajita Pizza' });
  });

  it('adds the size and add-on prices from the menu, not from the browser', () => {
    const priced = priceLine(line({ size: 'Medium (12")', addonIds: ['extra-cheese', 'garlic-dip'], qty: 2 }), pizza);
    expect(priced.price).toBe(1490 + 450 + 150 + 90);
    expect(priced.qty).toBe(2);
    expect(priced.addons.map((a) => a.name)).toEqual(['Extra Cheese', 'Garlic Dip']);
  });

  it('counts a repeated add-on once', () => {
    expect(priceLine(line({ addonIds: ['garlic-dip', 'garlic-dip'] }), pizza).price).toBe(1490 + 90);
  });

  it('works for dishes without sizes', () => {
    expect(priceLine(line(), { ...pizza, sizes: [] })).toMatchObject({ price: 1490, size: '' });
  });

  it('refuses unknown sizes, unknown add-ons, missing and sold-out dishes', () => {
    expect(() => priceLine(line({ size: 'Huge' }), pizza)).toThrow('valid size');
    expect(() => priceLine(line({ addonIds: ['gold-leaf'] }), pizza)).toThrow('add-on');
    expect(() => priceLine(line(), undefined)).toThrow('no longer on the menu');
    expect(() => priceLine(line(), { ...pizza, available: false })).toThrow('sold out');
  });
});

describe('couponDiscount', () => {
  const food10 = { code: 'FOOD10', type: 'percent', value: 10, minOrder: 500, active: true };
  const family = { code: 'FAMILY500', type: 'flat', value: 500, minOrder: 300, active: true };

  it('gives a rounded percentage', () => {
    expect(couponDiscount(food10, 2745)).toBe(275);
  });

  it('never gives more than the subtotal for a flat discount', () => {
    expect(couponDiscount(family, 2600)).toBe(500);
    expect(couponDiscount(family, 400)).toBe(400);
  });

  it('gives nothing below the minimum, for inactive coupons or no coupon', () => {
    expect(couponDiscount(food10, 499)).toBe(0);
    expect(couponDiscount({ ...food10, active: false }, 1000)).toBe(0);
    expect(couponDiscount(null, 1000)).toBe(0);
  });
});

describe('deliveryFeeFor', () => {
  it('charges only home deliveries below the free-delivery threshold', () => {
    expect(deliveryFeeFor('Delivery', 1000, settings)).toBe(150);
    expect(deliveryFeeFor('Delivery', 2500, settings)).toBe(0);
    expect(deliveryFeeFor('Takeaway', 1000, settings)).toBe(0);
    expect(deliveryFeeFor('Dine-in', 1000, settings)).toBe(0);
  });
});

describe('orderTotals', () => {
  it('adds everything up', () => {
    const lines = [
      { price: 980, qty: 2 },
      { price: 390, qty: 1 },
    ];
    const coupon = { type: 'percent', value: 10, minOrder: 500, active: true };
    expect(orderTotals({ lines, orderType: 'Delivery', coupon, settings })).toEqual({
      subtotal: 2350,
      discount: 235,
      deliveryFee: 150,
      total: 2265,
    });
  });
});
