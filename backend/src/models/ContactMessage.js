import mongoose from 'mongoose';
import { schemaOptions } from './jsonOptions.js';

const contactMessageSchema = new mongoose.Schema(
  {
    name: String,
    phone: String,
    email: String,
    subject: String,
    message: String,
  },
  schemaOptions
);

export const ContactMessage = mongoose.model('ContactMessage', contactMessageSchema);
