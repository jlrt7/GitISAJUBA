import express from 'express';
import {
    dashboard,
    listarRegionales,
    crearRegional,
    actualizarRegional,
    crearDistrito,
    actualizarDistrito,
    listarDistritos,
    listarCentros,
    crearCentro,
    actualizarCentro,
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
router.get('/regionales', listarRegionales);
router.post('/regionales', crearRegional);
router.put('/regionales/:id', actualizarRegional);
router.post('/distritos', crearDistrito);
router.get('/distritos', listarDistritos);
router.put('/distritos/:id', actualizarDistrito);
router.get('/centros', listarCentros);
router.post('/centros', crearCentro);
router.put('/centros/:id', actualizarCentro);
router.get('/usuarios', listarUsuarios);
router.post('/usuarios', crearUsuario);
router.put('/usuarios/:id', actualizarUsuario);
router.put('/usuarios/:id/password', cambiarPasswordUsuario);
router.post('/usuarios/:id/desbloquear', desbloquearUsuario);

export default router;
