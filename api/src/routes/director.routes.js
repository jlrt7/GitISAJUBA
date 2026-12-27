import express from 'express';
import {
    autorizarNoticia,
    listarNoticiasPendientes
} from '../controllers/noticias.controllers.js';
import { requireRole } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(requireRole('director'));
router.get('/noticias/pendientes', listarNoticiasPendientes);
router.patch('/noticias/:id/autorizacion', autorizarNoticia);

export default router;
