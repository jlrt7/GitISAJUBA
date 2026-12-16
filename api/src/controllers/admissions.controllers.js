import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import sql from 'mssql';
import { getDBConnection } from '../database/connection.js';
import {
    admissionStorageDirectory,
    inspectDocument,
    removeUploadedFiles
} from '../admissions/document-storage.js';
import { notificarActualizacionAdmision } from '../admissions/notifications.js';
import {
    applicationCodePrefix,
    createApplicationCode,
    isValidApplicationCode,
    normalizeApplicationCode
} from '../admissions/application-code.js';
import {
    AdmissionValidationError,
    GRADE_LABELS,
    TECHNICAL_MODALITIES,
    labelForDocument,
    validateAdmissionPayload
} from '../admissions/validation.js';

const STUDENT_DOCUMENT_FIELDS = new Set([
    'acta_nacimiento',
    'boletin_notas',
    'carta_conducta',
    'carta_pago',
    'titulo_tecnico_previo'
]);
const MAX_OBSERVATION_LENGTH = 1000;
const MAX_MESSAGE_LENGTH = 1500;

function normalizeOriginalName(name) {
    const basename = path.win32.basename(path.basename(name));
    const safeName = basename.replace(/[\u0000-\u001f\u007f]/g, '').trim();
    return safeName.slice(0, 255) || 'documento';
}

function validateFileContents(files) {
    return Promise.all(files.map(inspectDocument));
}

function documentAssignments(files, students) {
    const studentsByNumber = new Map(students.map((student) => [student.numero, student.id]));
    return files.map((file) => {
        if (file.fieldname === 'documento_padres' || file.fieldname === 'documento_financiero') {
            return {
                file,
                numeroEstudiante: 0,
                estudianteId: null,
                tipo: file.fieldname
            };
        }

        const match = /^estudiantes\[(\d+)\]\[([a-z_]+)\]$/.exec(file.fieldname);
        const number = match ? Number(match[1]) : 0;
        const type = match?.[2];
        if (!match || !STUDENT_DOCUMENT_FIELDS.has(type) || !studentsByNumber.has(number)) {
            throw new AdmissionValidationError('Uno de los documentos enviados no corresponde a esta solicitud.');
        }

        return {
            file,
            numeroEstudiante: number,
            estudianteId: studentsByNumber.get(number),
            tipo: type
        };
    });
}

function cleanUpAfterFailure(files) {
    return removeUploadedFiles(files).catch((error) => {
        console.error('No se pudieron eliminar archivos temporales de admisión:', error);
    });
}

function sendError(res, error, operation) {
    if (error instanceof AdmissionValidationError) {
        return res.status(error.status).json({ ok: false, mensaje: error.message });
    }

    console.error(`Error ${operation}:`, error);
    return res.status(500).json({ ok: false, mensaje: 'No se pudo completar la operación. Inténtalo más tarde.' });
}

function positiveInteger(value) {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

async function writeHistory(transaction, admisionId, estado, mensaje, userId = null) {
    const request = new sql.Request(transaction)
        .input('admision_id', sql.Int, admisionId)
        .input('estado', sql.NVarChar(40), estado)
        .input('mensaje', sql.NVarChar(MAX_MESSAGE_LENGTH), mensaje)
        .input('creado_por', sql.Int, userId);

    await request.query(`
        INSERT INTO dbo.admisiones_historial (admision_id, estado, mensaje, creado_por)
        VALUES (@admision_id, @estado, @mensaje, @creado_por)
    `);
}

async function notify(application, estado, mensaje) {
    return notificarActualizacionAdmision({
        correo: application.correo,
        whatsapp: application.whatsapp,
        codigo: application.codigo,
        estado,
        mensaje
    });
}

export async function crearSolicitud(req, res) {
    const files = req.files || [];
    let persisted = false;
    try {
        const payload = validateAdmissionPayload(req.body, files);
        await validateFileContents(files);
        const pool = await getDBConnection();
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            const prefix = applicationCodePrefix();
            const sequenceResult = await new sql.Request(transaction)
                .input('resource', sql.NVarChar(255), `ISJB-admission-${prefix}`)
                .input('prefix', sql.NVarChar(30), prefix)
                .query(`
                    DECLARE @lockResult INT;
                    EXEC @lockResult = sys.sp_getapplock
                        @Resource = @resource,
                        @LockMode = 'Exclusive',
                        @LockOwner = 'Transaction',
                        @LockTimeout = 10000;
                    IF @lockResult < 0
                        THROW 51001, 'No se pudo reservar el consecutivo de admisión.', 1;

                    SELECT COALESCE(MAX(TRY_CONVERT(INT, SUBSTRING(
                        codigo, LEN(@prefix) + 2, 10
                    ))), 0) + 1 AS siguiente
                    FROM dbo.admisiones WITH (UPDLOCK, HOLDLOCK)
                    WHERE codigo LIKE @prefix + '-%';
                `);
            const codigo = createApplicationCode(prefix, sequenceResult.recordset[0].siguiente);
            const createRequest = new sql.Request(transaction)
                .input('codigo', sql.NVarChar(40), codigo)
                .input('solicitante_nombre', sql.NVarChar(200), payload.solicitante.nombre)
                .input('solicitante_nacionalidad', sql.NVarChar(80), payload.solicitante.nacionalidad)
                .input('tipo_documento', sql.NVarChar(20), payload.solicitante.tipoDocumento)
                .input('numero_documento', sql.NVarChar(50), payload.solicitante.numeroDocumento)
                .input('parentesco', sql.NVarChar(40), payload.solicitante.parentesco)
                .input('telefono', sql.NVarChar(30), payload.solicitante.telefono)
                .input('whatsapp', sql.NVarChar(20), payload.solicitante.whatsapp)
                .input('correo', sql.NVarChar(254), payload.solicitante.correo)
                .input('cantidad_estudiantes', sql.Int, payload.cantidad)
                .input('misma_nacionalidad', sql.Bit, payload.mismaNacionalidad)
                .input('nacionalidad_comun', sql.NVarChar(80), payload.nacionalidadComun)
                .input('mensaje', sql.NVarChar(MAX_MESSAGE_LENGTH), 'Solicitud recibida. Espera la revisión de los documentos.');
            const result = await createRequest.query(`
                INSERT INTO dbo.admisiones (
                    codigo, solicitante_nombre, solicitante_nacionalidad, tipo_documento,
                    numero_documento, parentesco, telefono, whatsapp, correo,
                    cantidad_estudiantes, misma_nacionalidad, nacionalidad_comun
                )
                OUTPUT INSERTED.id, INSERTED.fecha_creacion
                VALUES (
                    @codigo, @solicitante_nombre, @solicitante_nacionalidad, @tipo_documento,
                    @numero_documento, @parentesco, @telefono, @whatsapp, @correo,
                    @cantidad_estudiantes, @misma_nacionalidad, @nacionalidad_comun
                )
            `);
            const application = result.recordset[0];
            const studentsByNumber = new Map();

            for (const student of payload.estudiantes) {
                const studentRequest = new sql.Request(transaction)
                    .input('admision_id', sql.Int, application.id)
                    .input('numero', sql.Int, student.numero)
                    .input('nombre', sql.NVarChar(100), student.nombre)
                    .input('apellidos', sql.NVarChar(120), student.apellidos)
                    .input('grado', sql.NVarChar(10), student.grado)
                    .input('colegio', sql.NVarChar(160), student.colegio)
                    .input('fecha_nacimiento', sql.Date, student.fechaNacimiento)
                    .input('nacionalidad', sql.NVarChar(80), student.nacionalidad)
                    .input('estudio_previo', sql.Bit, student.estudioPrevio)
                    .input('grado_previo', sql.NVarChar(10), student.gradoPrevio)
                    .input('anio_previo', sql.SmallInt, student.anioPrevio)
                    .input('modalidad_tecnica', sql.NVarChar(80), student.modalidadTecnica)
                    .input('modalidad_previa', sql.NVarChar(80), student.modalidadPrevia);
                const insertedStudent = await studentRequest.query(`
                    INSERT INTO dbo.admisiones_estudiantes (
                        admision_id, numero, nombre, apellidos, grado_solicitado,
                        colegio_procedencia, fecha_nacimiento, nacionalidad, estudio_previo,
                        grado_previo, anio_previo, modalidad_tecnica, modalidad_previa
                    )
                    OUTPUT INSERTED.id
                    VALUES (
                        @admision_id, @numero, @nombre, @apellidos, @grado,
                        @colegio, @fecha_nacimiento, @nacionalidad, @estudio_previo,
                        @grado_previo, @anio_previo, @modalidad_tecnica, @modalidad_previa
                    )
                `);
                studentsByNumber.set(student.numero, insertedStudent.recordset[0].id);
            }

            const documentRows = documentAssignments(
                files,
                payload.estudiantes.map((student) => ({
                    ...student,
                    id: studentsByNumber.get(student.numero)
                }))
            );
            for (const row of documentRows) {
                const documentRequest = new sql.Request(transaction)
                    .input('admision_id', sql.Int, application.id)
                    .input('estudiante_id', sql.Int, row.estudianteId)
                    .input('numero_estudiante', sql.Int, row.numeroEstudiante)
                    .input('tipo_documento', sql.NVarChar(40), row.tipo)
                    .input('nombre_original', sql.NVarChar(255), normalizeOriginalName(row.file.originalname))
                    .input('storage_key', sql.NVarChar(100), path.basename(row.file.path))
                    .input('mime_type', sql.NVarChar(100), row.file.mimetype)
                    .input('tamano_bytes', sql.Int, row.file.size)
                    .input('version', sql.Int, 1);
                await documentRequest.query(`
                    INSERT INTO dbo.admisiones_documentos (
                        admision_id, estudiante_id, numero_estudiante, tipo_documento,
                        nombre_original, storage_key, mime_type, tamano_bytes, version
                    )
                    VALUES (
                        @admision_id, @estudiante_id, @numero_estudiante, @tipo_documento,
                        @nombre_original, @storage_key, @mime_type, @tamano_bytes, @version
                    )
                `);
            }

            await writeHistory(
                transaction,
                application.id,
                'revision_documentos',
                'Solicitud recibida. Espera la revisión de los documentos.'
            );
            await transaction.commit();
            persisted = true;

            const mensaje = 'Recibimos la solicitud y los documentos. Registro y Control Académico iniciará la revisión.';
            const notificaciones = await notify(
                { ...payload.solicitante, codigo },
                'En revisión de documentos',
                mensaje
            );
            return res.status(201).json({
                ok: true,
                codigo,
                estado: 'revision_documentos',
                mensaje: 'La solicitud se registró correctamente. Guarda el folio para consultar el proceso y enviar documentos corregidos.',
                notificaciones
            });
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    } catch (error) {
        if (!persisted) await cleanUpAfterFailure(files);
        if (error instanceof Error && error.message.startsWith('El contenido del archivo')) {
            return res.status(400).json({ ok: false, mensaje: error.message });
        }
        return sendError(res, error, 'creando la solicitud de admisión');
    }
}

export async function consultarSolicitud(req, res) {
    const codigo = normalizeApplicationCode(req.params.codigo);
    if (!isValidApplicationCode(codigo)) {
        return res.status(404).json({ ok: false, mensaje: 'No encontramos una solicitud con ese código.' });
    }

    try {
        const pool = await getDBConnection();
        const result = await pool.request()
            .input('codigo', sql.NVarChar(40), codigo)
            .query(`
                SELECT id, codigo, solicitante_nombre, cantidad_estudiantes, estado,
                       mensaje_actual, fecha_creacion, fecha_actualizacion
                FROM dbo.admisiones
                WHERE codigo = @codigo
            `);
        const application = result.recordset[0];
        if (!application) {
            return res.status(404).json({ ok: false, mensaje: 'No encontramos una solicitud con ese código.' });
        }
        const [students, documents, history] = await Promise.all([
            pool.request().input('admision_id', sql.Int, application.id).query(`
                SELECT numero, nombre, apellidos, grado_solicitado, colegio_procedencia,
                       estudio_previo, grado_previo, anio_previo, modalidad_tecnica, modalidad_previa
                FROM dbo.admisiones_estudiantes
                WHERE admision_id = @admision_id
                ORDER BY numero
            `),
            pool.request().input('admision_id', sql.Int, application.id).query(`
                SELECT d.id, d.numero_estudiante, d.tipo_documento, d.observacion,
                       d.nombre_original
                FROM dbo.admisiones_documentos d
                WHERE d.admision_id = @admision_id
                  AND d.vigente = 1
                  AND d.estado_revision = 'corregir'
                ORDER BY d.numero_estudiante, d.tipo_documento
            `),
            pool.request().input('admision_id', sql.Int, application.id).query(`
                SELECT estado, mensaje, fecha
                FROM dbo.admisiones_historial
                WHERE admision_id = @admision_id
                ORDER BY fecha, id
            `)
        ]);

        return res.json({
            ok: true,
            solicitud: {
                codigo: application.codigo,
                solicitante: application.solicitante_nombre,
                cantidadEstudiantes: application.cantidad_estudiantes,
                estado: application.estado,
                mensaje: application.mensaje_actual,
                fechaCreacion: application.fecha_creacion,
                fechaActualizacion: application.fecha_actualizacion,
                estudiantes: students.recordset.map((student) => ({
                    numero: student.numero,
                    nombre: student.nombre,
                    apellidos: student.apellidos,
                    grado: student.grado_solicitado,
                    gradoLabel: GRADE_LABELS[student.grado_solicitado] || student.grado_solicitado,
                    estudioPrevio: Boolean(student.estudio_previo),
                    gradoPrevio: student.grado_previo,
                    gradoPrevioLabel: GRADE_LABELS[student.grado_previo] || null,
                    anioPrevio: student.anio_previo,
                    modalidadTecnica: TECHNICAL_MODALITIES[student.modalidad_tecnica] || null,
                    modalidadPrevia: TECHNICAL_MODALITIES[student.modalidad_previa] || null
                })),
                documentosPendientes: documents.recordset.map((document) => ({
                    id: document.id,
                    estudiante: document.numero_estudiante,
                    tipo: document.tipo_documento,
                    etiqueta: labelForDocument(document.tipo_documento),
                    observacion: document.observacion
                })),
                historial: history.recordset
            }
        });
    } catch (error) {
        return sendError(res, error, 'consultando una solicitud de admisión');
    }
}

export async function cargarDocumentosCorregidos(req, res) {
    const files = req.files || [];
    let persisted = false;
    try {
        const codigo = normalizeApplicationCode(req.params.codigo);
        if (!isValidApplicationCode(codigo)) {
            throw new AdmissionValidationError('No encontramos una solicitud con ese código.', 404);
        }
        if (!files.length) {
            throw new AdmissionValidationError('Selecciona al menos un documento solicitado por Registro.');
        }
        await validateFileContents(files);
        const assignments = files.map((file) => {
            const match = /^documento_(\d+)$/.exec(file.fieldname);
            if (!match) {
                throw new AdmissionValidationError('Uno de los documentos no corresponde a una corrección solicitada.');
            }
            return { file, id: Number(match[1]) };
        });
        if (new Set(assignments.map((item) => item.id)).size !== assignments.length) {
            throw new AdmissionValidationError('Solo puedes cargar un archivo por cada documento solicitado.');
        }

        const pool = await getDBConnection();
        const transaction = new sql.Transaction(pool);
        await transaction.begin();
        let application;
        try {
            const result = await new sql.Request(transaction)
                .input('codigo', sql.NVarChar(40), codigo)
                .query(`
                    SELECT id, codigo, correo, whatsapp, estado
                    FROM dbo.admisiones WITH (UPDLOCK, ROWLOCK)
                    WHERE codigo = @codigo
                `);
            application = result.recordset[0];
            if (!application) throw new AdmissionValidationError('No encontramos una solicitud con ese código.', 404);
            if (application.estado !== 'documentos_pendientes') {
                throw new AdmissionValidationError('Esta solicitud no tiene documentos pendientes de corrección.', 409);
            }

            const pendingDocuments = await new sql.Request(transaction)
                .input('admision_id', sql.Int, application.id)
                .query(`
                    SELECT id
                    FROM dbo.admisiones_documentos
                    WHERE admision_id = @admision_id
                      AND vigente = 1
                      AND estado_revision = 'corregir'
                `);
            const pendingIds = new Set(pendingDocuments.recordset.map((document) => document.id));
            if (
                pendingIds.size !== assignments.length ||
                assignments.some((assignment) => !pendingIds.has(assignment.id))
            ) {
                throw new AdmissionValidationError('Vuelve a cargar todos los documentos que Registro indicó como incorrectos o ilegibles.', 400);
            }

            for (const { file, id } of assignments) {
                const oldDocument = await new sql.Request(transaction)
                    .input('documento_id', sql.Int, id)
                    .input('admision_id', sql.Int, application.id)
                    .query(`
                        SELECT id, estudiante_id, numero_estudiante, tipo_documento, version
                        FROM dbo.admisiones_documentos
                        WHERE id = @documento_id
                          AND admision_id = @admision_id
                          AND vigente = 1
                          AND estado_revision = 'corregir'
                    `);
                const current = oldDocument.recordset[0];
                if (!current) {
                    throw new AdmissionValidationError('Uno de los archivos ya no está habilitado para volver a cargarse.', 409);
                }

                await new sql.Request(transaction)
                    .input('documento_id', sql.Int, id)
                    .query('UPDATE dbo.admisiones_documentos SET vigente = 0 WHERE id = @documento_id');
                await new sql.Request(transaction)
                    .input('admision_id', sql.Int, application.id)
                    .input('estudiante_id', sql.Int, current.estudiante_id)
                    .input('numero_estudiante', sql.Int, current.numero_estudiante)
                    .input('tipo_documento', sql.NVarChar(40), current.tipo_documento)
                    .input('nombre_original', sql.NVarChar(255), normalizeOriginalName(file.originalname))
                    .input('storage_key', sql.NVarChar(100), path.basename(file.path))
                    .input('mime_type', sql.NVarChar(100), file.mimetype)
                    .input('tamano_bytes', sql.Int, file.size)
                    .input('version', sql.Int, current.version + 1)
                    .query(`
                        INSERT INTO dbo.admisiones_documentos (
                            admision_id, estudiante_id, numero_estudiante, tipo_documento,
                            nombre_original, storage_key, mime_type, tamano_bytes, version
                        )
                        VALUES (
                            @admision_id, @estudiante_id, @numero_estudiante, @tipo_documento,
                            @nombre_original, @storage_key, @mime_type, @tamano_bytes, @version
                        )
                    `);
            }

            const mensaje = 'Recibimos los documentos corregidos. Registro y Control Académico revisará nuevamente la solicitud.';
            await new sql.Request(transaction)
                .input('id', sql.Int, application.id)
                .input('mensaje', sql.NVarChar(MAX_MESSAGE_LENGTH), mensaje)
                .query(`
                    UPDATE dbo.admisiones
                    SET estado = 'revision_documentos',
                        mensaje_actual = @mensaje,
                        fecha_actualizacion = SYSDATETIME()
                    WHERE id = @id
                `);
            await writeHistory(transaction, application.id, 'revision_documentos', mensaje);
            await transaction.commit();
            persisted = true;
        } catch (error) {
            await transaction.rollback();
            throw error;
        }

        const mensaje = 'Recibimos los documentos corregidos. Registro y Control Académico revisará nuevamente la solicitud.';
        const notificaciones = await notify(application, 'Revisión de documentos', mensaje);
        return res.json({ ok: true, mensaje, notificaciones });
    } catch (error) {
        if (!persisted) await cleanUpAfterFailure(files);
        return sendError(res, error, 'recibiendo documentos corregidos');
    }
}

export async function listarSolicitudesRegistro(req, res) {
    try {
        const pool = await getDBConnection();
        const result = await pool.request().query(`
            SELECT TOP (200)
                a.id, a.codigo, a.solicitante_nombre, a.correo, a.estado,
                a.mensaje_actual, a.fecha_creacion, a.fecha_actualizacion,
                a.cantidad_estudiantes,
                (SELECT COUNT(*) FROM dbo.admisiones_documentos d
                 WHERE d.admision_id = a.id AND d.vigente = 1
                   AND d.estado_revision = 'pendiente') AS documentos_por_revisar,
                (SELECT COUNT(*) FROM dbo.admisiones_documentos d
                 WHERE d.admision_id = a.id AND d.vigente = 1
                   AND d.estado_revision = 'corregir') AS documentos_por_corregir
            FROM dbo.admisiones a
            ORDER BY
                CASE WHEN a.estado IN ('revision_documentos', 'documentos_pendientes') THEN 0 ELSE 1 END,
                a.fecha_creacion DESC
        `);
        return res.json({ ok: true, solicitudes: result.recordset });
    } catch (error) {
        return sendError(res, error, 'listando solicitudes para Registro');
    }
}

export async function detalleSolicitudRegistro(req, res) {
    const id = positiveInteger(req.params.id);
    if (!id) return res.status(400).json({ ok: false, mensaje: 'El identificador de solicitud no es válido.' });

    try {
        const pool = await getDBConnection();
        const applicationResult = await pool.request()
            .input('id', sql.Int, id)
            .query(`
                SELECT id, codigo, solicitante_nombre, solicitante_nacionalidad,
                       tipo_documento, numero_documento, parentesco, telefono, whatsapp,
                       correo, estado, mensaje_actual, fecha_creacion, fecha_actualizacion
                FROM dbo.admisiones
                WHERE id = @id
            `);
        const application = applicationResult.recordset[0];
        if (!application) return res.status(404).json({ ok: false, mensaje: 'La solicitud no existe.' });

        const [students, documents] = await Promise.all([
            pool.request().input('id', sql.Int, id).query(`
                SELECT id, numero, nombre, apellidos, grado_solicitado,
                       colegio_procedencia, fecha_nacimiento, nacionalidad,
                       estudio_previo, grado_previo, anio_previo,
                       modalidad_tecnica, modalidad_previa
                FROM dbo.admisiones_estudiantes
                WHERE admision_id = @id
                ORDER BY numero
            `),
            pool.request().input('id', sql.Int, id).query(`
                SELECT d.id, d.numero_estudiante, d.tipo_documento, d.nombre_original,
                       d.mime_type, d.tamano_bytes, d.version, d.estado_revision,
                       d.observacion, d.fecha_carga,
                       u.nombre AS revisor
                FROM dbo.admisiones_documentos d
                LEFT JOIN dbo.usuarios u ON u.id = d.revisado_por
                WHERE d.admision_id = @id AND d.vigente = 1
                ORDER BY d.numero_estudiante, d.tipo_documento
            `)
        ]);

        return res.json({
            ok: true,
            solicitud: {
                ...application,
                estudiantes: students.recordset.map((student) => ({
                    ...student,
                    grado_label: GRADE_LABELS[student.grado_solicitado] || student.grado_solicitado,
                    grado_previo_label: GRADE_LABELS[student.grado_previo] || null,
                    modalidad_tecnica_label: TECHNICAL_MODALITIES[student.modalidad_tecnica] || null,
                    modalidad_previa_label: TECHNICAL_MODALITIES[student.modalidad_previa] || null,
                    estudio_previo: Boolean(student.estudio_previo)
                })),
                documentos: documents.recordset.map((document) => ({
                    ...document,
                    etiqueta: labelForDocument(document.tipo_documento)
                }))
            }
        });
    } catch (error) {
        return sendError(res, error, 'consultando el detalle de una admisión');
    }
}

export async function descargarDocumento(req, res) {
    const admisionId = positiveInteger(req.params.id);
    const documentoId = positiveInteger(req.params.documentoId);
    if (!admisionId || !documentoId) {
        return res.status(400).json({ ok: false, mensaje: 'El identificador del documento no es válido.' });
    }

    try {
        const pool = await getDBConnection();
        const result = await pool.request()
            .input('id', sql.Int, admisionId)
            .input('documento_id', sql.Int, documentoId)
            .query(`
                SELECT storage_key, nombre_original, mime_type
                FROM dbo.admisiones_documentos
                WHERE admision_id = @id AND id = @documento_id AND vigente = 1
            `);
        const document = result.recordset[0];
        if (!document) return res.status(404).json({ ok: false, mensaje: 'El documento no existe.' });

        const filename = path.basename(document.storage_key);
        if (!/^[\da-f-]{36}\.(pdf|jpg|jpeg|png|webp)$/i.test(filename)) {
            throw new Error('La clave privada de almacenamiento de un documento no es válida.');
        }
        const fullPath = path.join(admissionStorageDirectory, filename);
        await fs.access(fullPath);
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.type(document.mime_type);
        const encodedFilename = encodeURIComponent(normalizeOriginalName(document.nombre_original))
            .replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
        res.setHeader(
            'Content-Disposition',
            `inline; filename="document"; filename*=UTF-8''${encodedFilename}`
        );
        return res.sendFile(fullPath, { dotfiles: 'allow' }, (error) => {
            if (!error) return;
            if (res.headersSent) {
                console.error('Falló la lectura del documento de admisión después de iniciar la respuesta:', error);
                res.destroy(error);
                return;
            }
            if (error.code === 'ENOENT') {
                return res.status(404).json({ ok: false, mensaje: 'El archivo no está disponible.' });
            }
            return sendError(res, error, 'descargando un documento de admisión');
        });
    } catch (error) {
        if (error.code === 'ENOENT') {
            console.error('No se encontró el archivo privado de admisión solicitado:', error);
            return res.status(404).json({ ok: false, mensaje: 'El archivo no está disponible.' });
        }
        return sendError(res, error, 'descargando un documento de admisión');
    }
}

export async function revisarSolicitud(req, res) {
    const id = positiveInteger(req.params.id);
    if (!id) return res.status(400).json({ ok: false, mensaje: 'El identificador de solicitud no es válido.' });

    const { accion, observacion, documentos } = req.body || {};
    const validActions = new Set(['guardar_revision', 'solicitar_correccion', 'autorizar_evaluacion', 'declinar']);
    if (!validActions.has(accion)) {
        return res.status(400).json({ ok: false, mensaje: 'Selecciona una acción de revisión válida.' });
    }
    if (!Array.isArray(documentos) || documentos.length > 102) {
        return res.status(400).json({ ok: false, mensaje: 'La revisión de documentos no tiene un formato válido.' });
    }
    if (documentos.some((document) =>
        !document || !Number.isInteger(Number(document.id)) ||
        !['correcto', 'corregir'].includes(document.decision) ||
        (document.decision === 'corregir' &&
            (typeof document.observacion !== 'string' || !document.observacion.trim()))
    )) {
        return res.status(400).json({ ok: false, mensaje: 'Cada documento que requiere corrección debe incluir una observación.' });
    }
    if (observacion !== undefined && (
        typeof observacion !== 'string' || observacion.trim().length > MAX_OBSERVATION_LENGTH
    )) {
        return res.status(400).json({ ok: false, mensaje: 'La observación no debe exceder 1000 caracteres.' });
    }
    if (accion === 'declinar' && !observacion?.trim()) {
        return res.status(400).json({ ok: false, mensaje: 'Indica el motivo por el que se declina la solicitud.' });
    }
    if (accion === 'solicitar_correccion' && !documentos.some((document) => document.decision === 'corregir')) {
        return res.status(400).json({ ok: false, mensaje: 'Marca al menos un documento e indica por qué debe volver a cargarse.' });
    }

    let transaction;
    let application;
    let nextState;
    let message;
    try {
        const pool = await getDBConnection();
        transaction = new sql.Transaction(pool);
        await transaction.begin();
        const result = await new sql.Request(transaction)
            .input('id', sql.Int, id)
            .query(`
                SELECT id, codigo, correo, whatsapp, estado
                FROM dbo.admisiones WITH (UPDLOCK, ROWLOCK)
                WHERE id = @id
            `);
        application = result.recordset[0];
        if (!application) throw new AdmissionValidationError('La solicitud no existe.', 404);
        if (['declinada', 'evaluacion_autorizada'].includes(application.estado)) {
            throw new AdmissionValidationError('Esta solicitud ya no está disponible para revisión documental.', 409);
        }

        for (const document of documentos) {
            const update = await new sql.Request(transaction)
                .input('documento_id', sql.Int, Number(document.id))
                .input('admision_id', sql.Int, id)
                .input('estado_revision', sql.NVarChar(20), document.decision)
                .input('observacion', sql.NVarChar(MAX_OBSERVATION_LENGTH), document.decision === 'correcto'
                    ? null
                    : document.observacion.trim())
                .input('revisado_por', sql.Int, req.session.usuario.id)
                .query(`
                    UPDATE dbo.admisiones_documentos
                    SET estado_revision = @estado_revision,
                        observacion = @observacion,
                        revisado_por = @revisado_por,
                        fecha_revision = SYSDATETIME()
                    WHERE id = @documento_id
                      AND admision_id = @admision_id
                      AND vigente = 1
                `);
            if (!update.rowsAffected[0]) {
                throw new AdmissionValidationError('Uno de los documentos no pertenece a esta solicitud o ya fue reemplazado.', 409);
            }
        }

        if (accion === 'autorizar_evaluacion') {
            const pending = await new sql.Request(transaction)
                .input('id', sql.Int, id)
                .query(`
                    SELECT COUNT(*) AS pendientes
                    FROM dbo.admisiones_documentos
                    WHERE admision_id = @id AND vigente = 1 AND estado_revision <> 'correcto'
                `);
            if (pending.recordset[0].pendientes) {
                throw new AdmissionValidationError('Revisa como correcto cada documento antes de autorizar la evaluación.', 409);
            }
            nextState = 'evaluacion_autorizada';
            message = 'La documentación fue revisada y la evaluación fue autorizada. El área de Psicología informará la fecha.';
        } else if (accion === 'solicitar_correccion') {
            const pending = await new sql.Request(transaction)
                .input('id', sql.Int, id)
                .query(`
                    SELECT COUNT(*) AS pendientes
                    FROM dbo.admisiones_documentos
                    WHERE admision_id = @id AND vigente = 1 AND estado_revision = 'corregir'
                `);
            if (!pending.recordset[0].pendientes) {
                throw new AdmissionValidationError('Marca los documentos que el solicitante debe volver a cargar.', 409);
            }
            nextState = 'documentos_pendientes';
            message = 'Registro encontró documentos incorrectos o ilegibles. Consulta las observaciones y vuelve a cargar únicamente los documentos indicados.';
        } else if (accion === 'declinar') {
            nextState = 'declinada';
            message = `La solicitud fue declinada por Registro y Control Académico. Motivo: ${observacion.trim()}`;
        } else {
            const counts = await new sql.Request(transaction)
                .input('id', sql.Int, id)
                .query(`
                    SELECT
                        SUM(CASE WHEN estado_revision = 'correcto' THEN 0 ELSE 1 END) AS pendientes,
                        SUM(CASE WHEN estado_revision = 'corregir' THEN 1 ELSE 0 END) AS correcciones
                    FROM dbo.admisiones_documentos
                    WHERE admision_id = @id AND vigente = 1
                `);
            const summary = counts.recordset[0];
            if (summary.correcciones > 0) {
                nextState = 'documentos_pendientes';
                message = 'Registro encontró documentos que deben volver a cargarse. Consulta las observaciones y vuelve a cargar los documentos indicados.';
            } else if (summary.pendientes === 0) {
                nextState = 'documentacion_revisada';
                message = 'La documentación fue revisada correctamente. Registro y Control Académico autorizará la evaluación.';
            } else {
                nextState = 'revision_documentos';
                message = 'Registro y Control Académico continúa revisando la documentación.';
            }
        }

        await new sql.Request(transaction)
            .input('id', sql.Int, id)
            .input('estado', sql.NVarChar(40), nextState)
            .input('mensaje', sql.NVarChar(MAX_MESSAGE_LENGTH), message)
            .query(`
                UPDATE dbo.admisiones
                SET estado = @estado,
                    mensaje_actual = @mensaje,
                    fecha_actualizacion = SYSDATETIME()
                WHERE id = @id
            `);
        await writeHistory(transaction, id, nextState, message, req.session.usuario.id);
        await transaction.commit();
    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error('No se pudo revertir la revisión de admisión:', rollbackError);
            }
        }
        return sendError(res, error, 'revisando una solicitud de admisión');
    }

    const notificaciones = await notify(application, nextState, message);
    return res.json({ ok: true, estado: nextState, mensaje: message, notificaciones });
}

export function validarEncargadoRegistro(req, res, next) {
    if (req.session?.usuario?.puesto !== 'encargado') {
        return res.status(403).json({
            ok: false,
            mensaje: 'El dashboard de admisiones está disponible para el Encargado de Registro y Control Académico.'
        });
    }
    return next();
}

export function validarCargaDocumentos(error, req, res, next) {
    if (!error) return next();
    const files = req.files || [];
    cleanUpAfterFailure(files);
    if (error instanceof multer.MulterError) {
        const mensaje = error.code === 'LIMIT_FILE_SIZE'
            ? 'Cada documento debe pesar 5 MB o menos.'
            : 'La carga excede los límites permitidos.';
        return res.status(400).json({ ok: false, mensaje });
    }
    if (error.code === 'LIMIT_TOTAL_SIZE') {
        return res.status(413).json({
            ok: false,
            mensaje: 'La carga completa excede el límite. Reduce el tamaño total de los documentos e inténtalo nuevamente.'
        });
    }
    if (error instanceof AdmissionValidationError) {
        return res.status(error.status).json({ ok: false, mensaje: error.message });
    }
    if (error.message?.startsWith('Formato de documento no permitido')) {
        return res.status(400).json({ ok: false, mensaje: error.message });
    }
    console.error('Error recibiendo archivos de admisión:', error);
    return res.status(500).json({ ok: false, mensaje: 'No se pudieron recibir los documentos. Inténtalo más tarde.' });
}
