import { Router } from 'express';
import { adminOnly } from '../middleware/auth.js';
import * as menuService from '../services/menuService.js';

export function categoryRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json(await menuService.listCategories());
  });

  router.post('/', adminOnly, async (req, res) => {
    res.status(201).json(await menuService.createCategory(req.body));
  });

  router.put('/:id', adminOnly, async (req, res) => {
    res.json(await menuService.updateCategory(req.params.id, req.body));
  });

  router.delete('/:id', adminOnly, async (req, res) => {
    await menuService.deleteCategory(req.params.id);
    res.status(204).end();
  });

  return router;
}
