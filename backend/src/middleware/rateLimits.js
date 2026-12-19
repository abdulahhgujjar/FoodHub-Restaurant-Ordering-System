import { rateLimit } from 'express-rate-limit';

const message = { message: 'Too many attempts. Please try again later.' };

// Slows down password guessing: 20 failed attempts per 15 minutes per visitor
export const loginLimit = () => rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true, message });

// Public forms (orders, reviews, contact messages) cannot be used to flood the database
export const formLimit = () => rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, message });
