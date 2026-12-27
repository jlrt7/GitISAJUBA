export const GRADE_LABELS = Object.freeze({
    PK: 'Prekínder',
    KD: 'Kinder',
    PP: 'Preprimario',
    '1P': '1ro de Primaria',
    '2P': '2do de Primaria',
    '3P': '3ro de Primaria',
    '4P': '4to de Primaria',
    '5P': '5to de Primaria',
    '6P': '6to de Primaria',
    '1S': '1ro de Secundaria',
    '2S': '2do de Secundaria',
    '3S': '3ro de Secundaria',
    '4S': '4to de Secundaria',
    '5S': '5to de Secundaria',
    '6S': '6to de Secundaria',
    '4T': '4to Técnico Profesional',
    '5T': '5to Técnico Profesional',
    '6T': '6to Técnico Profesional'
});

export const TECHNICAL_MODALITIES = Object.freeze({
    multimedia_comunicacion_visual: 'Multimedia y Comunicación Visual',
    produccion_audiovisual_escenografia: 'Producción Audiovisual y Escenografía'
});

const STUDENT_DOCUMENTS = [
    'acta_nacimiento',
    'boletin_notas',
    'carta_conducta',
    'carta_pago',
    'titulo_tecnico_previo'
];

export class AdmissionValidationError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.name = 'AdmissionValidationError';
        this.status = status;
    }
}

function requiredText(value, label, maxLength) {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
        throw new AdmissionValidationError(`${label} es obligatorio y no debe exceder ${maxLength} caracteres.`);
    }
    return value.trim();
}

function validDate(value) {
    return typeof value === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
        new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
}

function parseStudents(rawValue, expectedCount, sameNationality, commonNationality) {
    let students;
    try {
        students = JSON.parse(rawValue);
    } catch {
        throw new AdmissionValidationError('La información de los estudiantes no tiene un formato válido.');
    }

    if (!Array.isArray(students) || students.length !== expectedCount) {
        throw new AdmissionValidationError('La cantidad de estudiantes no coincide con los datos enviados.');
    }

    const currentYear = new Date().getFullYear();
    return students.map((student, index) => {
        const number = index + 1;
        if (!student || typeof student !== 'object') {
            throw new AdmissionValidationError(`Los datos del estudiante ${number} no son válidos.`);
        }

        const grado = requiredText(student.grado, `El grado del estudiante ${number}`, 10);
        if (!Object.hasOwn(GRADE_LABELS, grado)) {
            throw new AdmissionValidationError(`Selecciona un grado válido para el estudiante ${number}.`);
        }

        const estudioPrevio = student.estudio_previo === 'si';
        const gradoPrevio = estudioPrevio
            ? requiredText(student.grado_previo, `El grado que cursó el estudiante ${number}`, 10)
            : null;
        const anioPrevio = estudioPrevio ? Number(student.anio_previo) : null;

        if (gradoPrevio && !Object.hasOwn(GRADE_LABELS, gradoPrevio)) {
            throw new AdmissionValidationError(`Selecciona el grado que cursó el estudiante ${number} en el centro.`);
        }
        if (
            estudioPrevio &&
            (!Number.isInteger(anioPrevio) || anioPrevio < 1950 || anioPrevio > currentYear)
        ) {
            throw new AdmissionValidationError(`Indica un año válido de estudios previos para el estudiante ${number}.`);
        }
        if (!estudioPrevio && (student.grado_previo || student.anio_previo)) {
            throw new AdmissionValidationError(`No incluyas grado ni año previo si el estudiante ${number} no estudió en el centro.`);
        }

        const modalidadTecnica = student.modalidad_tecnica || null;
        const modalidadPrevia = student.modalidad_previa || null;
        if (grado.endsWith('T')) {
            if (!Object.hasOwn(TECHNICAL_MODALITIES, modalidadTecnica)) {
                throw new AdmissionValidationError(`Selecciona una modalidad técnico profesional válida para el estudiante ${number}.`);
            }
            if (grado !== '4T' && modalidadPrevia !== modalidadTecnica) {
                throw new AdmissionValidationError(
                    `Para solicitar ${GRADE_LABELS[grado]}, el estudiante ${number} debe proceder del mismo título profesional.`
                );
            }
            if (grado === '4T' && modalidadPrevia) {
                throw new AdmissionValidationError(`No se debe indicar un título profesional previo para el estudiante ${number} que solicita 4to Técnico.`);
            }
        } else if (modalidadTecnica || modalidadPrevia) {
            throw new AdmissionValidationError(`No se debe indicar modalidad técnica para el grado del estudiante ${number}.`);
        }

        const nationality = sameNationality
            ? commonNationality
            : requiredText(student.nacionalidad, `La nacionalidad del estudiante ${number}`, 80);

        return {
            numero: number,
            nombre: requiredText(student.nombre, `El nombre del estudiante ${number}`, 100),
            apellidos: requiredText(student.apellidos, `Los apellidos del estudiante ${number}`, 120),
            grado,
            colegio: requiredText(student.colegio, `El colegio de procedencia del estudiante ${number}`, 160),
            fechaNacimiento: validDate(student.fecha_nacimiento)
                ? student.fecha_nacimiento
                : (() => { throw new AdmissionValidationError(`La fecha de nacimiento del estudiante ${number} no es válida.`); })(),
            nacionalidad: nationality,
            estudioPrevio,
            gradoPrevio,
            anioPrevio,
            modalidadTecnica,
            modalidadPrevia
        };
    });
}

function expectedDocumentFields(students) {
    const fields = new Set(['documento_padres', 'documento_financiero']);
    for (const student of students) {
        const documentTypes = student.grado === '5T' || student.grado === '6T'
            ? STUDENT_DOCUMENTS
            : STUDENT_DOCUMENTS.filter((type) => type !== 'titulo_tecnico_previo');
        for (const documentType of documentTypes) {
            fields.add(`estudiantes[${student.numero}][${documentType}]`);
        }
    }
    return fields;
}

export function validateAdmissionPayload(body, files) {
    const count = Number(body.cantidad_estudiantes);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
        throw new AdmissionValidationError('La solicitud debe incluir entre 1 y 20 estudiantes.');
    }

    const sameNationality = body.misma_nacionalidad === 'si';
    if (!sameNationality && body.misma_nacionalidad !== 'no') {
        throw new AdmissionValidationError('Indica si los estudiantes tienen la misma nacionalidad.');
    }
    const commonNationality = sameNationality
        ? requiredText(body.nacionalidad_comun, 'La nacionalidad común', 80)
        : null;
    const students = parseStudents(
        body.estudiantes_json,
        count,
        sameNationality,
        commonNationality
    );

    const tipoDocumento = requiredText(body.tipo_documento, 'El tipo de documento', 20);
    if (!['cedula', 'pasaporte'].includes(tipoDocumento)) {
        throw new AdmissionValidationError('Selecciona cédula o pasaporte como tipo de documento.');
    }

    const email = requiredText(body.email, 'El correo electrónico', 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new AdmissionValidationError('El correo electrónico no tiene un formato válido.');
    }

    const whatsapp = requiredText(body.whatsapp, 'El número de WhatsApp', 20).replace(/\s/g, '');
    if (!/^\+[1-9]\d{7,14}$/.test(whatsapp)) {
        throw new AdmissionValidationError('Escribe WhatsApp con código de país, por ejemplo +18090000000.');
    }

    const expectedFields = expectedDocumentFields(students);
    const actualFields = new Set(files.map((file) => file.fieldname));
    if (
        files.length !== expectedFields.size ||
        actualFields.size !== files.length ||
        [...expectedFields].some((field) => !actualFields.has(field))
    ) {
        throw new AdmissionValidationError('Faltan documentos requeridos o se enviaron documentos duplicados.');
    }

    return {
        solicitante: {
            nombre: requiredText(body.solicitante_nombre, 'El nombre del solicitante', 200),
            nacionalidad: requiredText(body.solicitante_nacionalidad, 'La nacionalidad del solicitante', 80),
            tipoDocumento,
            numeroDocumento: requiredText(body.numero_documento, 'El número de documento', 50),
            parentesco: requiredText(body.parentesco, 'El parentesco', 40),
            telefono: requiredText(body.telefono, 'El teléfono', 30),
            whatsapp,
            correo: email
        },
        cantidad: count,
        mismaNacionalidad: sameNationality,
        nacionalidadComun: commonNationality,
        estudiantes: students
    };
}

export function labelForDocument(type) {
    return {
        documento_padres: 'Cédula o pasaporte del padre, madre o tutor',
        documento_financiero: 'Carta de trabajo o estado financiero',
        acta_nacimiento: 'Acta de nacimiento',
        boletin_notas: 'Boletín de notas',
        carta_conducta: 'Carta de conducta',
        carta_pago: 'Carta de pago',
        titulo_tecnico_previo: 'Constancia del título técnico profesional de procedencia'
    }[type] || type;
}
