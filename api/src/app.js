import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import session from 'express-session';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';


import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicPath = path.resolve(__dirname, '../../');
const sessionSecret = process.env.SESSION_SECRET;
const allowedOrigins = new Set(
    (process.env.CORS_ORIGINS || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
);

if (process.env.NODE_ENV === 'production' && !sessionSecret) {
    throw new Error('SESSION_SECRET es obligatorio en producción');
}

app.use((req, res, next) => {
    const requestOrigin = `${req.protocol}://${req.get('host')}`;
    return cors({
        origin(origin, callback) {
            if (!origin || origin === requestOrigin || allowedOrigins.has(origin)) {
                return callback(null, true);
            }
            return callback(new Error('Origen no permitido por la política CORS'));
        },
        credentials: true
    })(req, res, next);
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.set('trust proxy', 1);
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    }
    next();
});
app.use(session({
    secret: sessionSecret || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24
    }
}));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/dashboard', dashboardRoutes);


// Nunca permitir que el servidor estático exponga archivos internos bajo /api.
app.use('/api', (req, res) => res.status(404).json({ ok: false, mensaje: 'Ruta API no encontrada' }));

app.use(express.static(publicPath));

app.get('/login', (req, res) => {res.sendFile(path.join(publicPath, 'paginas', 'login.html'));});
app.get('/recuperar-password', (req, res) => res.sendFile(path.join(publicPath, 'paginas', 'recuperar-password.html')));
app.get('/restablecer-password', (req, res) => res.sendFile(path.join(publicPath, 'paginas', 'restablecer-password.html')));
app.get('/admin', (req, res) => {
    if (!req.session.usuario) return res.redirect('/login');
    if (req.session.usuario.rol !== 'admin') return res.redirect('/dashboard');
    return res.sendFile(path.join(publicPath, 'paginas', 'administrativo.html'));
});

app.get('/dashboard', (req, res) => {
    if (!req.session.usuario) return res.redirect('/login');
    return res.sendFile(path.join(publicPath, 'paginas', 'dashboard.html'));
});

const dashboardRoles = ['admin', 'director', 'empleado', 'tutores', 'estudiante', 'docente', 'coordinador_docente', 'registro_control_academico'];
for (const role of dashboardRoles) {
    app.get(`/dashboard/${role}`, (req, res) => {
        if (!req.session.usuario) return res.redirect('/login');
        if (req.session.usuario.rol !== role) return res.redirect('/dashboard');
        return res.sendFile(path.join(publicPath, 'paginas', 'dashboard.html'));
    });
}

app.get('/health', (req, res) => res.json({ ok: true, mensaje: 'ISJB funcionando correctamente' }));

export default app;
