const CONFIG_ROLES = {
    admin: {
        nombre: 'Administrador',
        titulo: 'Dashboard administrativo',
        descripcion: 'Administración general del portal institucional y gestión de usuarios.',
        vista: 'admin'
    },
    director: {
        nombre: 'Director',
        titulo: 'Dashboard de Dirección',
        descripcion: 'Supervisión institucional y consulta de información académica y administrativa.',
        vista: 'director'
    },
    empleado: {
        nombre: 'Empleado',
        titulo: 'Dashboard del empleado',
        descripcion: 'Acceso a las funciones institucionales asignadas al personal administrativo y operativo.',
        vista: 'empleado'
    },
    tutores: {
        nombre: 'Tutor',
        titulo: 'Dashboard del tutor',
        descripcion: 'Consulta de información relacionada con los estudiantes bajo su tutela.',
        vista: 'tutores'
    },
    estudiante: {
        nombre: 'Estudiante',
        titulo: 'Dashboard del estudiante',
        descripcion: 'Acceso personal a información académica y servicios del portal educativo.',
        vista: 'estudiante'
    },
    docente: {
        nombre: 'Docente',
        titulo: 'Dashboard docente',
        descripcion: 'Herramientas para la gestión académica de los cursos y estudiantes asignados.',
        vista: 'docente'
    },
    coordinador_docente: {
        nombre: 'Coordinador docente',
        titulo: 'Dashboard de coordinación docente',
        descripcion: 'Supervisión y coordinación de procesos académicos y del personal docente.',
        vista: 'coordinador-docente'
    },
    registro_control_academico: {
        nombre: 'Registro y Control Académico',
        titulo: 'Dashboard de Registro y Control Académico',
        descripcion: 'Gestión del equipo responsable del registro y control académico institucional.',
        vista: 'registro-control-academico'
    }
};

function mostrarModulo(modulo, finanzas) {
    const contenido = document.getElementById('dashboardContenido');
    contenido.replaceChildren();

    document.getElementById('dashboardBreadcrumb').textContent = modulo.titulo;

    if (modulo.href === '#balances-pagos' && finanzas) {
        contenido.append(finanzas.cloneNode(true));
        return;
    }

    const plantilla = document.getElementById('dashboardModuleTemplate');
    const panel = plantilla.content.firstElementChild.cloneNode(true);
    panel.querySelector('.dashboard-module-icon').textContent = modulo.icono;
    panel.querySelector('h2').textContent = modulo.titulo;
    panel.querySelector('.dashboard-module-description').textContent = modulo.descripcion;

    if (modulo.href && modulo.href !== '#') {
        const enlace = panel.querySelector('.dashboard-module-link');
        enlace.href = modulo.href;
        enlace.textContent = `Abrir ${modulo.titulo}`;
        enlace.hidden = false;
        panel.querySelector('.dashboard-module-placeholder').hidden = true;
    }

    contenido.append(panel);
}

function crearTarjetaEstadistica({ icono, etiqueta, valor, descripcion }) {
    const tarjeta = document.createElement('article');
    tarjeta.className = 'dashboard-stat';

    const encabezado = document.createElement('div');
    encabezado.className = 'dashboard-stat-top';

    const iconoElemento = document.createElement('span');
    iconoElemento.className = 'dashboard-stat-icon';
    iconoElemento.setAttribute('aria-hidden', 'true');
    iconoElemento.textContent = icono;

    const etiquetaElemento = document.createElement('span');
    etiquetaElemento.className = 'dashboard-stat-label';
    etiquetaElemento.textContent = etiqueta;
    encabezado.append(iconoElemento, etiquetaElemento);

    const valorElemento = document.createElement('strong');
    valorElemento.textContent = String(valor);

    const descripcionElemento = document.createElement('p');
    descripcionElemento.textContent = descripcion;

    tarjeta.append(encabezado, valorElemento, descripcionElemento);
    return tarjeta;
}

function mostrarResumenVacio(contenido) {
    const panel = document.createElement('section');
    panel.className = 'dashboard-overview-panel';

    const icono = document.createElement('span');
    icono.className = 'dashboard-overview-icon';
    icono.setAttribute('aria-hidden', 'true');
    icono.textContent = '✓';

    const titulo = document.createElement('h2');
    titulo.textContent = 'Todo listo';

    const descripcion = document.createElement('p');
    descripcion.textContent = 'No hay módulos asignados a este puesto.';

    panel.append(icono, titulo, descripcion);
    contenido.replaceChildren(panel);
}

async function renderDashboard(data) {
    const rol = data.usuario.rol;
    const config = CONFIG_ROLES[rol] || CONFIG_ROLES.estudiante;

    document.title = `${config.titulo} | ISJB`;
    document.getElementById('rolEtiqueta').textContent = config.nombre.toUpperCase();
    document.getElementById('dashboardTitulo').textContent = config.titulo;
    document.getElementById('dashboardDescripcion').textContent = config.descripcion;
    document.getElementById('usuarioNombre').textContent = data.usuario.nombre;
    document.getElementById('usuarioCorreo').textContent = data.usuario.correo;
    document.getElementById('dashboardAvatar').textContent = (data.usuario.nombre || 'U').charAt(0).toUpperCase();
    document.getElementById('dashboardBreadcrumb').textContent = 'Inicio';

    const vistaResponse = await fetch(`/componentes/dashboards/${config.vista}.html`);
    if (!vistaResponse.ok) {
        throw new Error(`No se pudo cargar la vista del dashboard para el rol ${rol}`);
    }
    const vista = document.createElement('template');
    vista.innerHTML = await vistaResponse.text();
    const modulos = Array.from(vista.content.querySelectorAll('.dashboard-role-view .dashboard-card'))
        .map((card) => ({
            icono: card.querySelector('.dashboard-card-icon').textContent.trim(),
            titulo: card.querySelector('h3').textContent.trim(),
            descripcion: card.querySelector('p').textContent.trim(),
            href: card.getAttribute('href')
        }));
    const modulosVisibles = rol === 'registro_control_academico' && data.usuario.puesto !== 'encargado'
        ? []
        : modulos;
    const finanzas = vista.content.querySelector('.dashboard-finance');
    const listaModulos = document.getElementById('dashboardCards');
    const accionesRapidas = document.getElementById('dashboardQuickActions');
    listaModulos.replaceChildren();
    accionesRapidas.replaceChildren();

    if (modulosVisibles.length === 0) {
        const aviso = document.createElement('p');
        aviso.className = 'dashboard-module-empty';
        aviso.textContent = 'No hay módulos asignados a este puesto.';
        listaModulos.append(aviso);
        const avisoAcciones = aviso.cloneNode(true);
        accionesRapidas.append(avisoAcciones);
        mostrarResumenVacio(document.getElementById('dashboardContenido'));
    }

    modulosVisibles.forEach((modulo, index) => {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'dashboard-module-button';
        boton.setAttribute('aria-pressed', 'false');

        const icono = document.createElement('span');
        icono.className = 'dashboard-card-icon';
        icono.textContent = modulo.icono;

        const texto = document.createElement('span');
        texto.className = 'dashboard-module-button-text';
        texto.textContent = modulo.titulo;

        boton.append(icono, texto);
        const accionRapida = document.createElement('button');
        accionRapida.type = 'button';
        accionRapida.className = 'dashboard-quick-action';
        accionRapida.setAttribute('aria-pressed', 'false');

        const iconoAccion = document.createElement('span');
        iconoAccion.className = 'dashboard-card-icon';
        iconoAccion.setAttribute('aria-hidden', 'true');
        iconoAccion.textContent = modulo.icono;

        const textoAccion = document.createElement('span');
        textoAccion.textContent = modulo.titulo;
        accionRapida.append(iconoAccion, textoAccion);

        boton.addEventListener('click', () => {
            listaModulos.querySelectorAll('.dashboard-module-button').forEach((item) => {
                item.classList.remove('is-active');
                item.setAttribute('aria-pressed', 'false');
            });
            accionesRapidas.querySelectorAll('.dashboard-quick-action').forEach((item) => {
                item.classList.remove('is-active');
                item.setAttribute('aria-pressed', 'false');
            });
            boton.classList.add('is-active');
            boton.setAttribute('aria-pressed', 'true');
            accionRapida.classList.add('is-active');
            accionRapida.setAttribute('aria-pressed', 'true');
            mostrarModulo(modulo, finanzas);
        });
        accionRapida.addEventListener('click', () => boton.click());
        listaModulos.append(boton);
        accionesRapidas.append(accionRapida);

        if (index === 0) boton.click();
    });

    const statsSection = document.getElementById('dashboardStats');
    statsSection.replaceChildren();
    if (['admin', 'director'].includes(rol)) {
        const stats = data.estadisticas || {};
        const statsConfig = [
            { icono: '◷', etiqueta: 'Activos', valor: stats.usuarios_activos ?? 0, descripcion: 'Usuarios registrados' },
            { icono: '✓', etiqueta: 'Mi rol', valor: stats.usuarios_mismo_rol ?? 0, descripcion: 'Usuarios con mi rol' },
            { icono: '♙', etiqueta: 'Estudiantes', valor: stats.estudiantes ?? 0, descripcion: 'Estudiantes activos' },
            { icono: '▤', etiqueta: 'Docentes', valor: stats.personal_docente ?? 0, descripcion: 'Personal docente activo' }
        ];
        statsConfig.forEach((stat) => statsSection.append(crearTarjetaEstadistica(stat)));
    } else {
        [
            { icono: '▦', etiqueta: 'Accesos', valor: modulosVisibles.length, descripcion: 'Módulos asignados' },
            { icono: '♙', etiqueta: 'Perfil', valor: config.nombre, descripcion: 'Rol de usuario' },
            { icono: '✓', etiqueta: 'Sesión', valor: 'Activa', descripcion: 'Cuenta autenticada' },
            { icono: '⌂', etiqueta: 'Centro', valor: 'ISJB', descripcion: 'Instituto San Juan Bautista' }
        ].forEach((stat) => statsSection.append(crearTarjetaEstadistica(stat)));
    }
}

async function cargarDashboard() {
    try {
        const response = await fetch('/api/dashboard', { credentials: 'include' });
        const data = await response.json();

        if (!response.ok || !data.ok) {
            window.location.href = '/login';
            return;
        }

        await renderDashboard(data);
    } catch (error) {
        console.error(error);
        document.getElementById('dashboardMensaje').textContent = 'No se pudo cargar el dashboard.';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('dashboardLogout').addEventListener('click', () => {
        window.ISJBAuth?.cerrarSesion();
    });
    cargarDashboard();
});
