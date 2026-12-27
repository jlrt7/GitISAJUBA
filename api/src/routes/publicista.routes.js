import express from 'express';
import {
    listarNoticiasGestion,
    crearNoticia,
    actualizarNoticia,
    eliminarNoticia
} from '../controllers/noticias.controllers.js';
import { requireRole } from '../middleware/auth.middleware.js';
import { uploadNewsImage } from '../noticias/image-storage.js';

const router = express.Router();

router.use(requireRole('publicista'));
router.get('/noticias', listarNoticiasGestion);
router.post('/noticias', uploadNewsImage, crearNoticia);
router.put('/noticias/:id', uploadNewsImage, actualizarNoticia);
router.delete('/noticias/:id', eliminarNoticia);

export default router;
