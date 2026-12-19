import mongoose from 'mongoose';
import { schemaOptions } from './jsonOptions.js';

export const COUPON_TYPES = ['percent', 'flat'];

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: COUPON_TYPES, required: true },
    value: { type: Number, required: true, min: 1 },
    minOrder: { type: Number, default: 0, min: 0 },
    label: { type: String, default: '' },
    active: { type: Boolean, default: true },
  },
  schemaOptions
);

export const Coupon = mongoose.model('Coupon', couponSchema);
