import sql from 'mssql';
import { getDBConnection } from '../database/connection.js';
import { GRADE_LABELS, TECHNICAL_MODALITIES } from '../admissions/validation.js';
import {
    gradesForPsychologyPosition,
    PSYCHOLOGY_POSITION_LABELS,
    validatePsychologyEvaluation
} from '../admissions/psychology-assignment.js';

function sendError(res, error, operation) {
    console.error(`Error ${operation}:`, error);
    return res.status(500).json({
        ok: false,
        mensaje: 'No se pudo completar la operación. Inténtalo más tarde.'
    });
}

function positiveInteger(value) {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function addGradeParameters(request, grades) {
    return grades.map((grade, index) => {
        const parameter = `grado${index}`;
        request.input(parameter, sql.NVarChar(10), grade);
        return `@${parameter}`;
    });
}

export async function listarAdmisionesPsicologia(req, res) {
    const grades = gradesForPsychologyPosition(req.session.usuario.puesto);
    if (!grades) {
        return res.status(403).json({ ok: false, mensaje: 'El puesto de Psicología no es válido.' });
    }

    try {
        const pool = await getDBConnection();
        const request = pool.request();
        const gradeParameters = addGradeParameters(request, grades);
        const result = await request.query(`
            SELECT
                a.codigo,
                s.id AS estudiante_id,
                s.numero,
                s.nombre,
                s.apellidos,
                s.grado_solicitado,
                CONVERT(char(10), s.fecha_nacimiento, 23) AS fecha_nacimiento,
                s.nacionalidad,
                s.colegio_procedencia,
                s.estudio_previo,
                s.grado_previo,
                s.anio_previo,
                s.modalidad_tecnica,
                s.modalidad_previa,
                CONVERT(char(10), e.fecha_evaluacion, 23) AS fecha_evaluacion,
                CONVERT(char(5), e.hora_evaluacion, 108) AS hora_evaluacion,
                e.resultado,
                e.recomendacion
            FROM dbo.admisiones a
            INNER JOIN dbo.admisiones_estudiantes s ON s.admision_id = a.id
            LEFT JOIN dbo.admisiones_evaluaciones_psicologia e ON e.estudiante_id = s.id
            WHERE a.estado = 'evaluacion_autorizada'
              AND s.grado_solicitado IN (${gradeParameters.join(', ')})
            ORDER BY s.grado_solicitado, a.fecha_creacion DESC, s.numero
        `);

        return res.json({
            ok: true,
            puesto: req.session.usuario.puesto,
            puesto_label: PSYCHOLOGY_POSITION_LABELS[req.session.usuario.puesto],
            estudiantes: result.recordset.map((student) => ({
                ...student,
                grado_label: GRADE_LABELS[student.grado_solicitado] || student.grado_solicitado,
                grado_previo_label: GRADE_LABELS[student.grado_previo] || student.grado_previo,
                modalidad_tecnica_label: TECHNICAL_MODALITIES[student.modalidad_tecnica] || null,
                modalidad_previa_label: TECHNICAL_MODALITIES[student.modalidad_previa] || null,
                estudio_previo: Boolean(student.estudio_previo)
            }))
        });
    } catch (error) {
        return sendError(res, error, 'listando admisiones para Psicología');
    }
}

export async function guardarEvaluacionPsicologia(req, res) {
    const studentId = positiveInteger(req.params.estudianteId);
    if (!studentId) {
        return res.status(400).json({ ok: false, mensaje: 'El identificador del estudiante no es válido.' });
    }

    const validation = validatePsychologyEvaluation(req.body || {});
    if (validation.error) {
        return res.status(400).json({ ok: false, mensaje: validation.error });
    }

    const grades = gradesForPsychologyPosition(req.session.usuario.puesto);
    if (!grades) {
        return res.status(403).json({ ok: false, mensaje: 'El puesto de Psicología no es válido.' });
    }

    let transaction;
    let transactionStarted = false;
    try {
        transaction = new sql.Transaction(await getDBConnection());
        await transaction.begin();
        transactionStarted = true;
        const accessRequest = new sql.Request(transaction)
            .input('estudiante_id', sql.Int, studentId);
        const gradeParameters = addGradeParameters(accessRequest, grades);
        const access = await accessRequest.query(`
            SELECT s.id
            FROM dbo.admisiones_estudiantes s
            INNER JOIN dbo.admisiones a ON a.id = s.admision_id
            WHERE s.id = @estudiante_id
              AND a.estado = 'evaluacion_autorizada'
              AND s.grado_solicitado IN (${gradeParameters.join(', ')})
        `);
        if (!access.recordset.length) {
            await transaction.rollback();
            return res.status(404).json({
                ok: false,
                mensaje: 'El estudiante no está asignado a este puesto o no tiene evaluación autorizada.'
            });
        }

        const { fecha, hora, resultado, recomendacion } = validation.value;
        await new sql.Request(transaction)
            .input('estudiante_id', sql.Int, studentId)
            .input('fecha_evaluacion', sql.NVarChar(10), fecha)
            .input('hora_evaluacion', sql.NVarChar(5), hora)
            .input('resultado', sql.NVarChar(2000), resultado)
            .input('recomendacion', sql.NVarChar(2000), recomendacion)
            .input('actualizado_por', sql.Int, req.session.usuario.id)
            .query(`
                IF EXISTS (
                    SELECT 1
                    FROM dbo.admisiones_evaluaciones_psicologia WITH (UPDLOCK, HOLDLOCK)
                    WHERE estudiante_id = @estudiante_id
                )
                BEGIN
                    UPDATE dbo.admisiones_evaluaciones_psicologia
                    SET fecha_evaluacion = CONVERT(date, @fecha_evaluacion, 23),
                        hora_evaluacion = CONVERT(time(0), @hora_evaluacion, 108),
                        resultado = @resultado,
                        recomendacion = @recomendacion,
                        actualizado_por = @actualizado_por,
                        fecha_actualizacion = SYSDATETIME()
                    WHERE estudiante_id = @estudiante_id;
                END
                ELSE
                BEGIN
                    INSERT INTO dbo.admisiones_evaluaciones_psicologia (
                        estudiante_id, fecha_evaluacion, hora_evaluacion,
                        resultado, recomendacion, creado_por, actualizado_por
                    )
                    VALUES (
                        @estudiante_id,
                        CONVERT(date, @fecha_evaluacion, 23),
                        CONVERT(time(0), @hora_evaluacion, 108),
                        @resultado,
                        @recomendacion,
                        @actualizado_por,
                        @actualizado_por
                    );
                END
            `);
        await transaction.commit();
        transactionStarted = false;

        return res.json({ ok: true, mensaje: 'La evaluación psicológica fue guardada correctamente.' });
    } catch (error) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error('No se pudo revertir la evaluación psicológica:', rollbackError);
            }
        }
        return sendError(res, error, 'guardando una evaluación psicológica');
    }
}

export function validarPuestoPsicologia(req, res, next) {
    if (!gradesForPsychologyPosition(req.session?.usuario?.puesto)) {
        return res.status(403).json({ ok: false, mensaje: 'No tienes un puesto válido de Psicología.' });
    }
    return next();
}
