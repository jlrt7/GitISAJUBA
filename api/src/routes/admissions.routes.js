import express from 'express';
import {
    cargarDocumentosCorregidos,
    consultarSolicitud,
    crearSolicitud,
    descargarDocumento,
    detalleSolicitudRegistro,
    listarSolicitudesRegistro,
    revisarSolicitud,
    validarCargaDocumentos,
    validarEncargadoRegistro
} from '../controllers/admissions.controllers.js';
import { admissionUpload } from '../admissions/document-storage.js';
import { requireRole } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rate-limit.middleware.js';

const router = express.Router();
const limitSubmission = createRateLimiter({
    limit: 5,
    windowMs: 60 * 60 * 1000,
    mensaje: 'Se alcanzó el límite de solicitudes desde esta conexión. Inténtalo más tarde.'
});
const limitLookup = createRateLimiter({
    limit: 30,
    windowMs: 15 * 60 * 1000,
    mensaje: 'Se alcanzó el límite de consultas. Inténtalo más tarde.'
});
const limitCorrection = createRateLimiter({
    limit: 10,
    windowMs: 60 * 60 * 1000,
    mensaje: 'Se alcanzó el límite de cargas. Inténtalo más tarde.'
});

function receiveAdmissionFiles(req, res, next) {
    req.admissionUploadBytes = 0;
    admissionUpload.any()(req, res, (error) => {
        if (error) return validarCargaDocumentos(error, req, res, next);
        return next();
    });
}

router.get('/registro', requireRole('registro_control_academico'), validarEncargadoRegistro, listarSolicitudesRegistro);
router.get('/registro/:id', requireRole('registro_control_academico'), validarEncargadoRegistro, detalleSolicitudRegistro);
router.get(
    '/registro/:id/documentos/:documentoId',
    requireRole('registro_control_academico'),
    validarEncargadoRegistro,
    descargarDocumento
);
router.post(
    '/registro/:id/revision',
    requireRole('registro_control_academico'),
    validarEncargadoRegistro,
    revisarSolicitud
);

router.post('/', limitSubmission, receiveAdmissionFiles, crearSolicitud);
router.post('/:codigo/documentos', limitCorrection, receiveAdmissionFiles, cargarDocumentosCorregidos);
router.get('/:codigo', limitLookup, consultarSolicitud);

export default router;
