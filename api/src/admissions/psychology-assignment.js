export const PSYCHOLOGY_POSITIONS = Object.freeze({
    secundario_1er_ciclo: Object.freeze(['1S', '2S', '3S']),
    secundario_2do_ciclo: Object.freeze(['4S', '5S', '6S']),
    nivel_primario: Object.freeze(['1P', '2P', '3P', '4P', '5P', '6P']),
    nivel_inicial: Object.freeze(['PK', 'KD', 'PP']),
    nivel_tecnico_profesional: Object.freeze(['4T', '5T', '6T'])
});

export const PSYCHOLOGY_POSITION_LABELS = Object.freeze({
    secundario_1er_ciclo: 'Secundario 1er ciclo',
    secundario_2do_ciclo: 'Secundario 2do ciclo',
    nivel_primario: 'Nivel primario',
    nivel_inicial: 'Nivel inicial',
    nivel_tecnico_profesional: 'Nivel técnico profesional'
});

export function gradesForPsychologyPosition(position) {
    return PSYCHOLOGY_POSITIONS[position] || null;
}

export function validatePsychologyEvaluation({ fecha, hora, resultado, recomendacion }) {
    if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return { error: 'Selecciona una fecha válida para la evaluación.' };
    }

    const [year, month, day] = fecha.split('-').map(Number);
    const parsedDate = new Date(Date.UTC(year, month - 1, day));
    if (
        parsedDate.getUTCFullYear() !== year ||
        parsedDate.getUTCMonth() !== month - 1 ||
        parsedDate.getUTCDate() !== day
    ) {
        return { error: 'Selecciona una fecha válida para la evaluación.' };
    }
    if (typeof hora !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) {
        return { error: 'Selecciona una hora válida para la evaluación.' };
    }
    if (resultado !== undefined && resultado !== null && typeof resultado !== 'string') {
        return { error: 'El resultado de la evaluación no es válido.' };
    }
    if (recomendacion !== undefined && recomendacion !== null && typeof recomendacion !== 'string') {
        return { error: 'La recomendación no es válida.' };
    }

    const cleanResult = resultado?.trim() || null;
    const cleanRecommendation = recomendacion?.trim() || null;
    if (cleanResult?.length > 2000) {
        return { error: 'El resultado no debe exceder 2,000 caracteres.' };
    }
    if (cleanRecommendation?.length > 2000) {
        return { error: 'La recomendación no debe exceder 2,000 caracteres.' };
    }

    return {
        value: {
            fecha,
            hora,
            resultado: cleanResult,
            recomendacion: cleanRecommendation
        }
    };
}
