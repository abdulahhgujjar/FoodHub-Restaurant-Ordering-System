import { Router } from 'express';
import { adminOnly } from '../middleware/auth.js';
import * as couponService from '../services/couponService.js';

export function couponRoutes() {
  const router = Router();

  // Active codes, for the cart, checkout and offers pages
  router.get('/', async (req, res) => {
    res.json(await couponService.listActiveCoupons());
  });

  router.get('/all', adminOnly, async (req, res) => {
    res.json(await couponService.listAllCoupons());
  });

  router.post('/', adminOnly, async (req, res) => {
    res.status(201).json(await couponService.createCoupon(req.body));
  });

  router.put('/:code', adminOnly, async (req, res) => {
    res.json(await couponService.updateCoupon(req.params.code, req.body));
  });

  router.patch('/:code/active', adminOnly, async (req, res) => {
    res.json(await couponService.setActive(req.params.code, req.body?.active));
  });

  router.delete('/:code', adminOnly, async (req, res) => {
    await couponService.deleteCoupon(req.params.code);
    res.status(204).end();
  });

  return router;
}
