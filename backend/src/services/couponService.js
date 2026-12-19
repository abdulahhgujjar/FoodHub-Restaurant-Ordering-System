import { Coupon } from '../models/Coupon.js';
import { ConflictError, NotFoundError, ValidationError } from '../errors.js';
import { storeUpdated } from '../events.js';
import { cleanCoupon } from '../utils/validation.js';

// Customers only see codes that can be used today
export function listActiveCoupons() {
  return Coupon.find({ active: true }).sort({ createdAt: 1 });
}

export function listAllCoupons() {
  return Coupon.find().sort({ createdAt: 1 });
}

export async function createCoupon(body) {
  const data = cleanCoupon(body);
  if (await Coupon.exists({ code: data.code })) throw new ConflictError('Coupon code already exists');
  const coupon = await Coupon.create(data);
  storeUpdated('coupons');
  return coupon;
}

export async function updateCoupon(code, body) {
  const coupon = await findCoupon(code);
  const data = cleanCoupon({ ...coupon.toJSON(), ...body, code: coupon.code });
  Object.assign(coupon, data);
  await coupon.save();
  storeUpdated('coupons');
  return coupon;
}

export async function setActive(code, active) {
  if (typeof active !== 'boolean') throw new ValidationError('active must be true or false');
  const coupon = await findCoupon(code);
  coupon.active = active;
  await coupon.save();
  storeUpdated('coupons');
  return coupon;
}

export async function deleteCoupon(code) {
  const coupon = await findCoupon(code);
  await coupon.deleteOne();
  storeUpdated('coupons');
}

async function findCoupon(code) {
  const coupon = typeof code === 'string' ? await Coupon.findOne({ code: code.toUpperCase() }) : null;
  if (!coupon) throw new NotFoundError('Coupon not found');
  return coupon;
}
