import { describe, expect, it } from 'vitest';
import {
  cleanCategory,
  cleanContact,
  cleanCoupon,
  cleanLogin,
  cleanMenuItem,
  cleanOrder,
  cleanRegistration,
  cleanReview,
  cleanSettings,
  cleanStatus,
} from '../../src/utils/validation.js';

const order = (over = {}) => ({
  customerName: 'Ayesha Khan',
  phone: '0300-1234567',
  email: 'ayesha@example.com',
  city: 'Karachi',
  orderType: 'Delivery',
  address: 'House 1, Street 2',
  paymentMethod: 'Cash on Delivery',
  items: [{ itemId: 'abc', qty: 2 }],
  ...over,
});

describe('login and registration', () => {
  it('blocks NoSQL injection objects in place of text', () => {
    expect(() => cleanLogin({ email: { $ne: null }, password: 'x' })).toThrow('email and password');
  });

  it('lower-cases the email and keeps only known fields', () => {
    const clean = cleanRegistration({ name: ' Sara ', email: 'Sara@Example.COM', phone: '0300 1234567', password: 'secret1', role: 'admin' });
    expect(clean).toEqual({ name: 'Sara', email: 'sara@example.com', phone: '0300 1234567', password: 'secret1' });
  });

  it('refuses short passwords, bad emails and bad phone numbers', () => {
    const ok = { name: 'Sara', email: 'a@b.co', phone: '03001234567', password: 'secret1' };
    expect(() => cleanRegistration({ ...ok, password: '12345' })).toThrow('at least 6');
    expect(() => cleanRegistration({ ...ok, email: 'not-an-email' })).toThrow('valid email');
    expect(() => cleanRegistration({ ...ok, phone: 'call me' })).toThrow('valid phone');
    expect(() => cleanRegistration({ ...ok, password: 'x'.repeat(73) })).toThrow('too long');
  });
});

describe('cleanOrder', () => {
  it('needs an address only for delivery and a table only for dine-in', () => {
    expect(cleanOrder(order()).address).toBe('House 1, Street 2');
    expect(() => cleanOrder(order({ address: '' }))).toThrow('Delivery address');
    expect(cleanOrder(order({ orderType: 'Takeaway', address: undefined })).address).toBe('');
    expect(() => cleanOrder(order({ orderType: 'Dine-in' }))).toThrow('Table number');
    expect(cleanOrder(order({ orderType: 'Dine-in', tableNumber: 'T-07' })).tableNumber).toBe('T-07');
  });

  it('ignores any prices the browser sends', () => {
    const clean = cleanOrder(order({ total: 1, items: [{ itemId: 'abc', qty: 1, price: 1, addons: [{ id: 'cheese', price: 0 }] }] }));
    expect(clean.total).toBeUndefined();
    expect(clean.items[0]).toEqual({ itemId: 'abc', qty: 1, size: '', addonIds: ['cheese'], instructions: '' });
  });

  it('refuses empty carts, bad quantities, unknown order types and payment methods', () => {
    expect(() => cleanOrder(order({ items: [] }))).toThrow('cart is empty');
    expect(() => cleanOrder(order({ items: [{ itemId: 'abc', qty: 0 }] }))).toThrow('Quantity');
    expect(() => cleanOrder(order({ items: [{ itemId: 'abc', qty: 1.5 }] }))).toThrow('whole number');
    expect(() => cleanOrder(order({ items: [{ itemId: 'abc', qty: 21 }] }))).toThrow('Quantity');
    expect(() => cleanOrder(order({ orderType: 'Drone' }))).toThrow('Delivery, Takeaway or Dine-in');
    expect(() => cleanOrder(order({ paymentMethod: 'Bitcoin' }))).toThrow('payment method');
  });

  it('upper-cases coupon codes', () => {
    expect(cleanOrder(order({ couponCode: 'food10' })).couponCode).toBe('FOOD10');
  });
});

describe('admin forms', () => {
  it('accepts site images and https images only', () => {
    const dish = { name: 'Test Dish', category: 'Pizza', price: 500, description: 'Very tasty dish' };
    expect(cleanMenuItem({ ...dish, image: 'assets/images/pizza-crust.jpg' }).image).toBe('assets/images/pizza-crust.jpg');
    expect(cleanMenuItem({ ...dish, image: 'https://example.com/a.jpg' }).image).toBe('https://example.com/a.jpg');
    expect(() => cleanMenuItem({ ...dish, image: 'javascript:alert(1)' })).toThrow('Image');
    expect(() => cleanMenuItem({ ...dish, image: '../../etc/passwd' })).toThrow('Image');
    expect(cleanMenuItem(dish)).toMatchObject({ image: 'assets/images/food-fallback.svg', allergens: ['None'], available: true });
  });

  it('checks dish prices', () => {
    const dish = { name: 'Test Dish', category: 'Pizza', description: 'Very tasty dish' };
    expect(() => cleanMenuItem({ ...dish, price: 0 })).toThrow('Price');
    expect(cleanMenuItem({ ...dish, price: '450' }).price).toBe(450);
  });

  it('checks coupons', () => {
    expect(cleanCoupon({ code: 'save25', type: 'percent', value: 25 })).toMatchObject({ code: 'SAVE25', minOrder: 0, label: 'SAVE25 Discount' });
    expect(() => cleanCoupon({ code: 'SAVE', type: 'percent', value: 150 })).toThrow('Discount value');
    expect(() => cleanCoupon({ code: 'SA VE', type: 'flat', value: 10 })).toThrow('letters and numbers');
    expect(() => cleanCoupon({ code: 'SAVE', type: 'free', value: 10 })).toThrow('percentage or flat');
  });

  it('checks category icons', () => {
    expect(cleanCategory({ name: 'Seafood', icon: 'fa-fish' })).toEqual({ name: 'Seafood', icon: 'fa-fish' });
    expect(() => cleanCategory({ name: 'Seafood', icon: 'fa-fish" onmouseover="x' })).toThrow('icon');
  });

  it('checks settings', () => {
    const s = {
      restaurantName: 'FoodHub',
      phone: '+92 300 1234567',
      whatsappNumber: '923001234567',
      email: 'hello@foodhub.pk',
      address: 'Plot 42-C, Karachi',
      deliveryFee: 150,
      freeDeliveryAbove: 2500,
      openingHours: { weekdays: '11 AM – 11 PM' },
    };
    expect(cleanSettings(s).openingHours.weekdays).toBe('11 AM – 11 PM');
    expect(() => cleanSettings({ ...s, whatsappNumber: '+92 300' })).toThrow('digits');
    expect(() => cleanSettings({ ...s, deliveryFee: -5 })).toThrow('Delivery fee');
  });

  it('checks order statuses', () => {
    expect(cleanStatus('Delivered')).toBe('Delivered');
    expect(() => cleanStatus('Eaten')).toThrow('valid order status');
  });
});

describe('public forms', () => {
  it('checks reviews', () => {
    expect(cleanReview({ rating: 4, text: ' Great ' })).toEqual({ rating: 4, text: 'Great' });
    expect(() => cleanReview({ rating: 6, text: 'Great' })).toThrow('Rating');
  });

  it('checks contact messages', () => {
    const msg = { name: 'Ali', phone: '0300-1234567', email: 'ali@x.pk', subject: 'Catering', message: 'Do you cater weddings?' };
    expect(cleanContact(msg)).toEqual(msg);
    expect(() => cleanContact({ ...msg, message: 'short' })).toThrow('at least 10');
  });
});
