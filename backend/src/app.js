// Builds the Express app. Kept apart from server.js so that the tests can use
// the app without opening a port.
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { authRoutes } from './routes/auth.js';
import { categoryRoutes } from './routes/categories.js';
import { menuRoutes } from './routes/menu.js';
import { couponRoutes } from './routes/coupons.js';
import { settingsRoutes } from './routes/settings.js';
import { orderRoutes } from './routes/orders.js';
import { contactRoutes } from './routes/contact.js';
import { userRoutes } from './routes/users.js';
import { notFound, errorHandler } from './middleware/errors.js';

export function createApp() {
  const app = express();
  // The frontend web server sits in front of the API and passes on the visitor's IP
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ status: connected ? 'ok' : 'database unavailable' });
  });

  app.use('/api/auth', authRoutes());
  app.use('/api/categories', categoryRoutes());
  app.use('/api/menu', menuRoutes());
  app.use('/api/coupons', couponRoutes());
  app.use('/api/settings', settingsRoutes());
  app.use('/api/orders', orderRoutes());
  app.use('/api/contact', contactRoutes());
  app.use('/api/users', userRoutes());

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
