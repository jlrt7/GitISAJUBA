import express from 'express';
import {
    guardarEvaluacionPsicologia,
    listarAdmisionesPsicologia,
    validarPuestoPsicologia
} from '../controllers/psychology.controllers.js';
import { requireRole } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(requireRole('psicologia'), validarPuestoPsicologia);
router.get('/admisiones', listarAdmisionesPsicologia);
router.put('/admisiones/:estudianteId/evaluacion', guardarEvaluacionPsicologia);

export default router;
