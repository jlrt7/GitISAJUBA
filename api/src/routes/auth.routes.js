import express from 'express';
import {
    login,
    getSession,
    logout,
    solicitarRecuperacion,
    restablecerPassword
} from '../controllers/auth.controllers.js';

const router = express.Router();

router.post('/login', login);
router.get('/session', getSession);
router.post('/logout', logout);
router.post('/forgot-password', solicitarRecuperacion);
router.post('/reset-password', restablecerPassword);

export default router;
