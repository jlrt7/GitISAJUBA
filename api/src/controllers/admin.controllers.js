import bcrypt from 'bcrypt';
import { getDBConnection } from '../database/connection.js';
import { ROLES } from '../middleware/auth.middleware.js';
import { validatePassword } from '../password-policy.js';

const PUESTOS_REGISTRO_ACADEMICO = ['encargado', 'asistente', 'digitador'];

function validarPuesto(rol, puesto) {
    return rol === 'registro_control_academico'
        ? PUESTOS_REGISTRO_ACADEMICO.includes(puesto)
        : !puesto;
}

export async function dashboard(req, res) {
    try {
        const pool = await getDBConnection();

        const [users, active, admins] = await Promise.all([
            pool.request().query(`SELECT COUNT(*) AS total FROM usuarios`),
            pool.request().query(`SELECT COUNT(*) AS total FROM usuarios WHERE estado = 1`),
            pool.request().query(`SELECT COUNT(*) AS total FROM usuarios WHERE rol = 'admin' AND estado = 1`)
        ]);

        return res.json({
            ok: true,
            estadisticas: {
                usuarios: users.recordset[0].total,
                activos: active.recordset[0].total,
                administradores: admins.recordset[0].total
            }
        });
    } catch (error) {
        console.error('Error dashboard:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar las estadísticas' });
    }
}

export async function listarUsuarios(req, res) {
    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(`
            SELECT id, usuario, nombre, correo, rol, puesto, estado, fecha_creacion,
                   intentos_fallidos, bloqueado_hasta, bloqueado_permanente
            FROM usuarios
            ORDER BY id DESC
        `);

        return res.json({ ok: true, usuarios: result.recordset });
    } catch (error) {
        console.error('Error listando usuarios:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar los usuarios' });
    }
}

export async function crearUsuario(req, res) {
    try {
        const { usuario, nombre, correo, password, rol = 'estudiante', puesto } = req.body;

        if (!usuario || !nombre || !correo || !password) {
            return res.status(400).json({ ok: false, mensaje: 'Complete todos los campos obligatorios' });
        }

        const errorPolitica = validatePassword(password);
        if (errorPolitica) return res.status(400).json({ ok: false, mensaje: errorPolitica });

        if (!ROLES.includes(rol)) {
            return res.status(400).json({ ok: false, mensaje: 'Rol no válido' });
        }
        if (!validarPuesto(rol, puesto)) {
            return res.status(400).json({ ok: false, mensaje: 'Seleccione un puesto válido para Registro y Control Académico' });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const pool = await getDBConnection();

        await pool.request()
            .input('usuario', usuario.trim())
            .input('nombre', nombre.trim())
            .input('correo', correo.trim().toLowerCase())
            .input('password_hash', passwordHash)
            .input('rol', rol)
            .input('puesto', rol === 'registro_control_academico' ? puesto : null)
            .query(`
                INSERT INTO usuarios (usuario, nombre, correo, password_hash, rol, puesto)
                VALUES (@usuario, @nombre, @correo, @password_hash, @rol, @puesto)
            `);

        return res.status(201).json({ ok: true, mensaje: 'Usuario creado correctamente' });
    } catch (error) {
        console.error('Error creando usuario:', error);
        if (error.number === 2627 || error.number === 2601) {
            if (String(error.message).includes('UX_usuarios_puesto_registro_academico')) {
                return res.status(409).json({ ok: false, mensaje: 'Ya existe un usuario asignado a ese puesto' });
            }
            return res.status(409).json({ ok: false, mensaje: 'El usuario o correo ya existe' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo crear el usuario' });
    }
}

export async function actualizarUsuario(req, res) {
    try {
        const id = Number(req.params.id);
        const { nombre, correo, rol, puesto, estado } = req.body;

        if (!Number.isInteger(id)) {
            return res.status(400).json({ ok: false, mensaje: 'ID no válido' });
        }

        if (!nombre || !correo || !ROLES.includes(rol) || ![0, 1, true, false].includes(estado)) {
            return res.status(400).json({ ok: false, mensaje: 'Datos no válidos' });
        }
        if (!validarPuesto(rol, puesto)) {
            return res.status(400).json({ ok: false, mensaje: 'Seleccione un puesto válido para Registro y Control Académico' });
        }

        const pool = await getDBConnection();

        if (id === req.session.usuario.id && (estado === 0 || estado === false || rol !== 'admin')) {
            return res.status(400).json({ ok: false, mensaje: 'No puedes desactivar o quitarte el rol de administrador a ti mismo' });
        }

        await pool.request()
            .input('id', id)
            .input('nombre', nombre.trim())
            .input('correo', correo.trim().toLowerCase())
            .input('rol', rol)
            .input('puesto', rol === 'registro_control_academico' ? puesto : null)
            .input('estado', estado ? 1 : 0)
            .query(`
                UPDATE usuarios
                SET nombre = @nombre,
                    correo = @correo,
                    rol = @rol,
                    puesto = @puesto,
                    estado = @estado
                WHERE id = @id
            `);

        return res.json({ ok: true, mensaje: 'Usuario actualizado correctamente' });
    } catch (error) {
        console.error('Error actualizando usuario:', error);
        if (error.number === 2627 || error.number === 2601) {
            if (String(error.message).includes('UX_usuarios_puesto_registro_academico')) {
                return res.status(409).json({ ok: false, mensaje: 'Ya existe un usuario asignado a ese puesto' });
            }
            return res.status(409).json({ ok: false, mensaje: 'El correo ya está registrado' });
        }
        return res.status(500).json({ ok: false, mensaje: 'No se pudo actualizar el usuario' });
    }
}

export async function cambiarPasswordUsuario(req, res) {
    try {
        const id = Number(req.params.id);
        const { password } = req.body;

        if (!Number.isInteger(id) || !password) {
            return res.status(400).json({ ok: false, mensaje: 'ID o contraseña no válidos' });
        }
        const errorPolitica = validatePassword(password);
        if (errorPolitica) return res.status(400).json({ ok: false, mensaje: errorPolitica });

        const passwordHash = await bcrypt.hash(password, 12);
        const pool = await getDBConnection();

        await pool.request()
            .input('id', id)
            .input('password_hash', passwordHash)
            .query(`
                UPDATE usuarios
                SET password_hash = @password_hash,
                    intentos_fallidos = 0,
                    bloqueado_hasta = NULL,
                    bloqueado_permanente = 0
                WHERE id = @id
            `);

        return res.json({ ok: true, mensaje: 'Contraseña actualizada correctamente' });
    } catch (error) {
        console.error('Error cambiando contraseña:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo cambiar la contraseña' });
    }
}

export async function desbloquearUsuario(req, res) {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ ok: false, mensaje: 'ID no válido' });
        }

        const pool = await getDBConnection();
        const result = await pool.request()
            .input('id', id)
            .query(`
                UPDATE dbo.usuarios
                SET intentos_fallidos = 0,
                    bloqueado_hasta = NULL,
                    bloqueado_permanente = 0
                WHERE id = @id
            `);

        if (!result.rowsAffected[0]) {
            return res.status(404).json({ ok: false, mensaje: 'No se encontró el usuario' });
        }
        return res.json({ ok: true, mensaje: 'Cuenta desbloqueada correctamente' });
    } catch (error) {
        console.error('Error desbloqueando usuario:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo desbloquear la cuenta' });
    }
}
