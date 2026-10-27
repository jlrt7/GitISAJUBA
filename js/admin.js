document.addEventListener('DOMContentLoaded', async () => {
    const state = { usuarios: [] };
    const modal = document.getElementById('userModal');
    const form = document.getElementById('usuarioForm');
    const mensaje = document.getElementById('adminMensaje');
    const formRol = document.getElementById('formRol');
    const formPuesto = document.getElementById('formPuesto');
    const puestoGroup = document.getElementById('puestoGroup');

    const api = async (url, options = {}) => {
        const response = await fetch(url, { credentials: 'include', ...options });
        const data = await response.json();
        if (!response.ok) throw new Error(data.mensaje || 'No se pudo completar la operación');
        return data;
    };

    const mostrarMensaje = (texto, error = false) => {
        mensaje.textContent = texto;
        mensaje.className = `admin-message ${error ? 'error' : 'success'}`;
    };

    const abrirModal = (usuario = null) => {
        modal.hidden = false;
        document.getElementById('modalTitulo').textContent = usuario ? 'Editar usuario' : 'Nuevo usuario';
        document.getElementById('usuarioId').value = usuario?.id || '';
        document.getElementById('formUsuario').value = usuario?.usuario || '';
        document.getElementById('formUsuario').disabled = !!usuario;
        document.getElementById('formNombre').value = usuario?.nombre || '';
        document.getElementById('formCorreo').value = usuario?.correo || '';
        formRol.value = usuario?.rol || 'estudiante';
        formPuesto.value = usuario?.puesto || '';
        puestoGroup.hidden = formRol.value !== 'registro_control_academico';
        formPuesto.required = !puestoGroup.hidden;
        document.getElementById('formEstado').value = usuario?.estado ? '1' : '0';
        document.getElementById('formPassword').value = '';
        document.getElementById('passwordGroup').style.display = usuario ? 'none' : 'block';
        document.getElementById('estadoGroup').style.display = usuario ? 'block' : 'none';
    };

    const cerrarModal = () => { modal.hidden = true; form.reset(); };

    const cargar = async () => {
        try {
            const [dash, lista] = await Promise.all([
                api('/api/admin/dashboard'),
                api('/api/admin/usuarios')
            ]);
            document.getElementById('totalUsuarios').textContent = dash.estadisticas.usuarios;
            document.getElementById('totalActivos').textContent = dash.estadisticas.activos;
            document.getElementById('totalAdmins').textContent = dash.estadisticas.administradores;
            state.usuarios = lista.usuarios;
            render();
        } catch (error) {
            if (error.message === 'Debe iniciar sesión' || error.message.includes('permisos')) {
                window.location.href = '/login';
                return;
            }
            mostrarMensaje(error.message, true);
        }
    };

    const render = () => {
        const body = document.getElementById('usuariosBody');
        body.innerHTML = state.usuarios.map(u => `
            <tr>
                <td>${u.id}</td>
                <td>${escapeHtml(u.usuario)}</td>
                <td>${escapeHtml(u.nombre)}</td>
                <td>${escapeHtml(u.correo)}</td>
                <td><span class="admin-badge">${escapeHtml(formatearRol(u.rol))}${u.puesto ? ` · ${escapeHtml(formatearPuesto(u.puesto))}` : ''}</span></td>
                <td><span class="admin-status ${u.estado ? 'active' : 'inactive'}">${u.estado ? 'Activo' : 'Inactivo'}</span></td>
                <td>${u.bloqueado_permanente ? 'Bloqueo permanente' : u.bloqueado_hasta && new Date(u.bloqueado_hasta) > new Date() ? 'Bloqueo temporal' : 'Sin bloqueo'}</td>
                <td class="admin-actions">
                    <button data-edit="${u.id}" class="admin-action">Editar</button>
                    <button data-pass="${u.id}" class="admin-action">Contraseña</button>
                    ${u.bloqueado_permanente || u.bloqueado_hasta || u.intentos_fallidos ? `<button data-unlock="${u.id}" class="admin-action">Desbloquear</button>` : ''}
                </td>
            </tr>
        `).join('');
    };

    document.getElementById('nuevoUsuario').onclick = () => abrirModal();
    formRol.addEventListener('change', () => {
        puestoGroup.hidden = formRol.value !== 'registro_control_academico';
        formPuesto.required = !puestoGroup.hidden;
        if (puestoGroup.hidden) formPuesto.value = '';
    });
    document.getElementById('cerrarModal').onclick = cerrarModal;
    document.getElementById('cancelarModal').onclick = cerrarModal;

    document.getElementById('usuariosBody').addEventListener('click', async (event) => {
        const editId = event.target.dataset.edit;
        const passId = event.target.dataset.pass;
        const unlockId = event.target.dataset.unlock;
        if (editId) abrirModal(state.usuarios.find(u => u.id == editId));
        if (unlockId) {
            try {
                const result = await api(`/api/admin/usuarios/${unlockId}/desbloquear`, { method: 'POST' });
                mostrarMensaje(result.mensaje);
                await cargar();
            } catch (error) { mostrarMensaje(error.message, true); }
        }
        if (passId) {
            const password = prompt('Nueva contraseña (mínimo 8 caracteres, mayúscula, minúscula, número y carácter especial):');
            if (!password) return;
            try {
                await api(`/api/admin/usuarios/${passId}/password`, {
                    method: 'PUT', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ password })
                });
                mostrarMensaje('Contraseña actualizada correctamente');
            } catch (error) { mostrarMensaje(error.message, true); }
        }
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const id = document.getElementById('usuarioId').value;
        const payload = {
            usuario: document.getElementById('formUsuario').value.trim(),
            nombre: document.getElementById('formNombre').value.trim(),
            correo: document.getElementById('formCorreo').value.trim(),
            rol: formRol.value,
            puesto: formPuesto.value || null,
            estado: document.getElementById('formEstado').value === '1'
        };

        try {
            if (!id) {
                payload.password = document.getElementById('formPassword').value;
                await api('/api/admin/usuarios', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
                });
                mostrarMensaje('Usuario creado correctamente');
            } else {
                await api(`/api/admin/usuarios/${id}`, {
                    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
                });
                mostrarMensaje('Usuario actualizado correctamente');
            }
            cerrarModal();
            await cargar();
        } catch (error) { mostrarMensaje(error.message, true); }
    });

    document.getElementById('logoutAdmin').onclick = async () => {
        await window.ISJBAuth.cerrarSesion();
    };

    await cargar();
});

function escapeHtml(value) {
    return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

function formatearRol(rol) {
    const nombres = { admin: 'Administrador', director: 'Director', empleado: 'Empleado', tutores: 'Tutor', estudiante: 'Estudiante', docente: 'Docente', coordinador_docente: 'Coordinador docente', registro_control_academico: 'Registro y Control Académico' };
    return nombres[rol] || rol;
}

function formatearPuesto(puesto) {
    const nombres = { encargado: 'Encargado', asistente: 'Asistente', digitador: 'Digitador' };
    return nombres[puesto] || puesto;
}
