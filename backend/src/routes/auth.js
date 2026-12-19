import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { loginLimit } from '../middleware/rateLimits.js';
import * as authService from '../services/authService.js';

export function authRoutes() {
  const router = Router();
  const limit = loginLimit();

  router.post('/register', limit, async (req, res) => {
    res.status(201).json(await authService.register(req.body));
  });

  router.post('/login', limit, async (req, res) => {
    res.json(await authService.login(req.body));
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json(req.user);
  });

  router.patch('/me', requireAuth, async (req, res) => {
    res.json(await authService.updateProfile(req.user, req.body));
  });

  return router;
}
