async function obtenerSesion() {
    try {
        const response = await fetch('/api/auth/session', { credentials: 'include' });
        if (!response.ok) return { autenticado: false };
        return await response.json();
    } catch (error) {
        console.error('No se pudo consultar la sesión:', error);
        return { autenticado: false };
    }
}

async function actualizarEstadoSesion() {
    const loginLink = document.querySelector('.login');
    if (!loginLink) return;

    const data = await obtenerSesion();

    if (data.autenticado) {
        loginLink.href = '#';
        loginLink.innerHTML = `
            <span class="login-icon">👤</span>
            <span>${escapeHtml(data.usuario.nombre)}</span>
        `;

        loginLink.onclick = async (event) => {
            event.preventDefault();
            if (confirm('¿Deseas cerrar la sesión?')) await cerrarSesion();
        };

        const nav = document.querySelector('.navbar .menu');
        if (nav && !document.querySelector('.dashboard-nav-link')) {
            const li = document.createElement('li');
            li.className = 'dashboard-nav-link';
            li.innerHTML = `<a href="/dashboard/${encodeURIComponent(data.usuario.rol)}">Mi panel</a>`;
            nav.appendChild(li);
        }

        if (data.usuario.rol === 'admin' && nav && !document.querySelector('.admin-nav-link')) {
            const li = document.createElement('li');
            li.className = 'admin-nav-link';
            li.innerHTML = '<a href="/admin">Administración</a>';
            nav.appendChild(li);
        }
    } else {
        loginLink.href = '/paginas/login.html';
        loginLink.onclick = null;
        loginLink.innerHTML = `
            <span class="login-icon">🔐</span>
            <span>Inicia Sesión</span>
        `;
    }
}

async function cerrarSesion() {
    try {
        const response = await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'include'
        });
        const data = await response.json();
        if (response.ok && data.ok) window.location.href = '/';
        else alert(data.mensaje || 'No se pudo cerrar la sesión');
    } catch (error) {
        console.error(error);
        alert('No se pudo conectar con el servidor');
    }
}

function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

window.ISJBAuth = { obtenerSesion, actualizarEstadoSesion, cerrarSesion };

document.addEventListener('DOMContentLoaded', () => {
    // layout.js carga header/menu de forma asíncrona; esperar un poco permite
    // actualizar el botón después de que el componente exista.
    setTimeout(actualizarEstadoSesion, 50);
});
