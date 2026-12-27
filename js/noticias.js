function esImagenNoticiaSegura(value) {
    if (typeof value !== 'string' || !value) return false;
    if (
        /^\/assets\/[a-zA-Z0-9._/-]+$/.test(value) &&
        value.split('/').pop() &&
        !value.split('/').includes('..')
    ) return true;
    try {
        const url = new URL(value, window.location.origin);
        return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
        return false;
    }
}

function mostrarFechaNoticia(value) {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(date.getTime())
        ? ''
        : date.toLocaleDateString('es-DO', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC'
        });
}

function crearGaleriaImagenes(noticia) {
    const imagenes = (Array.isArray(noticia.imagenes) ? noticia.imagenes : [noticia.imagen_url])
        .filter((imagen) => esImagenNoticiaSegura(imagen));
    if (!imagenes.length) return null;

    const crearImagen = (url, indice) => {
        const imagen = document.createElement('img');
        imagen.className = 'news-card-image';
        imagen.src = url;
        imagen.alt = `${noticia.titulo}${imagenes.length > 1 ? `, foto ${indice + 1} de ${imagenes.length}` : ''}`;
        imagen.loading = 'lazy';
        return imagen;
    };

    if (imagenes.length === 1) return crearImagen(imagenes[0], 0);

    const galeria = document.createElement('div');
    galeria.className = 'news-carousel';
    const imagen = crearImagen(imagenes[0], 0);
    const indicador = document.createElement('span');
    indicador.className = 'news-carousel-count';
    indicador.setAttribute('aria-live', 'polite');
    indicador.textContent = `1 / ${imagenes.length}`;

    const crearControl = (etiqueta, paso) => {
        const boton = document.createElement('button');
        boton.className = `news-carousel-control ${paso < 0 ? 'previous' : 'next'}`;
        boton.type = 'button';
        boton.setAttribute('aria-label', etiqueta);
        const icono = document.createElement('span');
        icono.className = 'news-carousel-chevron';
        icono.setAttribute('aria-hidden', 'true');
        boton.append(icono);
        boton.addEventListener('click', () => {
            indiceActual = (indiceActual + paso + imagenes.length) % imagenes.length;
            imagen.src = imagenes[indiceActual];
            imagen.alt = `${noticia.titulo}, foto ${indiceActual + 1} de ${imagenes.length}`;
            indicador.textContent = `${indiceActual + 1} / ${imagenes.length}`;
        });
        return boton;
    };

    let indiceActual = 0;
    galeria.append(
        imagen,
        crearControl('Foto anterior', -1),
        crearControl('Foto siguiente', 1),
        indicador
    );
    return galeria;
}

function crearTarjetaNoticia(noticia) {
    const tarjeta = document.createElement('article');
    tarjeta.className = 'news-card';

    const galeria = crearGaleriaImagenes(noticia);
    if (galeria) tarjeta.append(galeria);

    const contenido = document.createElement('div');
    contenido.className = 'news-card-content';

    const metadata = document.createElement('div');
    metadata.className = 'news-card-meta';
    const categoria = document.createElement('span');
    categoria.className = 'news-card-category';
    categoria.textContent = noticia.categoria;
    const fecha = document.createElement('time');
    fecha.dateTime = noticia.fecha_publicacion;
    fecha.textContent = mostrarFechaNoticia(noticia.fecha_publicacion);
    metadata.append(categoria, fecha);

    const titulo = document.createElement('h2');
    titulo.textContent = noticia.titulo;
    const resumen = document.createElement('p');
    resumen.className = 'news-card-summary';
    resumen.textContent = noticia.resumen;
    const cuerpo = document.createElement('div');
    cuerpo.className = 'news-card-body';
    noticia.contenido.split(/\r?\n/).map((linea) => linea.trim()).filter(Boolean).forEach((linea) => {
        const parrafo = document.createElement('p');
        parrafo.textContent = linea;
        cuerpo.append(parrafo);
    });

    contenido.append(metadata, titulo, resumen, cuerpo);
    tarjeta.append(contenido);
    return tarjeta;
}

document.addEventListener('DOMContentLoaded', async () => {
    const lista = document.getElementById('newsList');
    const estado = document.getElementById('news-empty-heading');
    const mensaje = document.getElementById('news-empty-message');
    const emptyState = document.querySelector('.news-empty');

    try {
        const response = await fetch('/api/noticias');
        const data = await response.json();
        if (!response.ok || !data.ok) {
            throw new Error(data.mensaje || 'No se pudieron cargar las noticias.');
        }

        if (data.noticias.length === 0) {
            estado.textContent = 'Próximamente';
            mensaje.textContent = 'En este momento no hay noticias publicadas. Mientras tanto, puedes consultar la información institucional y los servicios disponibles en el portal.';
            return;
        }

        lista.replaceChildren(...data.noticias.map(crearTarjetaNoticia));
        lista.hidden = false;
        emptyState.hidden = true;
    } catch (error) {
        console.error('No se pudieron cargar las noticias:', error);
        estado.textContent = 'No se pudieron cargar las noticias';
        mensaje.textContent = 'Inténtalo de nuevo más tarde o contacta al centro.';
    }
});
