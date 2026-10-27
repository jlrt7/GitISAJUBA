import express from 'express';
import { dashboard } from '../controllers/dashboard.controllers.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = express.Router();
router.get('/', requireAuth, dashboard);

export default router;
