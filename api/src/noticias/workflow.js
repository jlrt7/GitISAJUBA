export function prepararSolicitudPublicacion(solicitada) {
    return {
        publicado: false,
        estado_autorizacion: solicitada ? 'pendiente' : 'borrador'
    };
}

export function prepararDecisionAutorizacion(decision) {
    if (decision === 'aprobar') {
        return { publicado: true, estado_autorizacion: 'aprobada' };
    }
    if (decision === 'rechazar') {
        return { publicado: false, estado_autorizacion: 'rechazada' };
    }
    return null;
}
