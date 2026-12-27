import test from 'node:test';
import assert from 'node:assert/strict';
import {
    PSYCHOLOGY_POSITIONS,
    gradesForPsychologyPosition,
    validatePsychologyEvaluation
} from '../src/admissions/psychology-assignment.js';

test('asigna cada grado de admisión a un único puesto de Psicología', () => {
    const assignedGrades = Object.values(PSYCHOLOGY_POSITIONS).flat();
    const admissionGrades = [
        'PK', 'KD', 'PP',
        '1P', '2P', '3P', '4P', '5P', '6P',
        '1S', '2S', '3S', '4S', '5S', '6S',
        '4T', '5T', '6T'
    ];
    assert.equal(new Set(assignedGrades).size, assignedGrades.length);
    assert.deepEqual(assignedGrades.sort(), admissionGrades.sort());
    assert.deepEqual(gradesForPsychologyPosition('nivel_inicial'), ['PK', 'KD', 'PP']);
    assert.deepEqual(gradesForPsychologyPosition('nivel_primario'), ['1P', '2P', '3P', '4P', '5P', '6P']);
    assert.deepEqual(gradesForPsychologyPosition('secundario_1er_ciclo'), ['1S', '2S', '3S']);
    assert.deepEqual(gradesForPsychologyPosition('secundario_2do_ciclo'), ['4S', '5S', '6S']);
    assert.deepEqual(gradesForPsychologyPosition('nivel_tecnico_profesional'), ['4T', '5T', '6T']);
    assert.equal(gradesForPsychologyPosition('otro'), null);
});

test('valida fecha, hora y contenido de una evaluación psicológica', () => {
    assert.deepEqual(
        validatePsychologyEvaluation({
            fecha: '2024-02-29',
            hora: '08:30',
            resultado: '  Entrevista realizada.  ',
            recomendacion: '  Continuar el proceso.  '
        }),
        {
            value: {
                fecha: '2024-02-29',
                hora: '08:30',
                resultado: 'Entrevista realizada.',
                recomendacion: 'Continuar el proceso.'
            }
        }
    );
    assert.deepEqual(
        validatePsychologyEvaluation({
            fecha: '2025-02-29',
            hora: '08:30',
            resultado: '',
            recomendacion: ''
        }),
        { error: 'Selecciona una fecha válida para la evaluación.' }
    );
    assert.deepEqual(
        validatePsychologyEvaluation({
            fecha: '2025-02-28',
            hora: '24:00',
            resultado: '',
            recomendacion: ''
        }),
        { error: 'Selecciona una hora válida para la evaluación.' }
    );
});

test('rechaza resultados y recomendaciones demasiado largos', () => {
    const base = { fecha: '2025-02-28', hora: '08:30', recomendacion: '' };
    assert.deepEqual(
        validatePsychologyEvaluation({ ...base, resultado: 'x'.repeat(2001) }),
        { error: 'El resultado no debe exceder 2,000 caracteres.' }
    );
    assert.deepEqual(
        validatePsychologyEvaluation({ ...base, resultado: '', recomendacion: 'x'.repeat(2001) }),
        { error: 'La recomendación no debe exceder 2,000 caracteres.' }
    );
});
