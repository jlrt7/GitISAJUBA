document.addEventListener("DOMContentLoaded", () => {
    const statusForm = document.getElementById("statusForm");
    const applicationNumber = document.getElementById("applicationNumber");
    const statusResult = document.getElementById("statusResult");
    const correctionForm = document.getElementById("correctionForm");
    const correctionDocuments = document.getElementById("correctionDocuments");
    const correctionMessage = document.getElementById("correctionMessage");
    let activeCode = "";

    const statusLabels = {
        revision_documentos: "En revisión de documentos",
        documentos_pendientes: "Debes completar documentos",
        documentacion_revisada: "Documentación revisada",
        evaluacion_autorizada: "Evaluación autorizada",
        declinada: "Solicitud declinada"
    };

    function formatDate(value) {
        if (!value) return "—";
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? "—"
            : new Intl.DateTimeFormat("es-DO", { dateStyle: "medium" }).format(date);
    }

    function normalizeApplicationCode(value) {
        const code = value.trim().toUpperCase();
        const compact = code.replace(/[\s-]/g, "");
        if (/^ADM[0-9A-HJKMNP-TV-Z]{16}$/.test(compact)) {
            return `ADM-${compact.slice(3).match(/.{4}/g).join("-")}`;
        }
        const dateCode = /^ADM(\d{4})(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)(\d{2})(\d{2,})$/.exec(compact);
        if (dateCode) {
            return `ADM-${dateCode[1]}-${dateCode[2]}-${dateCode[3]}-${dateCode[4]}`;
        }
        return code;
    }

    function renderStudents(students) {
        const list = document.getElementById("resultStudentsList");
        list.replaceChildren();

        students.forEach((student) => {
            const item = document.createElement("div");
            item.className = "status-student-item";
            const number = document.createElement("div");
            number.className = "status-student-number";
            number.textContent = String(student.numero);
            const name = document.createElement("div");
            name.className = "status-student-name";
            name.textContent = `${student.nombre} ${student.apellidos}`;
            const grade = document.createElement("div");
            grade.className = "status-student-grade";
            grade.textContent = student.gradoLabel;
            item.append(number, name, grade);

            if (student.estudioPrevio) {
                const previous = document.createElement("p");
                previous.textContent = `Estudios previos en el centro: ${student.gradoPrevioLabel}, ${student.anioPrevio}.`;
                item.append(previous);
            }
            if (student.modalidadTecnica) {
                const modality = document.createElement("p");
                modality.textContent = `Modalidad: ${student.modalidadTecnica}`;
                item.append(modality);
            }
            list.append(item);
        });
    }

    function renderTimeline(status) {
        const steps = Array.from(statusResult.querySelectorAll(".status-step"));
        const currentStep = status === "evaluacion_autorizada" || status === "documentacion_revisada"
            ? 3
            : 2;

        steps.forEach((step, index) => {
            const number = index + 1;
            step.classList.remove("completed", "active");
            if (number < currentStep) {
                step.classList.add("completed");
                step.querySelector(".status-step-marker").textContent = "✓";
            } else if (number === currentStep) {
                step.classList.add("active");
                step.querySelector(".status-step-marker").textContent = String(number);
            } else {
                step.querySelector(".status-step-marker").textContent = String(number);
            }
        });

        const evaluationDescription = steps[2]?.querySelector("p");
        if (evaluationDescription) {
            evaluationDescription.textContent = status === "evaluacion_autorizada"
                ? "Tu documentación fue aprobada. Psicología informará la fecha de evaluación."
                : "La evaluación se coordinará después de revisar la documentación.";
        }
    }

    function renderCorrectionForm(solicitud) {
        const pending = solicitud.documentosPendientes || [];
        correctionDocuments.replaceChildren();
        correctionMessage.textContent = "";
        correctionForm.hidden = solicitud.estado !== "documentos_pendientes" || pending.length === 0;

        pending.forEach((pendingDocument) => {
            const field = document.createElement("div");
            field.className = "form-group";
            const label = document.createElement("label");
            label.textContent = `${pendingDocument.estudiante ? `Estudiante ${pendingDocument.estudiante}: ` : ""}${pendingDocument.etiqueta}`;
            const note = document.createElement("p");
            note.textContent = pendingDocument.observacion || "Vuelve a cargar este documento en un archivo legible.";
            const input = document.createElement("input");
            input.type = "file";
            input.name = `documento_${pendingDocument.id}`;
            input.accept = ".pdf,.jpg,.jpeg,.png,.webp";
            input.required = true;
            field.append(label, note, input);
            correctionDocuments.append(field);
        });
    }

    function renderStatus(solicitud) {
        document.getElementById("resultApplicationNumber").textContent = solicitud.codigo;
        document.getElementById("resultApplicant").textContent = solicitud.solicitante;
        document.getElementById("resultDate").textContent = formatDate(solicitud.fechaCreacion);
        document.getElementById("resultStudents").textContent =
            `${solicitud.cantidadEstudiantes} ${solicitud.cantidadEstudiantes === 1 ? "estudiante" : "estudiantes"}`;
        document.getElementById("resultUpdated").textContent = formatDate(solicitud.fechaActualizacion);

        const status = document.getElementById("applicationStatus");
        status.textContent = statusLabels[solicitud.estado] || "En proceso";
        status.className = `application-status ${solicitud.estado === "declinada" ? "status-declined" : "status-review"}`;

        const message = document.getElementById("statusMessage");
        message.querySelector("strong").textContent = statusLabels[solicitud.estado] || "Proceso de admisión";
        message.querySelector("p").textContent = solicitud.mensaje;
        renderStudents(solicitud.estudiantes);
        renderTimeline(solicitud.estado);
        renderCorrectionForm(solicitud);
        statusResult.hidden = false;
    }

    async function consultar(codigo) {
        const lookupMessage = document.getElementById("statusLookupMessage");
        lookupMessage.textContent = "";
        lookupMessage.classList.remove("is-error");
        try {
            const response = await fetch(`/api/admisiones/${encodeURIComponent(codigo)}`, {
                credentials: "same-origin",
                cache: "no-store"
            });
            const result = await response.json();
            if (!response.ok || !result.ok) {
                throw new Error(result.mensaje || "No se pudo consultar la solicitud.");
            }
            activeCode = result.solicitud.codigo;
            renderStatus(result.solicitud);
            statusResult.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (error) {
            statusResult.hidden = true;
            lookupMessage.textContent = error.message || "No fue posible consultar la solicitud.";
            lookupMessage.classList.add("is-error");
        }
    }

    statusForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const code = normalizeApplicationCode(applicationNumber.value);
        if (code) consultar(code);
    });

    correctionForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!correctionForm.reportValidity()) return;

        const button = correctionForm.querySelector('button[type="submit"]');
        button.disabled = true;
        correctionMessage.textContent = "Enviando documentos...";
        try {
            const response = await fetch(`/api/admisiones/${encodeURIComponent(activeCode)}/documentos`, {
                method: "POST",
                body: new FormData(correctionForm),
                credentials: "same-origin"
            });
            const result = await response.json();
            if (!response.ok || !result.ok) {
                throw new Error(result.mensaje || "No se pudieron enviar los documentos.");
            }
            correctionMessage.textContent = result.mensaje;
            await consultar(activeCode);
            const unavailable = (result.notificaciones || [])
                .filter((channel) => channel.estado !== "enviado")
                .map((channel) => channel.canal === "whatsapp" ? "WhatsApp" : "correo");
            if (unavailable.length) {
                document.getElementById("statusLookupMessage").textContent =
                    `La actualización quedó registrada en la página de estado, pero no se pudo notificar por ${unavailable.join(" y ")}.`;
            }
        } catch (error) {
            correctionMessage.textContent = error.message || "No fue posible enviar los documentos.";
        } finally {
            button.disabled = false;
        }
    });

    const initialCode = new URLSearchParams(window.location.search).get("codigo");
    if (initialCode) {
        applicationNumber.value = normalizeApplicationCode(initialCode);
    }
});
