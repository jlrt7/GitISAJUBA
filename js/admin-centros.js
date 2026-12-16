document.addEventListener('DOMContentLoaded', async () => {
    const state = { centros: [], distritos: [], regionales: [] };
    const centerModal = document.getElementById('centerModal');
    const centerForm = document.getElementById('centroForm');
    const regionalModal = document.getElementById('regionalModal');
    const regionalForm = document.getElementById('regionalForm');
    const districtModal = document.getElementById('districtModal');
    const districtForm = document.getElementById('distritoForm');
    const mensaje = document.getElementById('adminMensaje');

    const api = async (url, options = {}) => {
        const response = await fetch(url, { credentials: 'include', ...options });
        const data = await response.json();
        if (!response.ok) throw new Error(data.mensaje || 'No se pudo completar la operación');
        return data;
    };

    const mostrarMensaje = (texto, error = false, destino = mensaje) => {
        destino.textContent = texto;
        destino.className = `admin-message ${error ? 'error' : 'success'}`;
    };

    const actualizarCamposCondicionales = () => {
        const tandaOtra = document.getElementById('formTandaCentro').value === 'Otro';
        const zonaOtra = document.getElementById('formZonaCentro').value === 'Otra';
        document.getElementById('tandaOtraGroup').hidden = !tandaOtra;
        document.getElementById('formTandaOtra').required = tandaOtra;
        document.getElementById('zonaOtraGroup').hidden = !zonaOtra;
        document.getElementById('formZonaOtra').required = zonaOtra;
    };

    const llenarDistritos = () => {
        const select = document.getElementById('formDistritoCentro');
        select.replaceChildren(new Option('Seleccione un distrito', ''));
        state.distritos.forEach(distrito => {
            const localidadDistrito = distrito.localidad ? ` · ${distrito.localidad}` : '';
            const localidadRegional = distrito.regional_localidad ? ` · ${distrito.regional_localidad}` : '';
            select.add(new Option(
                `${distrito.nombre}${localidadDistrito} · ${distrito.regional}${localidadRegional}`,
                distrito.id
            ));
        });
    };

    const llenarRegionales = () => {
        const select = document.getElementById('formRegionalDistrito');
        select.replaceChildren(new Option('Seleccione una regional', ''));
        state.regionales.forEach(regional => {
            const localidad = regional.localidad ? ` · ${regional.localidad}` : '';
            select.add(new Option(`${regional.nombre} · ${regional.codigo}${localidad}`, regional.id));
        });
    };

    const abrirModalCentro = (centro = null) => {
        centerForm.reset();
        llenarDistritos();
        document.getElementById('centroModalTitulo').textContent = centro ? 'Editar centro educativo' : 'Nuevo centro educativo';
        document.getElementById('centroId').value = centro?.id || '';
        document.getElementById('formCodigoCentro').value = centro?.codigo || '';
        document.getElementById('formNombreCentro').value = centro?.nombre || '';
        document.getElementById('formNombreDirector').value = centro?.nombre_director || '';
        document.getElementById('formTelefonoCentro').value = centro?.telefono || '';
        document.getElementById('formDireccionCentro').value = centro?.direccion || '';
        document.getElementById('formCorreoCentro').value = centro?.correo || '';
        document.getElementById('formContactoDirector').value = centro?.contacto_director || '';
        document.getElementById('formCodigoSIGERD').value = centro?.codigo_sigerd || '';
        document.getElementById('formDistritoCentro').value = centro?.distrito_id || '';
        document.getElementById('formTandaCentro').value = centro?.tanda || '';
        document.getElementById('formTandaOtra').value = centro?.tanda_otra || '';
        document.getElementById('formSectorCentro').value = centro?.sector || '';
        document.getElementById('formZonaCentro').value = centro?.zona || '';
        document.getElementById('formZonaOtra').value = centro?.zona_otra || '';
        actualizarCamposCondicionales();
        document.getElementById('formEstadoCentro').value = centro?.estado ? '1' : '0';
        document.getElementById('centroEstadoGroup').hidden = !centro;
        mostrarMensaje('', false, document.getElementById('centroMensaje'));
        centerModal.hidden = false;
    };

    const cargar = async () => {
        try {
            const [centros, distritos, regionales] = await Promise.all([
                api('/api/admin/centros'),
                api('/api/admin/distritos'),
                api('/api/admin/regionales')
            ]);
            state.centros = centros.centros;
            state.distritos = distritos.distritos;
            state.regionales = regionales.regionales;
            renderCentros();
            renderRegionales();
            renderDistritos();
        } catch (error) {
            if (error.message.includes('iniciar sesión') || error.message.includes('permisos')) {
                window.location.href = '/login';
                return;
            }
            mostrarMensaje(error.message, true);
        }
    };

    const renderCentros = () => {
        document.getElementById('centrosBody').innerHTML = state.centros.map(centro => `
            <tr>
                <td>${escapeHtml(centro.codigo)}</td>
                <td>
                    <strong>${escapeHtml(centro.nombre)}</strong>
                    <small class="admin-center-summary">
                        SIGERD: ${escapeHtml(centro.codigo_sigerd || 'Sin registrar')} ·
                        Director: ${escapeHtml(centro.nombre_director || 'Sin registrar')} ·
                        Contacto director: ${escapeHtml(centro.contacto_director || 'Sin registrar')} ·
                        Teléfono: ${escapeHtml(centro.telefono || 'Sin registrar')} ·
                        Correo: ${escapeHtml(centro.correo || 'Sin registrar')} ·
                        Dirección: ${escapeHtml(centro.direccion || 'Sin registrar')}
                    </small>
                </td>
                <td>${escapeHtml(centro.regional)}${centro.regional_localidad ? ` · ${escapeHtml(centro.regional_localidad)}` : ''}</td>
                <td>${escapeHtml(centro.distrito)}${centro.distrito_localidad ? ` · ${escapeHtml(centro.distrito_localidad)}` : ''}</td>
                <td>${centro.usuarios}</td>
                <td>
                    ${centro.tanda ? escapeHtml(centro.tanda === 'JEE' ? 'Jornada extendida (JEE)' : centro.tanda) : ''}
                    ${centro.tanda_otra ? `: ${escapeHtml(centro.tanda_otra)}` : ''}
                    ${centro.sector ? ` · ${escapeHtml(centro.sector === 'Publico' ? 'Público' : centro.sector)}` : ''}
                    ${centro.zona ? ` · ${escapeHtml(centro.zona === 'Otra' ? centro.zona_otra : centro.zona)}` : ''}
                </td>
                <td><span class="admin-status ${centro.estado ? 'active' : 'inactive'}">${centro.estado ? 'Activo' : 'Inactivo'}</span></td>
                <td class="admin-actions"><button data-center-edit="${centro.id}" class="admin-action" type="button">Editar</button></td>
            </tr>
        `).join('');
    };

    const renderRegionales = () => {
        document.getElementById('regionalesBody').innerHTML = state.regionales.map(regional => `
            <tr>
                <td>${escapeHtml(regional.codigo)}</td>
                <td>${escapeHtml(regional.nombre)}</td>
                <td>${escapeHtml(regional.localidad || 'Sin localidad')}</td>
                <td><button data-regional-edit="${regional.id}" class="admin-action" type="button">Editar</button></td>
            </tr>
        `).join('');
    };

    const renderDistritos = () => {
        document.getElementById('distritosBody').innerHTML = state.distritos.map(distrito => `
            <tr>
                <td>${escapeHtml(distrito.codigo)}</td>
                <td>${escapeHtml(distrito.nombre)}</td>
                <td>${escapeHtml(distrito.regional)}${distrito.regional_localidad ? ` · ${escapeHtml(distrito.regional_localidad)}` : ''}</td>
                <td>${escapeHtml(distrito.localidad || 'Sin localidad')}</td>
                <td><button data-district-edit="${distrito.id}" class="admin-action" type="button">Editar</button></td>
            </tr>
        `).join('');
    };

    document.getElementById('nuevoCentro').onclick = () => abrirModalCentro();
    document.getElementById('formTandaCentro').addEventListener('change', actualizarCamposCondicionales);
    document.getElementById('formZonaCentro').addEventListener('change', actualizarCamposCondicionales);
    document.getElementById('cerrarCentroModal').onclick = () => { centerModal.hidden = true; };
    document.getElementById('cancelarCentroModal').onclick = () => { centerModal.hidden = true; };
    document.getElementById('nuevaRegional').onclick = () => {
        regionalForm.reset();
        document.getElementById('regionalId').value = '';
        document.getElementById('regionalModalTitulo').textContent = 'Nueva regional';
        mostrarMensaje('', false, document.getElementById('regionalMensaje'));
        regionalModal.hidden = false;
    };
    document.getElementById('nuevoDistrito').onclick = () => {
        districtForm.reset();
        document.getElementById('distritoId').value = '';
        document.getElementById('districtModalTitulo').textContent = 'Nuevo distrito';
        llenarRegionales();
        mostrarMensaje('', false, document.getElementById('distritoMensaje'));
        districtModal.hidden = false;
    };
    document.getElementById('cerrarRegionalModal').onclick = () => { regionalModal.hidden = true; };
    document.getElementById('cancelarRegionalModal').onclick = () => { regionalModal.hidden = true; };
    document.getElementById('cerrarDistritoModal').onclick = () => { districtModal.hidden = true; };
    document.getElementById('cancelarDistritoModal').onclick = () => { districtModal.hidden = true; };

    document.getElementById('centrosBody').addEventListener('click', event => {
        const editId = event.target.dataset.centerEdit;
        if (editId) abrirModalCentro(state.centros.find(centro => String(centro.id) === editId));
    });
    document.getElementById('regionalesBody').addEventListener('click', event => {
        const editId = event.target.dataset.regionalEdit;
        if (!editId) return;
        const regional = state.regionales.find(item => String(item.id) === editId);
        if (!regional) return;
        regionalForm.reset();
        document.getElementById('regionalId').value = regional.id;
        document.getElementById('regionalModalTitulo').textContent = 'Editar regional';
        document.getElementById('formCodigoRegional').value = regional.codigo;
        document.getElementById('formNombreRegional').value = regional.nombre;
        document.getElementById('formLocalidadRegional').value = regional.localidad || '';
        mostrarMensaje('', false, document.getElementById('regionalMensaje'));
        regionalModal.hidden = false;
    });
    document.getElementById('distritosBody').addEventListener('click', event => {
        const editId = event.target.dataset.districtEdit;
        if (!editId) return;
        const distrito = state.distritos.find(item => String(item.id) === editId);
        if (!distrito) return;
        districtForm.reset();
        llenarRegionales();
        document.getElementById('distritoId').value = distrito.id;
        document.getElementById('districtModalTitulo').textContent = 'Editar distrito';
        document.getElementById('formCodigoDistrito').value = distrito.codigo;
        document.getElementById('formNombreDistrito').value = distrito.nombre;
        document.getElementById('formLocalidadDistrito').value = distrito.localidad || '';
        document.getElementById('formRegionalDistrito').value = distrito.regional_id;
        mostrarMensaje('', false, document.getElementById('distritoMensaje'));
        districtModal.hidden = false;
    });

    centerForm.addEventListener('submit', async event => {
        event.preventDefault();
        const id = document.getElementById('centroId').value;
        const payload = {
            codigo: document.getElementById('formCodigoCentro').value.trim(),
            nombre: document.getElementById('formNombreCentro').value.trim(),
            distrito_id: Number(document.getElementById('formDistritoCentro').value),
            nombre_director: document.getElementById('formNombreDirector').value.trim(),
            telefono: document.getElementById('formTelefonoCentro').value.trim(),
            direccion: document.getElementById('formDireccionCentro').value.trim(),
            correo: document.getElementById('formCorreoCentro').value.trim(),
            contacto_director: document.getElementById('formContactoDirector').value.trim(),
            codigo_sigerd: document.getElementById('formCodigoSIGERD').value.trim(),
            tanda: document.getElementById('formTandaCentro').value,
            tanda_otra: document.getElementById('formTandaOtra').value.trim(),
            sector: document.getElementById('formSectorCentro').value,
            zona: document.getElementById('formZonaCentro').value,
            zona_otra: document.getElementById('formZonaOtra').value.trim(),
            estado: document.getElementById('formEstadoCentro').value === '1'
        };
        try {
            await api(id ? `/api/admin/centros/${id}` : '/api/admin/centros', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            centerModal.hidden = true;
            mostrarMensaje(id ? 'Centro actualizado correctamente' : 'Centro creado correctamente');
            await cargar();
        } catch (error) {
            mostrarMensaje(error.message, true, document.getElementById('centroMensaje'));
        }
    });

    regionalForm.addEventListener('submit', async event => {
        event.preventDefault();
        try {
            const id = document.getElementById('regionalId').value;
            await api(id ? `/api/admin/regionales/${id}` : '/api/admin/regionales', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    codigo: document.getElementById('formCodigoRegional').value.trim(),
                    nombre: document.getElementById('formNombreRegional').value.trim(),
                    localidad: document.getElementById('formLocalidadRegional').value.trim()
                })
            });
            regionalModal.hidden = true;
            mostrarMensaje(id ? 'Regional actualizada correctamente' : 'Regional creada correctamente');
            await cargar();
        } catch (error) {
            mostrarMensaje(error.message, true, document.getElementById('regionalMensaje'));
        }
    });

    districtForm.addEventListener('submit', async event => {
        event.preventDefault();
        try {
            const id = document.getElementById('distritoId').value;
            await api(id ? `/api/admin/distritos/${id}` : '/api/admin/distritos', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    codigo: document.getElementById('formCodigoDistrito').value.trim(),
                    nombre: document.getElementById('formNombreDistrito').value.trim(),
                    localidad: document.getElementById('formLocalidadDistrito').value.trim(),
                    regional_id: Number(document.getElementById('formRegionalDistrito').value)
                })
            });
            districtModal.hidden = true;
            mostrarMensaje(id ? 'Distrito actualizado correctamente' : 'Distrito creado correctamente');
            await cargar();
        } catch (error) {
            mostrarMensaje(error.message, true, document.getElementById('distritoMensaje'));
        }
    });

    document.getElementById('logoutAdmin').onclick = async () => {
        await window.ISJBAuth.cerrarSesion();
    };

    await cargar();
});

function escapeHtml(value) {
    return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}
