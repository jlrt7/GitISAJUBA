document.addEventListener('DOMContentLoaded', async () => {
    const body = document.getElementById('directorNoticiasBody');
    const message = document.getElementById('directorNoticiasMensaje');

    const api = async (url, options = {}) => {
        const response = await fetch(url, { credentials: 'include', ...options });
        const data = await response.json();
        if (!response.ok) throw new Error(data.mensaje || 'No se pudo completar la operación');
        return data;
    };

    const mostrarMensaje = (texto, error = false) => {
        message.textContent = texto;
        message.className = `admin-message ${error ? 'error' : 'success'}`;
    };

    const agregarCelda = (fila, contenido) => {
        const celda = document.createElement('td');
        if (contenido instanceof Node) celda.append(contenido);
        else celda.textContent = contenido;
        fila.append(celda);
        return celda;
    };

    const cargarNoticias = async () => {
        try {
            const data = await api('/api/director/noticias/pendientes');
            body.replaceChildren();

            data.noticias.forEach((noticia) => {
                const fila = document.createElement('tr');
                const detalles = document.createElement('details');
                const titulo = document.createElement('summary');
                titulo.textContent = noticia.titulo;
                const contenido = document.createElement('div');
                contenido.className = 'director-news-copy';

                const resumen = document.createElement('p');
                resumen.textContent = noticia.resumen;
                const articulo = document.createElement('p');
                articulo.textContent = noticia.contenido;
                contenido.append(resumen, articulo);
                const imagenesSeguras = (noticia.imagenes || []).filter(esImagenNoticiaSegura);
                if (imagenesSeguras.length) {
                    const galeria = document.createElement('div');
                    galeria.className = 'director-news-images';
                    imagenesSeguras.forEach((url) => {
                        const imagen = document.createElement('img');
                        imagen.src = url;
                        imagen.alt = `Imagen de ${noticia.titulo}`;
                        galeria.append(imagen);
                    });
                    contenido.append(galeria);
                }
                detalles.append(titulo, contenido);

                agregarCelda(fila, detalles);
                agregarCelda(fila, noticia.categoria);
                agregarCelda(fila, new Date(`${noticia.fecha_publicacion}T00:00:00Z`)
                    .toLocaleDateString('es-DO', { timeZone: 'UTC' }));

                const acciones = document.createElement('div');
                acciones.className = 'director-news-decision';
                [
                    ['aprobar', 'Aprobar', 'admin-primary'],
                    ['rechazar', 'Rechazar', 'admin-secondary director-news-reject']
                ].forEach(([decision, texto, clase]) => {
                    const boton = document.createElement('button');
                    boton.type = 'button';
                    boton.className = clase;
                    boton.dataset.newsDecision = decision;
                    boton.dataset.newsId = noticia.id;
                    boton.textContent = texto;
                    acciones.append(boton);
                });
                agregarCelda(fila, acciones);
                body.append(fila);
            });

            if (!data.noticias.length) {
                const fila = document.createElement('tr');
                const celda = document.createElement('td');
                celda.colSpan = 4;
                celda.textContent = 'No hay noticias pendientes de autorización.';
                fila.append(celda);
                body.append(fila);
            }
        } catch (error) {
            if (error.message.includes('sesión') || error.message.includes('permisos')) {
                window.location.href = '/login';
                return;
            }
            mostrarMensaje(error.message, true);
        }
    };

    body.addEventListener('click', async (event) => {
        const boton = event.target.closest('button[data-news-decision]');
        if (!boton) return;

        const decision = boton.dataset.newsDecision;
        const noticiaTitulo = boton.closest('tr').querySelector('summary').textContent;
        const accion = decision === 'aprobar' ? 'autorizar la publicación de' : 'rechazar';
        if (!confirm(`¿Deseas ${accion} la noticia "${noticiaTitulo}"?`)) return;

        boton.disabled = true;
        try {
            const result = await api(`/api/director/noticias/${boton.dataset.newsId}/autorizacion`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ decision })
            });
            mostrarMensaje(result.mensaje);
            await cargarNoticias();
        } catch (error) {
            mostrarMensaje(error.message, true);
            boton.disabled = false;
        }
    });

    document.getElementById('recargarNoticias').addEventListener('click', cargarNoticias);
    document.getElementById('logoutDirectorNoticias').addEventListener('click', () => {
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
