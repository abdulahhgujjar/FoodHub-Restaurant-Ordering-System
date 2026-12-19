import mongoose from 'mongoose';
import { schemaOptions } from './jsonOptions.js';

export const ROLES = ['customer', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: 'customer' },
  },
  schemaOptions
);

export const User = mongoose.model('User', userSchema);
