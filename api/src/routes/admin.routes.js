import express from 'express';
import {
    dashboard,
    listarUsuarios,
    crearUsuario,
    actualizarUsuario,
    cambiarPasswordUsuario,
    desbloquearUsuario
} from '../controllers/admin.controllers.js';
import { requireAdmin } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(requireAdmin);
router.get('/dashboard', dashboard);
router.get('/usuarios', listarUsuarios);
router.post('/usuarios', crearUsuario);
router.put('/usuarios/:id', actualizarUsuario);
router.put('/usuarios/:id/password', cambiarPasswordUsuario);
router.post('/usuarios/:id/desbloquear', desbloquearUsuario);

export default router;
