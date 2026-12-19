import { Router } from 'express';
import { adminOnly, customerOnly, optionalAuth } from '../middleware/auth.js';
import { formLimit } from '../middleware/rateLimits.js';
import * as orderService from '../services/orderService.js';

// Guests prove an order is theirs with the key they were given when placing
// it, sent as the X-Order-Key header (not in the address, so it is not logged).
function viewer(req) {
  return { user: req.user, key: req.headers['x-order-key'] };
}

export function orderRoutes() {
  const router = Router();

  router.post('/', formLimit(), optionalAuth, async (req, res) => {
    res.status(201).json(await orderService.createOrder(req.body, req.user));
  });

  router.get('/', adminOnly, async (req, res) => {
    res.json(await orderService.listAllOrders());
  });

  router.get('/mine', customerOnly, async (req, res) => {
    res.json(await orderService.listCustomerOrders(req.user._id));
  });

  router.get('/:orderId', optionalAuth, async (req, res) => {
    res.json(await orderService.getOrder(req.params.orderId, viewer(req)));
  });

  router.patch('/:orderId/status', adminOnly, async (req, res) => {
    res.json(await orderService.updateStatus(req.params.orderId, req.body?.status));
  });

  router.patch('/:orderId/cancel', optionalAuth, async (req, res) => {
    res.json(await orderService.cancelOrder(req.params.orderId, viewer(req)));
  });

  return router;
}
