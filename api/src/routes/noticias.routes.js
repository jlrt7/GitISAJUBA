import express from 'express';
import { listarNoticiasPublicas } from '../controllers/noticias.controllers.js';

const router = express.Router();

router.get('/', listarNoticiasPublicas);

export default router;
