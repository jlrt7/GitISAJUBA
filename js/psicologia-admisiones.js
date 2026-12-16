document.addEventListener('DOMContentLoaded', () => {
    const studentsContainer = document.getElementById('psychologyStudents');
    const feedback = document.getElementById('psychologyFeedback');
    const assignment = document.getElementById('psychologyAssignment');

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    async function request(url, options = {}) {
        const response = await fetch(url, {
            credentials: 'same-origin',
            cache: 'no-store',
            ...options
        });
        const result = await response.json();
        if (response.status === 401) {
            window.location.assign('/login');
        }
        if (!response.ok || !result.ok) {
            throw new Error(result.mensaje || 'No fue posible completar la solicitud.');
        }
        return result;
    }

    function addDetail(container, label, value) {
        const item = element('div');
        item.append(element('dt', '', label), element('dd', '', value || '—'));
        container.append(item);
    }

    function createField(label, name, type, value, options = {}) {
        const field = element('label', options.wide ? 'psychology-field-wide' : '');
        field.append(element('span', '', label));
        const input = document.createElement(type === 'textarea' ? 'textarea' : 'input');
        if (type !== 'textarea') input.type = type;
        input.name = name;
        input.value = value || '';
        if (options.required) input.required = true;
        if (options.maxLength) input.maxLength = options.maxLength;
        field.append(input);
        return field;
    }

    function renderStudent(student) {
        const card = element('article', 'psychology-student-card');
        const heading = element('div', 'psychology-student-heading');
        heading.append(
            element('h2', '', `Estudiante ${student.numero}: ${student.nombre} ${student.apellidos}`),
            element('span', 'psychology-student-grade', student.grado_label),
            element('span', 'psychology-student-code', `Solicitud ${student.codigo}`)
        );

        const details = element('dl', 'psychology-student-details');
        addDetail(details, 'Fecha de nacimiento', student.fecha_nacimiento);
        addDetail(details, 'Nacionalidad', student.nacionalidad);
        addDetail(details, 'Centro de procedencia', student.colegio_procedencia);
        addDetail(
            details,
            'Estudios previos en ISJB',
            student.estudio_previo
                ? `${student.grado_previo_label || ''}${student.anio_previo ? ` · ${student.anio_previo}` : ''}`
                : 'No'
        );
        if (student.modalidad_tecnica) {
            addDetail(details, 'Modalidad técnica', student.modalidad_tecnica_label || student.modalidad_tecnica);
        }
        if (student.modalidad_previa_label) {
            addDetail(details, 'Título técnico previo', student.modalidad_previa_label);
        }

        const form = element('form', 'psychology-evaluation-form');
        form.append(
            createField('Fecha de evaluación', 'fecha', 'date', student.fecha_evaluacion, { required: true }),
            createField('Hora de evaluación', 'hora', 'time', student.hora_evaluacion, { required: true }),
            createField('Resultado de la evaluación', 'resultado', 'textarea', student.resultado, { wide: true, maxLength: 2000 }),
            createField('Recomendación', 'recomendacion', 'textarea', student.recomendacion, { wide: true, maxLength: 2000 })
        );
        const save = element('button', '', 'Guardar cita y evaluación');
        save.type = 'submit';
        form.append(save);
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            saveEvaluation(student.estudiante_id, form, save);
        });

        card.append(heading, details, form);
        return card;
    }

    async function saveEvaluation(studentId, form, button) {
        button.disabled = true;
        feedback.classList.remove('is-error');
        feedback.textContent = 'Guardando la evaluación...';
        try {
            const formData = new FormData(form);
            const payload = Object.fromEntries(formData.entries());
            const result = await request(`/api/psicologia/admisiones/${studentId}/evaluacion`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            feedback.textContent = result.mensaje;
        } catch (error) {
            feedback.textContent = error.message;
            feedback.classList.add('is-error');
        } finally {
            button.disabled = false;
        }
    }

    async function loadStudents() {
        try {
            const result = await request('/api/psicologia/admisiones');
            assignment.textContent = `Puesto asignado: ${result.puesto_label}.`;
            studentsContainer.replaceChildren();
            if (!result.estudiantes.length) {
                studentsContainer.append(
                    element('p', 'admissions-empty', 'No hay estudiantes de tu nivel con evaluación autorizada en este momento.')
                );
                return;
            }
            result.estudiantes.forEach((student) => studentsContainer.append(renderStudent(student)));
        } catch (error) {
            studentsContainer.replaceChildren();
            feedback.textContent = error.message;
            feedback.classList.add('is-error');
        }
    }

    document.getElementById('dashboardLogout').addEventListener('click', () => {
        window.ISJBAuth?.cerrarSesion();
    });

    loadStudents();
});
