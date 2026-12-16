document.addEventListener("DOMContentLoaded", () => {
    const list = document.getElementById("admissionsList");
    const detail = document.getElementById("admissionDetail");
    const feedback = document.getElementById("admissionsFeedback");
    let activeId = null;
    let applications = [];

    const stateLabels = {
        revision_documentos: "En revisión de documentos",
        documentos_pendientes: "Documentos por completar",
        documentacion_revisada: "Documentación revisada",
        evaluacion_autorizada: "Evaluación autorizada",
        declinada: "Declinada"
    };

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    async function request(url, options = {}) {
        const response = await fetch(url, {
            credentials: "same-origin",
            cache: "no-store",
            ...options
        });
        const result = await response.json();
        if (response.status === 401) {
            window.location.assign("/login");
        }
        if (!response.ok || !result.ok) {
            throw new Error(result.mensaje || "No fue posible completar la solicitud.");
        }
        return result;
    }

    function renderList() {
        list.replaceChildren();
        if (!applications.length) {
            list.append(element("p", "admissions-empty", "Todavía no hay solicitudes de admisión."));
            return;
        }

        applications.forEach((application) => {
            const button = element("button", "admission-list-item");
            button.type = "button";
            if (application.id === activeId) button.classList.add("is-active");
            button.append(
                element("strong", "", application.codigo),
                element("span", "", application.solicitante_nombre),
                element("span", "", stateLabels[application.estado] || application.estado),
                element(
                    "small",
                    "",
                    `${application.cantidad_estudiantes} estudiante(s) · ${application.documentos_por_revisar} por revisar · ${application.documentos_por_corregir} por corregir`
                )
            );
            button.addEventListener("click", () => loadDetail(application.id));
            list.append(button);
        });
    }

    function addMetadata(container, label, value) {
        const item = element("div");
        item.append(element("span", "", label), element("strong", "", value || "—"));
        container.append(item);
    }

    function addStudentCard(student, documents, applicationId) {
        const card = element("article", "admission-student-card");
        const information = element("div", "admission-student-information");
        information.append(
            element("h3", "", `Estudiante ${student.numero}: ${student.nombre} ${student.apellidos}`),
            element("p", "", `Grado solicitado: ${student.grado_label}`),
            element("p", "", `Centro de procedencia: ${student.colegio_procedencia}`),
            element("p", "", student.estudio_previo
                ? `Estudió antes en ISJB: ${student.grado_previo_label}, ${student.anio_previo}`
                : "No había estudiado antes en ISJB.")
        );
        if (student.modalidad_tecnica_label) {
            information.append(element("p", "", `Modalidad: ${student.modalidad_tecnica_label}`));
        }
        if (student.modalidad_previa_label) {
            information.append(element("p", "", `Título profesional de procedencia: ${student.modalidad_previa_label}`));
        }
        const documentList = element("div", "admission-documents");
        if (documents.length) {
            documents.forEach((document) => {
                documentList.append(addDocumentCard(document, applicationId));
            });
        } else {
            documentList.append(element("p", "admission-documents-empty", "No hay documentos registrados para este estudiante."));
        }
        card.append(information, element("h4", "admission-student-documents-heading", "Documentos del estudiante"), documentList);
        return card;
    }

    function addDocumentCard(docItem, applicationId) {
        const card = element("article", "admission-document-card");
        const reviewLabels = {
            pendiente: "Pendiente",
            correcto: "Correcto",
            corregir: "Requiere corrección"
        };
        const heading = element("div");
        heading.append(
            element("h3", "", docItem.etiqueta),
            element("span", "admission-document-state", reviewLabels[docItem.estado_revision] || docItem.estado_revision)
        );
        const link = element("a", "", `Abrir ${docItem.nombre_original}`);
        link.href = `/api/admisiones/registro/${applicationId}/documentos/${docItem.id}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const metadata = element(
            "span",
            "admission-document-meta",
            `${docItem.mime_type} · ${(docItem.tamano_bytes / 1024 / 1024).toFixed(2)} MB · versión ${docItem.version}`
        );
        const review = element("div", "admission-document-review");
        const select = document.createElement("select");
        select.setAttribute("aria-label", `Revisión de ${docItem.etiqueta}`);
        [
            ["pendiente", "Sin revisar"],
            ["correcto", "Documento correcto"],
            ["corregir", "Solicitar nueva carga"]
        ].forEach(([value, label]) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = label;
            select.append(option);
        });
        select.value = docItem.estado_revision;
        const observation = document.createElement("textarea");
        observation.placeholder = "Observación para el solicitante si debe cargarlo nuevamente";
        observation.value = docItem.observacion || "";
        observation.hidden = select.value !== "corregir";
        select.addEventListener("change", () => {
            observation.hidden = select.value !== "corregir";
            observation.required = select.value === "corregir";
        });
        observation.required = select.value === "corregir";
        review.append(select, observation);
        card.append(heading, link, metadata, review);
        card.dataset.documentId = docItem.id;
        return card;
    }

    function renderDetail(application) {
        detail.replaceChildren();
        const header = element("div");
        header.append(
            element("h2", "", `Solicitud ${application.codigo}`),
            element("p", "", stateLabels[application.estado] || application.estado),
            element("p", "", application.mensaje_actual)
        );

        const metadata = element("div", "admission-meta-grid");
        addMetadata(metadata, "Solicitante", application.solicitante_nombre);
        addMetadata(metadata, "Documento", `${application.tipo_documento}: ${application.numero_documento}`);
        addMetadata(metadata, "Parentesco", application.parentesco);
        addMetadata(metadata, "Correo", application.correo);
        addMetadata(metadata, "Teléfono", application.telefono);
        addMetadata(metadata, "WhatsApp", application.whatsapp);
        addMetadata(metadata, "Solicitud recibida", new Date(application.fecha_creacion).toLocaleString("es-DO"));

        const applicantDocuments = element("section", "admission-section");
        applicantDocuments.append(element("h2", "", "Documentos del solicitante"));
        const applicantDocumentList = element("div", "admission-documents");
        const applicantDocumentsList = application.documentos.filter((document) => !document.numero_estudiante);
        if (applicantDocumentsList.length) {
            applicantDocumentsList.forEach((document) => {
                applicantDocumentList.append(addDocumentCard(document, application.id));
            });
        } else {
            applicantDocumentList.append(element("p", "admission-documents-empty", "No hay documentos registrados para el solicitante."));
        }
        applicantDocuments.append(applicantDocumentList);

        const students = element("section", "admission-section");
        students.append(element("h2", "", "Estudiantes y sus documentos"));
        const studentGrid = element("div", "admission-student-grid");
        application.estudiantes.forEach((student) => {
            const studentDocuments = application.documentos.filter(
                (document) => document.numero_estudiante === student.numero
            );
            studentGrid.append(addStudentCard(student, studentDocuments, application.id));
        });
        students.append(studentGrid);

        const form = element("section", "admission-section");
        form.append(element("h2", "", "Decisión de Registro y Control Académico"));
        const observation = document.createElement("textarea");
        observation.className = "admission-review-note";
        observation.placeholder = "Observación general, obligatoria si declinas la solicitud";
        observation.maxLength = 1000;
        observation.setAttribute("aria-label", "Observación general");
        const actions = element("div", "admission-review-actions");
        [
            ["guardar_revision", "Guardar revisión"],
            ["solicitar_correccion", "Solicitar documentos corregidos"],
            ["autorizar_evaluacion", "Autorizar evaluación"],
            ["declinar", "Declinar solicitud"]
        ].forEach(([action, label]) => {
            const button = element("button", "", label);
            button.type = "button";
            button.dataset.action = action;
            button.disabled = ["declinada", "evaluacion_autorizada"].includes(application.estado);
            button.addEventListener("click", () => submitReview(application.id, action, observation, actions));
            actions.append(button);
        });
        form.append(observation, actions);
        detail.append(header, metadata, applicantDocuments, students, form);
    }

    async function loadDetail(id) {
        activeId = id;
        renderList();
        feedback.textContent = "";
        try {
            const result = await request(`/api/admisiones/registro/${id}`);
            renderDetail(result.solicitud);
        } catch (error) {
            feedback.textContent = error.message;
            feedback.classList.add("is-error");
        }
    }

    async function submitReview(id, action, generalObservation, buttons) {
        if (action === "declinar" && !generalObservation.value.trim()) {
            generalObservation.focus();
            feedback.textContent = "Escribe el motivo de la declinación.";
            feedback.classList.add("is-error");
            return;
        }
        if (action === "declinar" && !window.confirm("¿Estás seguro de declinar esta solicitud? El proceso quedará cerrado.")) {
            return;
        }
        if (action === "autorizar_evaluacion" && !window.confirm("¿Confirmas que la documentación está correcta y autorizas la evaluación?")) {
            return;
        }

        const documents = Array.from(detail.querySelectorAll(".admission-document-card"))
            .map((card) => ({
                id: Number(card.dataset.documentId),
                decision: card.querySelector("select").value,
                observacion: card.querySelector("textarea").value.trim()
            }))
            .filter((document) => document.decision !== "pendiente");

        for (const document of documents) {
            if (document.decision === "corregir" && !document.observacion) {
                feedback.textContent = "Cada documento que debe cargarse nuevamente necesita una observación.";
                feedback.classList.add("is-error");
                return;
            }
        }

        buttons.querySelectorAll("button").forEach((button) => {
            button.disabled = true;
        });
        feedback.classList.remove("is-error");
        feedback.textContent = "Guardando la revisión...";
        try {
            const result = await request(`/api/admisiones/registro/${id}/revision`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    accion: action,
                    observacion: generalObservation.value.trim(),
                    documentos: documents
                })
            });
            const unavailable = (result.notificaciones || [])
                .filter((item) => item.estado !== "enviado")
                .map((item) => item.canal === "whatsapp" ? "WhatsApp" : "correo");
            const successMessage = unavailable.length
                ? `${result.mensaje} La notificación por ${unavailable.join(" y ")} no está disponible; configura el canal correspondiente.`
                : result.mensaje;
            await loadApplications(id);
            feedback.textContent = successMessage;
        } catch (error) {
            feedback.textContent = error.message;
            feedback.classList.add("is-error");
            buttons.querySelectorAll("button").forEach((button) => {
                button.disabled = false;
            });
        }
    }

    async function loadApplications(preferredId = null) {
        try {
            const result = await request("/api/admisiones/registro");
            applications = result.solicitudes;
            activeId = preferredId || activeId;
            if (!applications.some((application) => application.id === activeId)) {
                activeId = applications[0]?.id || null;
            }
            renderList();
            if (activeId) {
                const selected = applications.find((application) => application.id === activeId);
                if (selected) await loadDetail(selected.id);
            } else {
                detail.replaceChildren(
                    element("div", "admissions-empty", "Todavía no hay solicitudes de admisión.")
                );
            }
        } catch (error) {
            feedback.textContent = error.message;
            feedback.classList.add("is-error");
        }
    }

    document.getElementById("dashboardLogout").addEventListener("click", () => {
        window.ISJBAuth?.cerrarSesion();
    });

    loadApplications();
});
