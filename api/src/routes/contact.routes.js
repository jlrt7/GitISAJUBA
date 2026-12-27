import express from 'express';
import { enviarContacto } from '../controllers/contact.controllers.js';

const router = express.Router();

router.post('/', enviarContacto);

export default router;
