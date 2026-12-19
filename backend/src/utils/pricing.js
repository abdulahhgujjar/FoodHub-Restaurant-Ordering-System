// Works out an order's prices on the server from the real menu, so a
// customer cannot change what they pay by editing the request.
// The rules are the same ones the cart page shows (js/main.js calculateTotals).
import { ValidationError } from '../errors.js';

// One cart line -> what goes on the order (name, size, add-ons, price of one)
export function priceLine(line, dish) {
  if (!dish) throw new ValidationError('One of the dishes in your cart is no longer on the menu');
  if (dish.available === false) throw new ValidationError(`"${dish.name}" is sold out at the moment`);

  const size = chooseSize(dish, line.size);
  const addons = chooseAddons(dish, line.addonIds);
  const price = Math.max(0, dish.price + (size?.delta || 0) + addons.reduce((sum, a) => sum + a.price, 0));
  return {
    itemId: String(dish.id),
    name: dish.name,
    price,
    qty: line.qty,
    size: size?.label || '',
    addons,
    instructions: line.instructions || '',
  };
}

// No size chosen = the first (standard) size, as the menu's quick "Add" does
function chooseSize(dish, label) {
  if (!dish.sizes?.length) return null;
  const size = label ? dish.sizes.find((s) => s.label === label) : dish.sizes[0];
  if (!size) throw new ValidationError(`Choose a valid size for "${dish.name}"`);
  return size;
}

function chooseAddons(dish, ids) {
  return [...new Set(ids)].map((id) => {
    const addon = dish.addons?.find((a) => a.id === id);
    if (!addon) throw new ValidationError(`That add-on is not offered with "${dish.name}"`);
    return { id: addon.id, name: addon.name, price: addon.price };
  });
}

export function couponDiscount(coupon, subtotal) {
  if (!coupon || !coupon.active || subtotal < (coupon.minOrder || 0)) return 0;
  return coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : Math.min(subtotal, coupon.value);
}

// Delivery is charged only for home delivery, and is free above a threshold
export function deliveryFeeFor(orderType, subtotal, settings) {
  if (orderType !== 'Delivery' || subtotal <= 0) return 0;
  return subtotal >= settings.freeDeliveryAbove ? 0 : settings.deliveryFee;
}

export function orderTotals({ lines, orderType, coupon, settings }) {
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const discount = couponDiscount(coupon, subtotal);
  const deliveryFee = deliveryFeeFor(orderType, subtotal, settings);
  return { subtotal, discount, deliveryFee, total: Math.max(0, subtotal - discount + deliveryFee) };
}
