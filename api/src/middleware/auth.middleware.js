import crypto from 'crypto';
import { getDBConnection } from '../database/connection.js';

export const ROLES = Object.freeze([
    'admin',
    'director',
    'empleado',
    'tutores',
    'estudiante',
    'docente',
    'coordinador_docente',
    'registro_control_academico',
    'psicologia',
    'publicista'
]);

export function crearHuellaCredencial(passwordHash) {
    return crypto.createHash('sha256').update(passwordHash).digest('hex');
}

function huellasCoinciden(guardada, actual) {
    if (typeof guardada !== 'string' || typeof actual !== 'string') return false;
    const guardadaBuffer = Buffer.from(guardada, 'hex');
    const actualBuffer = Buffer.from(actual, 'hex');
    return guardadaBuffer.length === actualBuffer.length &&
        crypto.timingSafeEqual(guardadaBuffer, actualBuffer);
}

function destruirSesion(req, res) {
    return new Promise((resolve, reject) => {
        req.session.destroy((error) => {
            if (error) {
                reject(error);
                return;
            }
            res.clearCookie('connect.sid');
            resolve();
        });
    });
}

export function createAuthMiddleware(getConnection = getDBConnection) {
    async function validarSesionActual(req, res) {
        const usuarioSesion = req.session?.usuario;
        if (!usuarioSesion) return false;

        const pool = await getConnection();
        const result = await pool.request()
            .input('id', usuarioSesion.id)
            .query(`
                SELECT u.id, u.usuario, u.nombre, u.correo, u.rol, u.puesto,
                       u.estado, u.password_hash, u.Fk_Centro AS centro_id,
                       c.Nombre AS centro_nombre
                FROM dbo.usuarios u
                LEFT JOIN dbo.Centros_Educativos c ON c.Id = u.Fk_Centro
                WHERE u.id = @id
            `);
        const usuarioActual = result.recordset[0];
        const sesionValida = usuarioActual &&
            Boolean(usuarioActual.estado) &&
            ROLES.includes(usuarioActual.rol) &&
            req.session.rolAutenticado === usuarioActual.rol &&
            huellasCoinciden(
                req.session.huellaCredencial,
                crearHuellaCredencial(usuarioActual.password_hash)
            );

        if (!sesionValida) {
            await destruirSesion(req, res);
            return false;
        }

        req.session.usuario = {
            id: usuarioActual.id,
            usuario: usuarioActual.usuario,
            nombre: usuarioActual.nombre,
            correo: usuarioActual.correo,
            rol: usuarioActual.rol,
            puesto: usuarioActual.puesto,
            centro_id: usuarioActual.centro_id,
            centro_nombre: usuarioActual.centro_nombre
        };
        return true;
    }

    function requireRole(...rolesPermitidos) {
        return async (req, res, next) => {
            if (!req.session?.usuario) {
                return res.status(401).json({ ok: false, mensaje: 'Debes iniciar sesión' });
            }

            try {
                if (!await validarSesionActual(req, res)) {
                    return res.status(401).json({
                        ok: false,
                        mensaje: 'La sesión expiró o la cuenta cambió. Inicia sesión de nuevo.'
                    });
                }

                if (!rolesPermitidos.includes(req.session.usuario.rol)) {
                    return res.status(403).json({
                        ok: false,
                        mensaje: 'No tienes permisos para acceder a este recurso'
                    });
                }

                return next();
            } catch (error) {
                console.error('Error validando la sesión:', error);
                return res.status(503).json({
                    ok: false,
                    mensaje: 'No se pudo validar la sesión. Inténtalo más tarde.'
                });
            }
        };
    }

    return {
        validarSesionActual,
        requireAuth: requireRole(...ROLES),
        requireRole,
        requireAdmin: requireRole('admin')
    };
}

const authMiddleware = createAuthMiddleware();
export const { validarSesionActual, requireAuth, requireRole, requireAdmin } = authMiddleware;
