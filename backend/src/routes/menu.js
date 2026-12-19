import { Router } from 'express';
import { adminOnly, optionalAuth } from '../middleware/auth.js';
import { formLimit } from '../middleware/rateLimits.js';
import * as menuService from '../services/menuService.js';

export function menuRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json(await menuService.listMenu());
  });

  // All reviews, grouped by dish id
  router.get('/reviews', async (req, res) => {
    res.json(await menuService.reviewsByDish());
  });

  router.get('/:id', async (req, res) => {
    res.json(await menuService.getDish(req.params.id));
  });

  router.post('/', adminOnly, async (req, res) => {
    res.status(201).json(await menuService.createDish(req.body));
  });

  router.put('/:id', adminOnly, async (req, res) => {
    res.json(await menuService.updateDish(req.params.id, req.body));
  });

  router.patch('/:id/availability', adminOnly, async (req, res) => {
    res.json(await menuService.setAvailability(req.params.id, req.body?.available));
  });

  router.delete('/:id', adminOnly, async (req, res) => {
    await menuService.deleteDish(req.params.id);
    res.status(204).end();
  });

  router.post('/:id/reviews', formLimit(), optionalAuth, async (req, res) => {
    res.status(201).json(await menuService.addReview(req.params.id, req.body, req.user));
  });

  return router;
}
