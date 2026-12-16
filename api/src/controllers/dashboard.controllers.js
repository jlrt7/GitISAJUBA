import sql from 'mssql';
import { getDBConnection } from '../database/connection.js';
import { gradesForPsychologyPosition } from '../admissions/psychology-assignment.js';

const ROLES = [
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

export async function dashboardNotificaciones(req, res) {
    const usuario = req.session.usuario;
    let query;
    let request;

    if (usuario.rol === 'director') {
        query = `
            SELECT COUNT(*) AS cantidad
            FROM dbo.noticias
            WHERE estado_autorizacion = 'pendiente'
        `;
    } else if (
        usuario.rol === 'registro_control_academico' &&
        usuario.puesto === 'encargado'
    ) {
        query = `
            SELECT COUNT(*) AS cantidad
            FROM dbo.admisiones
            WHERE estado = 'revision_documentos'
        `;
    } else if (usuario.rol === 'psicologia') {
        const grados = gradesForPsychologyPosition(usuario.puesto);
        if (!grados) {
            return res.status(403).json({ ok: false, mensaje: 'El puesto de Psicología no es válido.' });
        }

        try {
            const pool = await getDBConnection();
            request = pool.request();
            const parametrosGrado = grados.map((grado, indice) => {
                const nombre = `grado${indice}`;
                request.input(nombre, sql.NVarChar(10), grado);
                return `@${nombre}`;
            });
            query = `
                SELECT COUNT(*) AS cantidad
                FROM dbo.admisiones a
                INNER JOIN dbo.admisiones_estudiantes s ON s.admision_id = a.id
                LEFT JOIN dbo.admisiones_evaluaciones_psicologia e ON e.estudiante_id = s.id
                WHERE a.estado = 'evaluacion_autorizada'
                  AND s.grado_solicitado IN (${parametrosGrado.join(', ')})
                  AND e.estudiante_id IS NULL
            `;

            const result = await request.query(query);
            return res.json({ ok: true, cantidad: result.recordset[0].cantidad });
        } catch (error) {
            console.error('Error cargando notificaciones de Psicología:', error);
            return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar las notificaciones' });
        }
    } else {
        return res.status(403).json({ ok: false, mensaje: 'No tienes notificaciones para este dashboard' });
    }

    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(query);
        return res.json({ ok: true, cantidad: result.recordset[0].cantidad });
    } catch (error) {
        console.error('Error cargando notificaciones del dashboard:', error);
        return res.status(500).json({ ok: false, mensaje: 'No se pudieron cargar las notificaciones' });
    }
}
