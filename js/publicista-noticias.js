document.addEventListener('DOMContentLoaded', async () => {
    const state = { noticias: [] };
    const noticiaModal = document.getElementById('noticiaModal');
    const noticiaForm = document.getElementById('noticiaForm');
    const imagenArchivo = document.getElementById('noticiaArchivo');
    const imagenCantidad = document.getElementById('noticiaCantidadImagenes');
    const imagenEnlace = document.getElementById('noticiaImagen');
    const imagenesPreview = document.getElementById('noticiaImagenesPreview');
    let previewObjectUrls = [];
    let imagenesActuales = [];

    const api = async (url, options = {}) => {
        const response = await fetch(url, { credentials: 'include', ...options });
        const data = await response.json();
        if (!response.ok) throw new Error(data.mensaje || 'No se pudo completar la operación');
        return data;
    };

    const mostrarMensaje = (texto, error = false) => {
        const elemento = document.getElementById('noticiasMensaje');
        elemento.textContent = texto;
        elemento.className = `admin-message ${error ? 'error' : 'success'}`;
    };

    const fechaLocal = () => {
        const hoy = new Date();
        hoy.setMinutes(hoy.getMinutes() - hoy.getTimezoneOffset());
        return hoy.toISOString().slice(0, 10);
    };

    const limpiarVistaPrevia = () => {
        previewObjectUrls.forEach((url) => URL.revokeObjectURL(url));
        previewObjectUrls = [];
        imagenesPreview.replaceChildren();
        imagenesPreview.hidden = true;
    };

    const mostrarVistasPrevia = (imagenes, archivos = false) => {
        limpiarVistaPrevia();
        imagenes.forEach((imagen) => {
            const url = archivos ? URL.createObjectURL(imagen) : imagen;
            if (!archivos && !esImagenNoticiaSegura(url)) return;
            if (archivos) previewObjectUrls.push(url);
            const preview = document.createElement('img');
            preview.src = url;
            preview.alt = 'Vista previa de imagen';
            imagenesPreview.append(preview);
        });
        imagenesPreview.hidden = imagenesPreview.childElementCount === 0;
    };

    const renderNoticias = () => {
        const body = document.getElementById('noticiasBody');
        body.innerHTML = state.noticias.map((noticia) => {
            const fecha = new Date(`${noticia.fecha_publicacion}T00:00:00Z`);
            const programada = noticia.estado_autorizacion === 'aprobada' && noticia.fecha_publicacion > fechaLocal();
            const estados = {
                pendiente: ['Pendiente de autorización', 'inactive'],
                aprobada: [programada ? 'Aprobada - programada' : 'Publicada', 'active'],
                rechazada: ['Rechazada', 'inactive'],
                borrador: ['Borrador', 'inactive']
            };
            const [estado, estadoClase] = estados[noticia.estado_autorizacion] || estados.borrador;
            return `
                <tr>
                    <td>${escapeHtml(noticia.titulo)}</td>
                    <td>${escapeHtml(noticia.categoria)}</td>
                    <td>${escapeHtml(fecha.toLocaleDateString('es-DO', { timeZone: 'UTC' }))}</td>
                    <td><span class="admin-status ${estadoClase}">${estado}</span></td>
                    <td class="admin-actions">
                        <button data-news-edit="${noticia.id}" class="admin-action" type="button">Editar</button>
                        <button data-news-delete="${noticia.id}" class="admin-action" type="button">Eliminar</button>
                    </td>
                </tr>
            `;
        }).join('');
        if (state.noticias.length === 0) {
            body.innerHTML = '<tr><td colspan="5">Todavía no hay noticias. Crea una para comenzar.</td></tr>';
        }
    };

    const cargarNoticias = async () => {
        try {
            const data = await api('/api/publicista/noticias');
            state.noticias = data.noticias;
            renderNoticias();
        } catch (error) {
            if (error.message.includes('sesión') || error.message.includes('permisos')) {
                window.location.href = '/login';
                return;
            }
            mostrarMensaje(error.message, true);
        }
    };

    const abrirModal = (noticia = null) => {
        noticiaForm.reset();
        limpiarVistaPrevia();
        document.getElementById('noticiaModalTitulo').textContent = noticia ? 'Editar noticia' : 'Nueva noticia';
        document.getElementById('noticiaId').value = noticia?.id || '';
        document.getElementById('noticiaTitulo').value = noticia?.titulo || '';
        document.getElementById('noticiaCategoria').value = noticia?.categoria || '';
        document.getElementById('noticiaFecha').value = noticia?.fecha_publicacion || fechaLocal();
        document.getElementById('noticiaResumen').value = noticia?.resumen || '';
        document.getElementById('noticiaContenido').value = noticia?.contenido || '';
        imagenesActuales = Array.isArray(noticia?.imagenes)
            ? noticia.imagenes
            : noticia?.imagen_url ? [noticia.imagen_url] : [];
        imagenCantidad.value = '0';
        imagenArchivo.disabled = true;
        imagenEnlace.value = '';
        mostrarVistasPrevia(imagenesActuales);
        document.getElementById('noticiaPublicado').checked = ['pendiente', 'aprobada'].includes(noticia?.estado_autorizacion);
        noticiaModal.hidden = false;
    };

    const cerrarModal = () => {
        noticiaModal.hidden = true;
        noticiaForm.reset();
        imagenesActuales = [];
        imagenArchivo.disabled = true;
        limpiarVistaPrevia();
    };

    document.getElementById('nuevaNoticia').addEventListener('click', () => abrirModal());
    document.getElementById('cerrarNoticiaModal').addEventListener('click', cerrarModal);
    document.getElementById('cancelarNoticiaModal').addEventListener('click', cerrarModal);
    imagenCantidad.addEventListener('change', () => {
        if (imagenArchivo.files.length) imagenArchivo.value = '';
        if (Number(imagenCantidad.value) !== 1) imagenEnlace.value = '';
        imagenArchivo.disabled = Number(imagenCantidad.value) === 0 || Boolean(imagenEnlace.value.trim());
        mostrarVistasPrevia(imagenesActuales);
    });
    imagenArchivo.addEventListener('change', () => {
        const archivos = Array.from(imagenArchivo.files);
        if (!archivos.length) {
            mostrarVistasPrevia(imagenesActuales);
            return;
        }
        const cantidadSeleccionada = Number(imagenCantidad.value);
        if (
            !cantidadSeleccionada ||
            archivos.length !== cantidadSeleccionada ||
            archivos.some((archivo) =>
                (archivo.type && !['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) ||
                archivo.size > 5 * 1024 * 1024
            )
        ) {
            imagenArchivo.value = '';
            mostrarVistasPrevia(imagenesActuales);
            mostrarMensaje('Selecciona la cantidad indicada de imágenes JPEG, PNG o WebP de hasta 5 MB cada una.', true);
            return;
        }
        imagenEnlace.value = '';
        mostrarVistasPrevia(archivos, true);
    });
    imagenEnlace.addEventListener('input', () => {
        const enlace = imagenEnlace.value.trim();
        if (enlace) {
            imagenArchivo.value = '';
            imagenCantidad.value = '1';
            imagenArchivo.disabled = true;
            mostrarVistasPrevia([enlace]);
        } else {
            imagenArchivo.disabled = Number(imagenCantidad.value) === 0;
            mostrarVistasPrevia(imagenesActuales);
        }
    });

    document.getElementById('noticiasBody').addEventListener('click', async (event) => {
        const editId = event.target.dataset.newsEdit;
        const deleteId = event.target.dataset.newsDelete;
        if (editId) {
            abrirModal(state.noticias.find((noticia) => noticia.id == editId));
        }
        if (deleteId) {
            const noticia = state.noticias.find((item) => item.id == deleteId);
            if (!noticia || !confirm(`¿Eliminar la noticia "${noticia.titulo}"? Esta acción no se puede deshacer.`)) return;
            try {
                const result = await api(`/api/publicista/noticias/${deleteId}`, { method: 'DELETE' });
                mostrarMensaje(result.mensaje);
                await cargarNoticias();
            } catch (error) {
                mostrarMensaje(error.message, true);
            }
        }
    });

    noticiaForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const id = document.getElementById('noticiaId').value;
        const payload = new FormData();
        payload.set('titulo', document.getElementById('noticiaTitulo').value.trim());
        payload.set('categoria', document.getElementById('noticiaCategoria').value.trim());
        payload.set('fecha_publicacion', document.getElementById('noticiaFecha').value);
        payload.set('resumen', document.getElementById('noticiaResumen').value.trim());
        payload.set('contenido', document.getElementById('noticiaContenido').value.trim());
        const archivos = Array.from(imagenArchivo.files);
        const cantidadSolicitada = Number(imagenCantidad.value);
        const enlace = imagenEnlace.value.trim();
        if (
            (archivos.length && archivos.length !== cantidadSolicitada) ||
            (!archivos.length && !enlace && cantidadSolicitada > 0) ||
            (enlace && cantidadSolicitada !== 1)
        ) {
            mostrarMensaje('Selecciona la cantidad de imágenes que indicaste o ajusta la cantidad antes de guardar.', true);
            return;
        }
        const imagenes = archivos.length
            ? []
            : enlace
                ? [enlace]
                : imagenesActuales;
        payload.set('imagen_url', archivos.length ? '' : imagenes[0] || '');
        payload.set('imagenes_url', JSON.stringify(imagenes));
        payload.set('publicado', document.getElementById('noticiaPublicado').checked ? 'true' : 'false');
        archivos.forEach((archivo) => payload.append('imagenes', archivo));
        try {
            const result = await api(id ? `/api/publicista/noticias/${id}` : '/api/publicista/noticias', {
                method: id ? 'PUT' : 'POST',
                body: payload
            });
            mostrarMensaje(result.mensaje);
            cerrarModal();
            await cargarNoticias();
        } catch (error) {
            mostrarMensaje(error.message, true);
        }
    });

    document.getElementById('logoutPublicista').addEventListener('click', () => {
        window.ISJBAuth?.cerrarSesion();
    });

    await cargarNoticias();
});

function esImagenNoticiaSegura(value) {
    if (typeof value !== 'string' || !value) return false;
    if (
        /^\/assets\/[a-zA-Z0-9._/-]+$/.test(value) &&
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

function escapeHtml(value) {
    return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}
