import express from 'express';
import {
    dashboard,
    dashboardNotificaciones
} from '../controllers/dashboard.controllers.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = express.Router();
router.get('/', requireAuth, dashboard);
router.get('/notificaciones', requireAuth, dashboardNotificaciones);

export default router;
