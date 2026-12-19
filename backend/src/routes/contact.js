import { Router } from 'express';
import { adminOnly } from '../middleware/auth.js';
import { formLimit } from '../middleware/rateLimits.js';
import * as contactService from '../services/contactService.js';

export function contactRoutes() {
  const router = Router();

  router.post('/', formLimit(), async (req, res) => {
    res.status(201).json(await contactService.createMessage(req.body));
  });

  router.get('/', adminOnly, async (req, res) => {
    res.json(await contactService.listMessages());
  });

  router.delete('/:id', adminOnly, async (req, res) => {
    await contactService.deleteMessage(req.params.id);
    res.status(204).end();
  });

  return router;
}
