import { getDBConnection } from '../database/connection.js';

const ROLES = [
    'admin',
    'director',
    'empleado',
    'tutores',
    'estudiante',
    'docente',
    'coordinador_docente',
    'registro_control_academico'
];

export async function dashboard(req, res) {
    try {
        const usuario = req.session.usuario;
        let estadisticas = null;

        if (['admin', 'director'].includes(usuario.rol)) {
            const pool = await getDBConnection();
            const result = await pool.request()
                .input('rol', usuario.rol)
                .query(`
                    SELECT
                        (SELECT COUNT(*) FROM usuarios WHERE estado = 1) AS usuarios_activos,
                        (SELECT COUNT(*) FROM usuarios WHERE rol = @rol AND estado = 1) AS usuarios_mismo_rol,
                        (SELECT COUNT(*) FROM usuarios WHERE rol = 'estudiante' AND estado = 1) AS estudiantes,
                        (SELECT COUNT(*) FROM usuarios WHERE rol IN ('docente', 'coordinador_docente') AND estado = 1) AS personal_docente
                `);
            estadisticas = result.recordset[0];
        }

        return res.json({
            ok: true,
            usuario,
            roles: ROLES,
            estadisticas
        });
    } catch (error) {
        console.error('Error cargando dashboard:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudo cargar el dashboard' });
    }
}
