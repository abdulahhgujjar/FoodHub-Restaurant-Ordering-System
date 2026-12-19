import { Router } from 'express';
import { adminOnly } from '../middleware/auth.js';
import * as settingsService from '../services/settingsService.js';

export function settingsRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json(await settingsService.getSettings());
  });

  router.put('/', adminOnly, async (req, res) => {
    res.json(await settingsService.updateSettings(req.body));
  });

  return router;
}
