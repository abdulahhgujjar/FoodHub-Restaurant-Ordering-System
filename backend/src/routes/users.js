import { Router } from 'express';
import { adminOnly } from '../middleware/auth.js';
import * as userService from '../services/userService.js';

export function userRoutes() {
  const router = Router();

  router.get('/customers', adminOnly, async (req, res) => {
    res.json(await userService.listCustomers());
  });

  return router;
}
