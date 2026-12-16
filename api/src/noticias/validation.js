const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const URL_ASSETS_RE = /^\/assets\/[a-zA-Z0-9._/-]+$/;

function isValidDate(value) {
    if (typeof value !== 'string' || !FECHA_RE.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidImageUrl(value) {
    if (!value) return true;
    if (typeof value !== 'string' || value.length > 500) return false;
    if (
        URL_ASSETS_RE.test(value) &&
        value.split('/').pop() &&
        !value.split('/').includes('..')
    ) return true;

    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
        return false;
    }
}

function leerImagenes(data) {
    if (data.imagenes_url === undefined) {
        const imagenUrl = typeof data.imagen_url === 'string' ? data.imagen_url.trim() : '';
        return { imagenes: imagenUrl ? [imagenUrl] : [] };
    }

    let imagenes = data.imagenes_url;
    if (typeof imagenes === 'string') {
        try {
            imagenes = JSON.parse(imagenes);
        } catch {
            return { error: 'La lista de imágenes no es válida.' };
        }
    }
    if (!Array.isArray(imagenes) || imagenes.length > 5) {
        return { error: 'Una noticia puede tener un máximo de 5 imágenes.' };
    }
    if (imagenes.some((imagen) => typeof imagen !== 'string' || !isValidImageUrl(imagen.trim()))) {
        return { error: 'Cada imagen debe ser una ruta de /assets/ o una URL HTTPS válida.' };
    }
    return { imagenes: imagenes.map((imagen) => imagen.trim()).filter(Boolean) };
}

export function validarNoticia(body = {}) {
    const data = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    const titulo = typeof data.titulo === 'string' ? data.titulo.trim() : '';
    const categoria = typeof data.categoria === 'string' ? data.categoria.trim() : '';
    const resumen = typeof data.resumen === 'string' ? data.resumen.trim() : '';
    const contenido = typeof data.contenido === 'string' ? data.contenido.trim() : '';
    const imagenUrl = typeof data.imagen_url === 'string' ? data.imagen_url.trim() : '';
    const imagenesResultado = leerImagenes(data);
    const fechaPublicacion = data.fecha_publicacion;
    const publicado = data.publicado === 'true'
        ? true
        : data.publicado === 'false'
            ? false
            : data.publicado === undefined
                ? false
                : data.publicado;

    if (!titulo || titulo.length > 180) {
        return { error: 'El título es obligatorio y no debe exceder 180 caracteres.' };
    }
    if (!categoria || categoria.length > 80) {
        return { error: 'La categoría es obligatoria y no debe exceder 80 caracteres.' };
    }
    if (!resumen || resumen.length > 500) {
        return { error: 'El resumen es obligatorio y no debe exceder 500 caracteres.' };
    }
    if (!contenido || contenido.length > 15000) {
        return { error: 'El contenido es obligatorio y no debe exceder 15,000 caracteres.' };
    }
    if (data.imagen_url !== undefined && data.imagen_url !== null && typeof data.imagen_url !== 'string') {
        return { error: 'La imagen debe ser una ruta de /assets/ o una URL HTTPS válida.' };
    }
    if (imagenesResultado.error) return { error: imagenesResultado.error };
    if (!isValidDate(fechaPublicacion)) {
        return { error: 'Selecciona una fecha de publicación válida.' };
    }
    if (!isValidImageUrl(imagenUrl)) {
        return { error: 'La imagen debe ser una ruta de /assets/ o una URL HTTPS válida.' };
    }
    if (typeof publicado !== 'boolean') {
        return { error: 'El estado de publicación no es válido.' };
    }

    return {
        value: {
            titulo,
            categoria,
            resumen,
            contenido,
            imagen_url: imagenesResultado.imagenes[0] || imagenUrl || null,
            imagenes: imagenesResultado.imagenes,
            fecha_publicacion: fechaPublicacion,
            publicado
        }
    };
}
