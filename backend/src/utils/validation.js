// Server-side validation. The pages check forms too, but anyone can call the
// API directly, so the server never trusts what it receives.
// Each function returns a clean object holding only the expected fields.
// Checking that values really are strings/numbers also blocks NoSQL injection
// such as { "email": { "$ne": null } }.
import { ValidationError } from '../errors.js';
import { COUPON_TYPES } from '../models/Coupon.js';
import { ORDER_STATUSES, ORDER_TYPES, PAYMENT_METHODS } from '../models/Order.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Same rule as the storefront forms, e.g. 0300-1234567 or +92 300 1234567
const PHONE_RE = /^[0-9+\-\s]{7,16}$/;
const ICON_RE = /^fa-[a-z0-9-]{1,40}$/;
// Dish photos: one of the site's own images, or a secure web address
const IMAGE_RE = /^(assets\/images\/[A-Za-z0-9_.-]+\.(jpg|jpeg|png|svg|webp)|https:\/\/[^\s"'<>]+)$/;
export const MAX_QTY = 20;

export function text(value, label, { min = 0, max = 100 } = {}) {
  if (value == null && min === 0) return '';
  if (typeof value !== 'string') throw new ValidationError(`${label} must be text`);
  const trimmed = value.trim();
  if (trimmed.length < min) throw new ValidationError(tooShort(label, min));
  if (trimmed.length > max) throw new ValidationError(`${label} must be at most ${max} characters`);
  return trimmed;
}

const tooShort = (label, min) => (min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`);

// Form fields arrive as text ("450"), JSON clients send numbers (450)
function toNumber(value) {
  return typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
}

function number(value, label, options = {}) {
  const { min, max, integer } = { min: 0, max: 1_000_000, integer: false, ...options };
  const n = toNumber(value);
  const ok = Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n));
  if (!ok) throw new ValidationError(`${label} must be ${integer ? 'a whole number ' : ''}between ${min} and ${max.toLocaleString('en')}`);
  return n;
}

function bool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

function email(value) {
  const clean = text(value, 'Email', { min: 1, max: 200 }).toLowerCase();
  if (!EMAIL_RE.test(clean)) throw new ValidationError('Enter a valid email address');
  return clean;
}

function phone(value, { required = true } = {}) {
  const clean = text(value, 'Phone number', { min: required ? 1 : 0, max: 20 });
  if ((required || clean) && !PHONE_RE.test(clean)) throw new ValidationError('Enter a valid phone number');
  return clean;
}

function list(value, label) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 20) throw new ValidationError(`${label} must be a list of up to 20 entries`);
  return value.map((v) => text(v, label, { min: 1, max: 60 }));
}

export function cleanLogin({ email: mail, password } = {}) {
  if (typeof mail !== 'string' || typeof password !== 'string' || !mail.trim() || !password) {
    throw new ValidationError('Please enter both email and password');
  }
  return { email: mail.trim().toLowerCase(), password };
}

export function cleanRegistration(body = {}) {
  const { password } = cleanLogin(body);
  if (password.length < 6) throw new ValidationError('Password must be at least 6 characters');
  // bcrypt only uses the first 72 bytes of a password
  if (Buffer.byteLength(password) > 72) throw new ValidationError('Password is too long');
  return { name: text(body.name, 'Full name', { min: 2 }), email: email(body.email), phone: phone(body.phone), password };
}

export function cleanProfile(body = {}) {
  return { name: text(body.name, 'Full name', { min: 2 }), phone: phone(body.phone) };
}

export function cleanCategory(body = {}) {
  const icon = body.icon === undefined ? 'fa-utensils' : text(body.icon, 'Icon', { min: 1, max: 44 });
  if (!ICON_RE.test(icon)) throw new ValidationError('Choose a valid icon');
  return { name: text(body.name, 'Category name', { min: 2, max: 40 }), icon };
}

function cleanSizes(sizes) {
  if (sizes === undefined) return undefined;
  if (!Array.isArray(sizes) || sizes.length > 6) throw new ValidationError('Sizes must be a list of up to 6 options');
  return sizes.map((s) => ({
    label: text(s?.label, 'Size name', { min: 1, max: 40 }),
    delta: number(s?.delta, 'Size price change', { min: -100_000, max: 100_000 }),
  }));
}

function cleanAddons(addons) {
  if (addons === undefined) return undefined;
  if (!Array.isArray(addons) || addons.length > 10) throw new ValidationError('Add-ons must be a list of up to 10 options');
  return addons.map((a) => ({
    id: text(a?.id, 'Add-on id', { min: 1, max: 40 }),
    name: text(a?.name, 'Add-on name', { min: 1, max: 60 }),
    price: number(a?.price, 'Add-on price', { min: 0, max: 100_000 }),
  }));
}

export function cleanMenuItem(body = {}) {
  const image = text(body.image, 'Image', { max: 300 }) || 'assets/images/food-fallback.svg';
  if (!IMAGE_RE.test(image)) {
    throw new ValidationError('Image must be a file in assets/images/ or an https:// address');
  }
  const allergens = list(body.allergens, 'Allergens');
  const item = {
    name: text(body.name, 'Dish name', { min: 2, max: 80 }),
    category: text(body.category, 'Category', { min: 1, max: 40 }),
    price: number(body.price, 'Price', { min: 1 }),
    image,
    description: text(body.description, 'Description', { min: 5, max: 400 }),
    ingredients: list(body.ingredients, 'Ingredients'),
    allergens: allergens.length ? allergens : ['None'],
    available: bool(body.available, true),
    isVeg: bool(body.isVeg, false),
    isBestSeller: bool(body.isBestSeller, false),
  };
  const sizes = cleanSizes(body.sizes);
  const addons = cleanAddons(body.addons);
  if (sizes) item.sizes = sizes;
  if (addons) item.addons = addons;
  return item;
}

export function cleanCoupon(body = {}) {
  const code = text(body.code, 'Coupon code', { min: 3, max: 20 }).toUpperCase();
  if (!/^[A-Z0-9]+$/.test(code)) throw new ValidationError('Coupon code may only use letters and numbers');
  if (!COUPON_TYPES.includes(body.type)) throw new ValidationError('Choose percentage or flat amount');
  const value = number(body.value, 'Discount value', { min: 1, max: body.type === 'percent' ? 100 : 100_000 });
  return {
    code,
    type: body.type,
    value,
    minOrder: body.minOrder === undefined ? 0 : number(body.minOrder, 'Minimum order', { min: 0 }),
    label: text(body.label, 'Description label', { max: 60 }) || `${code} Discount`,
    active: bool(body.active, true),
  };
}

export function cleanSettings(body = {}) {
  const whatsappNumber = text(body.whatsappNumber, 'WhatsApp number', { min: 1, max: 15 });
  if (!/^[0-9]{7,15}$/.test(whatsappNumber)) throw new ValidationError('WhatsApp number must be digits only');
  const hours = body.openingHours || {};
  return {
    restaurantName: text(body.restaurantName, 'Restaurant name', { min: 2, max: 40 }),
    tagline: text(body.tagline, 'Tagline', { max: 120 }) || undefined,
    phone: phone(body.phone),
    whatsappNumber,
    email: email(body.email),
    address: text(body.address, 'Restaurant address', { min: 5, max: 200 }),
    deliveryFee: number(body.deliveryFee, 'Delivery fee', { min: 0, max: 10_000 }),
    freeDeliveryAbove: number(body.freeDeliveryAbove, 'Free delivery threshold', { min: 0 }),
    openingHours: {
      weekdays: text(hours.weekdays, 'Weekday opening hours', { min: 3, max: 60 }),
      friday: text(hours.friday, 'Friday opening hours', { max: 60 }) || undefined,
      weekend: text(hours.weekend, 'Weekend opening hours', { max: 60 }) || undefined,
    },
  };
}

// The order as the checkout page sends it. Prices are NOT taken from the
// browser: the server works them out from the menu (see pricing.js).
export function cleanOrder(body = {}) {
  if (!ORDER_TYPES.includes(body.orderType)) throw new ValidationError('Choose Delivery, Takeaway or Dine-in');
  if (!PAYMENT_METHODS.includes(body.paymentMethod)) throw new ValidationError('Choose a payment method');
  const order = {
    customerName: text(body.customerName, 'Full name', { min: 2, max: 80 }),
    phone: phone(body.phone),
    email: email(body.email),
    city: text(body.city, 'City', { min: 1, max: 40 }),
    instructions: text(body.instructions, 'Instructions', { max: 300 }),
    orderType: body.orderType,
    paymentMethod: body.paymentMethod,
    couponCode: text(body.couponCode, 'Coupon code', { max: 20 }).toUpperCase(),
    items: cleanOrderItems(body.items),
    address: '',
    tableNumber: '',
  };
  if (order.orderType === 'Delivery') {
    order.address = text(body.address, 'Delivery address', { min: 5, max: 200 });
  } else if (order.orderType === 'Dine-in') {
    order.tableNumber = text(body.tableNumber, 'Table number', { min: 1, max: 10 });
  }
  return order;
}

function cleanOrderItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw new ValidationError('Your cart is empty');
  if (items.length > 30) throw new ValidationError('Too many different items in one order');
  return items.map((item) => {
    const addons = item?.addons ?? [];
    if (!Array.isArray(addons) || addons.length > 10) throw new ValidationError('Invalid add-ons');
    return {
      itemId: text(item?.itemId, 'Dish', { min: 1, max: 40 }),
      qty: number(item?.qty, 'Quantity', { min: 1, max: MAX_QTY, integer: true }),
      size: text(item?.size, 'Size', { max: 40 }),
      addonIds: addons.map((a) => text(typeof a === 'string' ? a : a?.id, 'Add-on', { min: 1, max: 40 })),
      instructions: text(item?.instructions, 'Cooking instructions', { max: 200 }),
    };
  });
}

export function cleanStatus(status) {
  if (!ORDER_STATUSES.includes(status)) throw new ValidationError('Choose a valid order status');
  return status;
}

export function cleanReview(body = {}) {
  return {
    rating: number(body.rating, 'Rating', { min: 1, max: 5, integer: true }),
    text: text(body.text, 'Review', { min: 2, max: 300 }),
  };
}

export function cleanContact(body = {}) {
  return {
    name: text(body.name, 'Name', { min: 2, max: 80 }),
    phone: phone(body.phone),
    email: email(body.email),
    subject: text(body.subject, 'Subject', { min: 3, max: 100 }),
    message: text(body.message, 'Message', { min: 10, max: 1000 }),
  };
}
