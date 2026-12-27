import test from 'node:test';
import assert from 'node:assert/strict';
import {
    AdmissionValidationError,
    validateAdmissionPayload
} from '../src/admissions/validation.js';

function makePayload({
    grade = '1P',
    study = 'no',
    modality = '',
    previousModality = '',
    commonNationality = 'Dominicana'
} = {}) {
    const student = {
        nombre: 'Ana',
        apellidos: 'Pérez Díaz',
        grado: grade,
        colegio: 'Centro anterior',
        fecha_nacimiento: '2017-05-04',
        nacionalidad: commonNationality,
        estudio_previo: study,
        grado_previo: study === 'si' ? '2P' : '',
        anio_previo: study === 'si' ? '2024' : '',
        modalidad_tecnica: modality,
        modalidad_previa: previousModality
    };
    const documentTypes = ['acta_nacimiento', 'boletin_notas', 'carta_conducta', 'carta_pago'];
    if (['5T', '6T'].includes(grade)) documentTypes.push('titulo_tecnico_previo');

    return {
        body: {
            solicitante_nombre: 'María Pérez',
            solicitante_nacionalidad: 'Dominicana',
            tipo_documento: 'cedula',
            numero_documento: '00100000000',
            parentesco: 'Madre',
            telefono: '809-000-0000',
            whatsapp: '+18090000000',
            email: 'familia@example.com',
            cantidad_estudiantes: '1',
            misma_nacionalidad: 'si',
            nacionalidad_comun: commonNationality,
            estudiantes_json: JSON.stringify([student])
        },
        files: [
            { fieldname: 'documento_padres' },
            { fieldname: 'documento_financiero' },
            ...documentTypes.map((type) => ({ fieldname: `estudiantes[1][${type}]` }))
        ]
    };
}

test('valida una solicitud regular y conserva los datos de estudios previos', () => {
    const payload = makePayload({ study: 'si' });
    const result = validateAdmissionPayload(payload.body, payload.files);

    assert.equal(result.estudiantes[0].estudioPrevio, true);
    assert.equal(result.estudiantes[0].gradoPrevio, '2P');
    assert.equal(result.estudiantes[0].anioPrevio, 2024);
});

test('acepta 4to Técnico solo en las modalidades permitidas', () => {
    const payload = makePayload({
        grade: '4T',
        modality: 'multimedia_comunicacion_visual'
    });

    assert.equal(validateAdmissionPayload(payload.body, payload.files).estudiantes[0].grado, '4T');
});

test('exige el mismo título profesional y una constancia para 5to o 6to Técnico', () => {
    const valid = makePayload({
        grade: '5T',
        modality: 'produccion_audiovisual_escenografia',
        previousModality: 'produccion_audiovisual_escenografia'
    });
    assert.equal(validateAdmissionPayload(valid.body, valid.files).estudiantes[0].modalidadPrevia,
        'produccion_audiovisual_escenografia');

    const invalid = makePayload({
        grade: '6T',
        modality: 'multimedia_comunicacion_visual',
        previousModality: 'produccion_audiovisual_escenografia'
    });
    assert.throws(
        () => validateAdmissionPayload(invalid.body, invalid.files),
        AdmissionValidationError
    );
});

test('rechaza documentos faltantes y un WhatsApp que no esté en formato internacional', () => {
    const missingDocument = makePayload();
    missingDocument.files.pop();
    assert.throws(
        () => validateAdmissionPayload(missingDocument.body, missingDocument.files),
        /Faltan documentos/
    );

    const invalidPhone = makePayload();
    invalidPhone.body.whatsapp = '809-000-0000';
    assert.throws(
        () => validateAdmissionPayload(invalidPhone.body, invalidPhone.files),
        /código de país/
    );
});
