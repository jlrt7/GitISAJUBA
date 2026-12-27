import bcrypt from 'bcrypt';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { getDBConnection } from '../database/connection.js';
import { crearHuellaCredencial, ROLES, validarSesionActual } from '../middleware/auth.middleware.js';
import { validatePassword } from '../password-policy.js';

const MAX_LOGIN_FAILURES = 10;
const TEMPORARY_LOCK_FAILURES = 5;
const TEMPORARY_LOCK_MINUTES = 5;

function respuestaBloqueo(res, user) {
    if (user.bloqueado_permanente) {
        return res.status(403).json({
            ok: false,
            bloqueado: true,
            permanente: true,
            mensaje: 'La cuenta está bloqueada permanentemente. Contacta a un administrador para desbloquearla.'
        });
    }

    if (user.bloqueado_hasta && new Date(user.bloqueado_hasta) > new Date()) {
        const minutos = Math.ceil((new Date(user.bloqueado_hasta).getTime() - Date.now()) / 60000);
        return res.status(423).json({
            ok: false,
            bloqueado: true,
            permanente: false,
            mensaje: `La cuenta está bloqueada temporalmente. Inténtalo de nuevo en ${minutos} minuto${minutos === 1 ? '' : 's'}.`
        });
    }

    return null;
}

async function registrarIntentoFallido(pool, userId) {
    return pool.request()
        .input('id', userId)
        .query(`
            UPDATE dbo.usuarios
            SET intentos_fallidos = intentos_fallidos + 1,
                bloqueado_permanente = CASE
                    WHEN intentos_fallidos + 1 >= ${MAX_LOGIN_FAILURES} THEN 1
                    ELSE bloqueado_permanente
                END,
                bloqueado_hasta = CASE
                    WHEN intentos_fallidos + 1 = ${TEMPORARY_LOCK_FAILURES}
                        THEN DATEADD(MINUTE, ${TEMPORARY_LOCK_MINUTES}, SYSDATETIME())
                    WHEN intentos_fallidos + 1 >= ${MAX_LOGIN_FAILURES} THEN NULL
                    ELSE bloqueado_hasta
                END
            OUTPUT INSERTED.intentos_fallidos, INSERTED.bloqueado_hasta, INSERTED.bloqueado_permanente
            WHERE id = @id
              AND estado = 1
              AND bloqueado_permanente = 0
              AND (bloqueado_hasta IS NULL OR bloqueado_hasta <= SYSDATETIME())
        `);
}

async function obtenerEstadoBloqueo(pool, userId) {
    const result = await pool.request()
        .input('id', userId)
        .query(`
            SELECT bloqueado_hasta, bloqueado_permanente
            FROM dbo.usuarios
            WHERE id = @id
        `);
    return result.recordset[0];
}

function crearTransporter() {
    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
        return null;
    }

    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASSWORD
        }
    });
}

export async function login(req, res) {
    try {
        const { usuario, password, remember } = req.body;
        if (typeof usuario !== 'string' || !usuario.trim() ||
            typeof password !== 'string' || !password) {
            return res.status(400).json({ ok: false, mensaje: 'Debe introducir usuario y contraseña' });
        }

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('usuario', usuario.trim())
            .query(`
                SELECT u.id, u.usuario, u.nombre, u.correo, u.password_hash,
                       u.rol, u.puesto, u.estado, u.Fk_Centro AS centro_id,
                       c.Nombre AS centro_nombre, u.intentos_fallidos,
                       u.bloqueado_hasta, u.bloqueado_permanente
                FROM dbo.usuarios u
                LEFT JOIN dbo.Centros_Educativos c ON c.Id = u.Fk_Centro
                WHERE u.usuario = @usuario
            `);

        if (!result.recordset.length) {
            return res.status(401).json({ ok: false, mensaje: 'Usuario o contraseña incorrectos' });
        }

        const user = result.recordset[0];
        const bloqueo = respuestaBloqueo(res, user);
        if (bloqueo) return bloqueo;

        if (!ROLES.includes(user.rol)) {
            return res.status(403).json({ ok: false, mensaje: 'El usuario tiene un rol no válido' });
        }
        if (!user.estado) {
            return res.status(403).json({ ok: false, mensaje: 'El usuario está desactivado' });
        }

        const passwordCorrecta = await bcrypt.compare(password, user.password_hash);
        if (!passwordCorrecta) {
            const fallo = await registrarIntentoFallido(pool, user.id);
            if (!fallo.recordset.length) {
                const estado = await obtenerEstadoBloqueo(pool, user.id);
                const estadoRespuesta = estado && respuestaBloqueo(res, estado);
                if (estadoRespuesta) return estadoRespuesta;
            } else {
                const bloqueoAplicado = respuestaBloqueo(res, fallo.recordset[0]);
                if (bloqueoAplicado) return bloqueoAplicado;
            }
            return res.status(401).json({ ok: false, mensaje: 'Usuario o contraseña incorrectos' });
        }

        const desbloqueo = await pool.request()
            .input('id', user.id)
            .query(`
                UPDATE dbo.usuarios
                SET intentos_fallidos = 0,
                    bloqueado_hasta = NULL,
                    bloqueado_permanente = 0
                WHERE id = @id
                  AND estado = 1
                  AND bloqueado_permanente = 0
                  AND (bloqueado_hasta IS NULL OR bloqueado_hasta <= SYSDATETIME())
            `);
        if (!desbloqueo.rowsAffected[0]) {
            const estado = await obtenerEstadoBloqueo(pool, user.id);
            const estadoRespuesta = estado && respuestaBloqueo(res, estado);
            if (estadoRespuesta) return estadoRespuesta;
            return res.status(403).json({ ok: false, mensaje: 'El usuario está desactivado' });
        }

        await new Promise((resolve, reject) => {
            req.session.regenerate((error) => error ? reject(error) : resolve());
        });
        req.session.usuario = {
            id: user.id,
            usuario: user.usuario,
            nombre: user.nombre,
            correo: user.correo,
            rol: user.rol,
            puesto: user.puesto,
            centro_id: user.centro_id,
            centro_nombre: user.centro_nombre
        };
        req.session.rolAutenticado = user.rol;
        req.session.huellaCredencial = crearHuellaCredencial(user.password_hash);

        req.session.cookie.maxAge = remember ? 1000 * 60 * 60 * 24 * 30 : 1000 * 60 * 60 * 24;

        return res.json({ ok: true, mensaje: 'Inicio de sesión correcto', usuario: req.session.usuario });
    } catch (error) {
        console.error('Error en login:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
    }
}

export async function getSession(req, res) {
    if (!req.session.usuario) return res.json({ ok: true, autenticado: false });
    try {
        if (!await validarSesionActual(req, res)) {
            return res.json({ ok: true, autenticado: false });
        }
        return res.json({ ok: true, autenticado: true, usuario: req.session.usuario });
    } catch (error) {
        console.error('Error validando la sesión:', error);
        return res.status(503).json({
            ok: false,
            mensaje: 'No se pudo validar la sesión. Inténtalo más tarde.'
        });
    }
}

export function logout(req, res) {
    req.session.destroy((error) => {
        if (error) return res.status(500).json({ ok: false, mensaje: 'No se pudo cerrar la sesión' });
        res.clearCookie('connect.sid');
        return res.json({ ok: true, mensaje: 'Sesión cerrada correctamente' });
    });
}

export async function solicitarRecuperacion(req, res) {
    try {
        const { correo } = req.body;
        if (!correo) return res.status(400).json({ ok: false, mensaje: 'Indique su correo electrónico' });

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('correo', correo.trim().toLowerCase())
            .query(`SELECT id, nombre, correo, estado FROM usuarios WHERE correo = @correo`);

        // Respuesta genérica para no revelar si el correo está registrado.
        const respuesta = {
            ok: true,
            mensaje: 'Si el correo está registrado, recibirás instrucciones para restablecer tu contraseña.'
        };

        if (!result.recordset.length || !result.recordset[0].estado) return res.json(respuesta);

        const user = result.recordset[0];
        const token = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

        await pool.request()
            .input('usuario_id', user.id)
            .input('token_hash', tokenHash)
            .input('expires_at', expiresAt)
            .query(`
                DELETE FROM recuperacion_password WHERE usuario_id = @usuario_id;
                INSERT INTO recuperacion_password (usuario_id, token_hash, expires_at)
                VALUES (@usuario_id, @token_hash, @expires_at)
            `);

        const baseUrl = process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;
        if (process.env.NODE_ENV === 'production' && new URL(baseUrl).protocol !== 'https:') {
            throw new Error('APP_URL debe usar HTTPS en producción');
        }
        const resetUrl = `${baseUrl}/restablecer-password?token=${encodeURIComponent(token)}`;
        const transporter = crearTransporter();

        if (transporter) {
            await transporter.sendMail({
                from: process.env.SMTP_FROM || process.env.SMTP_USER,
                to: user.correo,
                subject: 'Restablecimiento de contraseña - ISJB',
                html: `
                    <div style="font-family:Arial,sans-serif;line-height:1.6">
                        <h2>Instituto San Juan Bautista</h2>
                        <p>Hola ${escapeHtml(user.nombre)},</p>
                        <p>Recibimos una solicitud para restablecer tu contraseña.</p>
                        <p><a href="${resetUrl}" style="background:#002D62;color:white;padding:12px 18px;text-decoration:none;border-radius:5px">Restablecer contraseña</a></p>
                        <p>El enlace expira en 30 minutos.</p>
                        <p>Si no solicitaste este cambio, puedes ignorar este correo.</p>
                    </div>
                `
            });
        } else if (process.env.NODE_ENV === 'production') {
            throw new Error('SMTP debe estar configurado en producción para restablecer contraseñas');
        } else {
            console.warn('SMTP no configurado. En desarrollo, enlace de recuperación:', resetUrl);
        }

        return res.json(respuesta);
    } catch (error) {
        console.error('Error recuperación:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo procesar la solicitud de recuperación' });
    }
}

export async function restablecerPassword(req, res) {
    try {
        const { token, password } = req.body;
        if (!token || !password) {
            return res.status(400).json({ ok: false, mensaje: 'El token y la contraseña son obligatorios' });
        }
        const errorPolitica = validatePassword(password);
        if (errorPolitica) {
            return res.status(400).json({ ok: false, mensaje: errorPolitica });
        }

        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const pool = await getDBConnection();
        const result = await pool.request()
            .input('token_hash', tokenHash)
            .query(`
                SELECT id, usuario_id
                FROM recuperacion_password
                WHERE token_hash = @token_hash
                  AND used_at IS NULL
                  AND expires_at > SYSDATETIME()
            `);

        if (!result.recordset.length) {
            return res.status(400).json({ ok: false, mensaje: 'El enlace no es válido o ha expirado' });
        }

        const reset = result.recordset[0];
        const passwordHash = await bcrypt.hash(password, 12);

        const transaction = pool.transaction();
        await transaction.begin();
        try {
            await transaction.request()
                .input('id', reset.usuario_id)
                .input('password_hash', passwordHash)
                .query(`
                    UPDATE usuarios
                    SET password_hash = @password_hash,
                        intentos_fallidos = 0,
                        bloqueado_hasta = NULL,
                        bloqueado_permanente = 0
                    WHERE id = @id
                `);

            await transaction.request()
                .input('reset_id', reset.id)
                .query(`UPDATE recuperacion_password SET used_at = SYSDATETIME() WHERE id = @reset_id`);

            await transaction.commit();
        } catch (error) {
            await transaction.rollback();
            throw error;
        }

        return res.json({ ok: true, mensaje: 'Contraseña restablecida correctamente' });
    } catch (error) {
        console.error('Error restableciendo contraseña:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo restablecer la contraseña' });
    }
}

function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;').replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}
