
document.addEventListener("DOMContentLoaded", () => {

    const admissionForm = document.getElementById("admissionForm");
    const admissionFormMessage = document.getElementById("admissionFormMessage");
    const studentCount = document.getElementById("studentCount");
    const studentsContainer = document.getElementById("studentsContainer");
    const studentDocumentsContainer =
        document.getElementById("studentDocumentsContainer");

    const commonNationality =
        document.getElementById("commonNationality");
    const commonNationalityContainer =
        document.getElementById("commonNationalityContainer");

    const nationalityQuestion =
        document.querySelectorAll(
            'input[name="misma_nacionalidad"]'
        );


    /* ==========================================================
       CONFIGURACIÓN DE DOCUMENTOS
       ========================================================== */

    const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    const allowedExtensions = [
        ".pdf",
        ".jpg",
        ".jpeg",
        ".png",
        ".webp"
    ];

    const maxFileSize = 5 * 1024 * 1024; // 5 MB
    const gradeLabels = {
        PK: "Prekínder",
        KD: "Kinder",
        PP: "Preprimario",
        "1P": "1ro de Primaria",
        "2P": "2do de Primaria",
        "3P": "3ro de Primaria",
        "4P": "4to de Primaria",
        "5P": "5to de Primaria",
        "6P": "6to de Primaria",
        "1S": "1ro de Secundaria",
        "2S": "2do de Secundaria",
        "3S": "3ro de Secundaria",
        "4S": "4to de Secundaria",
        "5S": "5to de Secundaria",
        "6S": "6to de Secundaria",
        "4T": "4to Técnico Profesional",
        "5T": "5to Técnico Profesional",
        "6T": "6to Técnico Profesional"
    };
    const gradeOptions = Object.entries(gradeLabels)
        .map(([value, label]) => `<option value="${value}">${label}</option>`)
        .join("");
    const technicalModalities = `
        <option value="">Seleccione la modalidad</option>
        <option value="multimedia_comunicacion_visual">Multimedia y Comunicación Visual</option>
        <option value="produccion_audiovisual_escenografia">Producción Audiovisual y Escenografía</option>
    `;


    /* ==========================================================
       FORMATO DEL TAMAÑO
       ========================================================== */

    function formatFileSize(bytes) {

        if (bytes < 1024) {
            return bytes + " B";
        }

        if (bytes < 1024 * 1024) {
            return (bytes / 1024).toFixed(1) + " KB";
        }

        return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    }


    /* ==========================================================
       VALIDAR ARCHIVO
       ========================================================== */

    function validateFile(file) {

        if (!file) {
            return {
                valid: false,
                message: "No se seleccionó ningún archivo."
            };
        }

        const extension =
            "." + file.name.split(".").pop().toLowerCase();

        if (
            !allowedTypes.includes(file.type) &&
            !allowedExtensions.includes(extension)
        ) {
            return {
                valid: false,
                message:
                    "Formato no permitido. Utiliza PDF, JPG, JPEG, PNG o WEBP."
            };
        }

        if (file.size > maxFileSize) {
            return {
                valid: false,
                message:
                    "El archivo supera el tamaño máximo permitido de 5 MB."
            };
        }

        return {
            valid: true
        };
    }


    /* ==========================================================
       PREVISUALIZACIÓN DEL DOCUMENTO
       ========================================================== */

    function createFilePreview(file, input) {

        const container =
            input.closest(".document-upload");

        if (!container) return;


        let oldPreview =
            container.querySelector(".file-preview");

        if (oldPreview) {
            oldPreview.remove();
        }


        const preview =
            document.createElement("div");

        preview.className = "file-preview";


        const icon =
            document.createElement("div");

        icon.className = "file-preview-icon";


        if (file.type === "application/pdf") {
            icon.textContent = "📄";
        } else {
            icon.textContent = "🖼️";
        }


        const information =
            document.createElement("div");

        information.className =
            "file-preview-information";


        const name =
            document.createElement("strong");

        name.textContent = file.name;


        const size =
            document.createElement("span");

        size.textContent =
            formatFileSize(file.size);


        information.appendChild(name);
        information.appendChild(size);


        const removeButton =
            document.createElement("button");

        removeButton.type = "button";
        removeButton.className =
            "file-remove-button";

        removeButton.textContent = "Eliminar";


        removeButton.addEventListener("click", () => {

            input.value = "";

            preview.remove();

        });


        preview.appendChild(icon);
        preview.appendChild(information);
        preview.appendChild(removeButton);


        container.appendChild(preview);


        /* ------------------------------------------------------
           VISTA PREVIA PARA IMÁGENES
           ------------------------------------------------------ */

        if (file.type.startsWith("image/")) {

            const image =
                document.createElement("img");

            image.className =
                "file-image-preview";

            image.alt =
                "Vista previa del documento";


            const reader =
                new FileReader();

            reader.onload = function (event) {

                image.src =
                    event.target.result;

                preview.insertBefore(
                    image,
                    information
                );

            };

            reader.readAsDataURL(file);
        }
    }


    /* ==========================================================
       MANEJAR SELECCIÓN DE ARCHIVOS
       ========================================================== */

    function handleFileInput(input) {

        input.addEventListener("change", () => {

            const file = input.files[0];

            if (!file) {
                return;
            }


            const validation =
                validateFile(file);


            if (!validation.valid) {

                alert(validation.message);

                input.value = "";

                return;
            }


            createFilePreview(file, input);
        });
    }


    /* ==========================================================
       ACTIVAR LOS INPUT FILE EXISTENTES
       ========================================================== */

    function activateFileInputs() {

        const inputs =
            document.querySelectorAll(
                'input[type="file"]'
            );

        inputs.forEach(input => {

            if (
                input.dataset.fileActivated === "true"
            ) {
                return;
            }

            input.dataset.fileActivated = "true";

            handleFileInput(input);
        });
    }


    /* ==========================================================
       GENERAR ESTUDIANTES
       ========================================================== */

    function generateStudents() {

        const quantity =
            parseInt(studentCount.value) || 0;


        studentsContainer.innerHTML = "";
        studentDocumentsContainer.innerHTML = "";


        if (quantity < 1) {
            return;
        }


        const sameNationality =
            document.querySelector(
                'input[name="misma_nacionalidad"]:checked'
            )?.value === "si";


        const selectedNationality =
            commonNationality?.value || "";


        for (
            let i = 1;
            i <= quantity;
            i++
        ) {

            createStudent(
                i,
                sameNationality,
                selectedNationality
            );

            createStudentDocuments(i);
        }


        activateFileInputs();
    }


    /* ==========================================================
       CREAR TARJETA DEL ESTUDIANTE
       ========================================================== */

    function createStudent(
        number,
        sameNationality,
        selectedNationality
    ) {

        const card =
            document.createElement("div");

        card.className =
            "student-card";


        let nationalityField = "";


        if (sameNationality) {

            nationalityField = `
                <div class="form-group">

                    <label>
                        Nacionalidad
                    </label>

                    <input
                        type="text"
                        value="${selectedNationality}"
                        readonly
                    >

                    <input
                        type="hidden"
                        name="estudiantes[${number}][nacionalidad]"
                        value="${selectedNationality}"
                    >

                </div>
            `;

        } else {

            nationalityField = `
                <div class="form-group">

                    <label for="nacionalidad-${number}">
                        Nacionalidad
                    </label>

                    <select
                        id="nacionalidad-${number}"
                        name="estudiantes[${number}][nacionalidad]"
                        required
                    >

                        <option value="">
                            Seleccione
                        </option>

                        <option value="Dominicana">
                            Dominicana
                        </option>

                        <option value="Haitiana">
                            Haitiana
                        </option>

                        <option value="Venezolana">
                            Venezolana
                        </option>

                        <option value="Estadounidense">
                            Estadounidense
                        </option>

                        <option value="Colombiana">
                            Colombiana
                        </option>

                        <option value="Española">
                            Española
                        </option>

                        <option value="Otra">
                            Otra
                        </option>

                    </select>

                </div>
            `;
        }


        card.innerHTML = `

            <div class="student-card-header">

                <span class="student-number">
                    ${number}
                </span>

                <div>
                    <h3>
                        Información del estudiante
                    </h3>

                    <p>
                        Complete los datos correspondientes
                        al estudiante.
                    </p>
                </div>

            </div>


            <div class="form-grid">

                <div class="form-group">

                    <label for="nombre-${number}">
                        Nombre
                    </label>

                    <input
                        type="text"
                        id="nombre-${number}"
                        name="estudiantes[${number}][nombre]"
                        required
                    >

                </div>

                <div class="form-group">

                    <label for="apellidos-${number}">
                        Apellidos
                    </label>

                    <input
                        type="text"
                        id="apellidos-${number}"
                        name="estudiantes[${number}][apellidos]"
                        required
                    >

                </div>


                <div class="form-group">

                    <label for="grado-${number}">
                        Grado solicitado
                    </label>

                    <select
                        id="grado-${number}"
                        name="estudiantes[${number}][grado]"
                        required
                    >

                        <option value="">
                            Seleccione
                        </option>

                        ${gradeOptions}

                    </select>

                </div>

                <div class="form-group form-full">
                    <label>
                        ¿El estudiante ha estudiado antes en el centro?
                        <span>*</span>
                    </label>
                    <div class="yes-no-options">
                        <label class="radio-option">
                            <input type="radio" name="estudiantes[${number}][estudio_previo]" value="si" required>
                            <span>Sí</span>
                        </label>
                        <label class="radio-option">
                            <input type="radio" name="estudiantes[${number}][estudio_previo]" value="no" required>
                            <span>No</span>
                        </label>
                    </div>
                </div>

                <div id="student${number}PreviousStudyFields" class="form-group form-full" hidden>
                    <label for="student${number}PreviousGrade">Grado cursado en el centro</label>
                    <select id="student${number}PreviousGrade" name="estudiantes[${number}][grado_previo]">
                        <option value="">Seleccione el grado</option>
                        ${gradeOptions}
                    </select>
                    <label for="student${number}PreviousYear">Año en que estudió</label>
                    <input type="number" id="student${number}PreviousYear" name="estudiantes[${number}][anio_previo]" min="1950" max="${new Date().getFullYear()}" step="1">
                </div>

                <div id="student${number}TechnicalFields" class="form-group form-full" hidden>
                    <label for="student${number}TechnicalModality">Modalidad/título técnico profesional solicitado</label>
                    <select id="student${number}TechnicalModality" name="estudiantes[${number}][modalidad_tecnica]">
                        ${technicalModalities}
                    </select>
                    <div id="student${number}PreviousTechnicalField" hidden>
                        <label for="student${number}PreviousModality">Título profesional de procedencia</label>
                        <select id="student${number}PreviousModality" name="estudiantes[${number}][modalidad_previa]">
                            ${technicalModalities}
                        </select>
                        <small>Para 5to o 6to Técnico debe coincidir con el título solicitado.</small>
                    </div>
                </div>

                <div class="form-group">

                    <label for="colegio-${number}">
                        Colegio de procedencia
                    </label>

                    <input
                        type="text"
                        id="colegio-${number}"
                        name="estudiantes[${number}][colegio]"
                        required
                    >

                </div>


                <div class="form-group">

                    <label for="fecha-${number}">
                        Fecha de nacimiento
                    </label>

                    <input
                        type="date"
                        id="fecha-${number}"
                        name="estudiantes[${number}][fecha_nacimiento]"
                        required
                    >

                </div>


                ${nationalityField}

            </div>
        `;


        studentsContainer.appendChild(card);

        const gradeSelect = card.querySelector(`#grado-${number}`);
        const technicalFields = card.querySelector(`#student${number}TechnicalFields`);
        const modalitySelect = card.querySelector(`#student${number}TechnicalModality`);
        const previousTechnicalField = card.querySelector(`#student${number}PreviousTechnicalField`);
        const previousModalitySelect = card.querySelector(`#student${number}PreviousModality`);
        const previousStudyFields = card.querySelector(`#student${number}PreviousStudyFields`);
        const previousGradeSelect = card.querySelector(`#student${number}PreviousGrade`);
        const previousYearInput = card.querySelector(`#student${number}PreviousYear`);

        gradeSelect.addEventListener("change", () => {
            const isTechnical = gradeSelect.value.endsWith("T");
            const requiresPriorTitle = ["5T", "6T"].includes(gradeSelect.value);
            technicalFields.hidden = !isTechnical;
            modalitySelect.required = isTechnical;
            previousTechnicalField.hidden = !requiresPriorTitle;
            previousModalitySelect.required = requiresPriorTitle;
            if (!isTechnical) {
                modalitySelect.value = "";
                previousModalitySelect.value = "";
            } else if (!requiresPriorTitle) {
                previousModalitySelect.value = "";
            }
        });

        card.querySelectorAll(`input[name="estudiantes[${number}][estudio_previo]"]`)
            .forEach((radio) => {
                radio.addEventListener("change", () => {
                    const studiedHere = radio.value === "si" && radio.checked;
                    previousStudyFields.hidden = !studiedHere;
                    previousGradeSelect.required = studiedHere;
                    previousYearInput.required = studiedHere;
                    if (!studiedHere) {
                        previousGradeSelect.value = "";
                        previousYearInput.value = "";
                    }
                });
            });
    }


    /* ==========================================================
       DOCUMENTOS DEL ESTUDIANTE
       ========================================================== */

    function createStudentDocuments(number) {

        const card =
            document.createElement("div");

        card.className =
            "student-document-card";


        card.innerHTML = `

            <div class="student-document-header">

                <span class="student-number">
                    ${number}
                </span>

                <div>

                    <h3>
                        Documentos del estudiante
                    </h3>

                    <p>
                        Adjunte los documentos correspondientes
                        a este estudiante.
                    </p>

                </div>

            </div>


            <div class="documents-grid">


                <div class="document-upload">

                    <label>
                        Acta de nacimiento
                    </label>

                    <p>
                        PDF, JPG, JPEG, PNG o WEBP.
                        Máximo 5 MB.
                    </p>

                    <label class="upload-button">

                        📎 Seleccionar archivo

                        <input
                            type="file"
                            name="estudiantes[${number}][acta_nacimiento]"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                            required
                        >

                    </label>

                </div>


                <div class="document-upload">

                    <label>
                        Boletín de notas
                    </label>

                    <p>
                        PDF, JPG, JPEG, PNG o WEBP.
                        Máximo 5 MB.
                    </p>

                    <label class="upload-button">

                        📎 Seleccionar archivo

                        <input
                            type="file"
                            name="estudiantes[${number}][boletin_notas]"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                            required
                        >

                    </label>

                </div>


                <div class="document-upload">

                    <label>
                        Carta de conducta
                    </label>

                    <p>
                        PDF, JPG, JPEG, PNG o WEBP.
                        Máximo 5 MB.
                    </p>

                    <label class="upload-button">

                        📎 Seleccionar archivo

                        <input
                            type="file"
                            name="estudiantes[${number}][carta_conducta]"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                            required
                        >

                    </label>

                </div>


                <div class="document-upload">

                    <label>
                        Carta de pago
                    </label>

                    <p>
                        PDF, JPG, JPEG, PNG o WEBP.
                        Máximo 5 MB.
                    </p>

                    <label class="upload-button">

                        📎 Seleccionar archivo

                        <input
                            type="file"
                            name="estudiantes[${number}][carta_pago]"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                            required
                        >

                    </label>

                </div>

                <div id="technical-proof-${number}" class="document-upload" hidden>
                    <label>Constancia del título técnico profesional de procedencia</label>
                    <p>Obligatoria para solicitudes de 5to o 6to Técnico. Debe demostrar que procede del mismo título profesional.</p>
                    <label class="upload-button">
                        📎 Seleccionar archivo
                        <input
                            type="file"
                            name="estudiantes[${number}][titulo_tecnico_previo]"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                        >
                    </label>
                </div>

            </div>
        `;


        studentDocumentsContainer.appendChild(card);

        const gradeSelect = studentsContainer.querySelector(`#grado-${number}`);
        const proofContainer = card.querySelector(`#technical-proof-${number}`);
        const proofInput = proofContainer.querySelector('input[type="file"]');
        const updateTechnicalProof = () => {
            const required = ["5T", "6T"].includes(gradeSelect.value);
            proofContainer.hidden = !required;
            proofInput.required = required;
            if (!required) proofInput.value = "";
        };
        gradeSelect.addEventListener("change", updateTechnicalProof);
    }


    /* ==========================================================
       NACIONALIDAD
       ========================================================== */

    nationalityQuestion.forEach(radio => {

        radio.addEventListener("change", () => {
            const sharedNationality = radio.value === "si" && radio.checked;
            commonNationalityContainer.hidden = !sharedNationality;
            commonNationality.required = sharedNationality;
            if (!sharedNationality) commonNationality.value = "";

            generateStudents();
        });
    });


    commonNationality?.addEventListener(
        "change",
        generateStudents
    );


    studentCount?.addEventListener(
        "input",
        generateStudents
    );


    /* ==========================================================
       DOCUMENTOS DEL SOLICITANTE
       ========================================================== */

    activateFileInputs();

    function collectStudents() {
        return Array.from(studentsContainer.querySelectorAll(".student-card")).map((card, index) => {
            const number = index + 1;
            const field = (name) => card.querySelector(`[name="estudiantes[${number}][${name}]"]`)?.value || "";
            const studyResponse = card.querySelector(
                `input[name="estudiantes[${number}][estudio_previo]"]:checked`
            )?.value || "";

            return {
                nombre: field("nombre"),
                apellidos: field("apellidos"),
                grado: field("grado"),
                colegio: field("colegio"),
                fecha_nacimiento: field("fecha_nacimiento"),
                nacionalidad: field("nacionalidad"),
                estudio_previo: studyResponse,
                grado_previo: field("grado_previo"),
                anio_previo: field("anio_previo"),
                modalidad_tecnica: field("modalidad_tecnica"),
                modalidad_previa: field("modalidad_previa")
            };
        });
    }


    /* ==========================================================
       ENVÍO DEL FORMULARIO
       ========================================================== */

    admissionForm?.addEventListener(
        "submit",
        async function (event) {
            event.preventDefault();

            if (!admissionForm.checkValidity()) {
                admissionForm.reportValidity();
                return;
            }

            const files =
                admissionForm.querySelectorAll(
                    'input[type="file"]'
                );

            let valid = true;
            files.forEach(input => {
                const file =
                    input.files[0];
                if (!file) {
                    return;
                }

                const validation =
                    validateFile(file);
                if (!validation.valid) {
                    alert(
                        `${input.name}\n\n${validation.message}`
                    );
                    valid = false;
                }
            });

            if (!valid) {
                return;
            }

            const submitButton = admissionForm.querySelector('button[type="submit"]');
            const originalButtonText = submitButton.textContent;
            const formData = new FormData(admissionForm);
            Array.from(formData.entries()).forEach(([name, value]) => {
                if (value instanceof File && !value.name && value.size === 0) {
                    formData.delete(name);
                }
            });
            formData.set("estudiantes_json", JSON.stringify(collectStudents()));
            submitButton.disabled = true;
            submitButton.textContent = "Enviando solicitud...";
            admissionFormMessage.textContent = "";
            admissionFormMessage.classList.remove("is-error");

            try {
                const response = await fetch("/api/admisiones", {
                    method: "POST",
                    body: formData,
                    credentials: "same-origin"
                });
                const result = await response.json();
                if (!response.ok || !result.ok) {
                    throw new Error(result.mensaje || "No se pudo enviar la solicitud.");
                }

                const statusLink = document.createElement("a");
                statusLink.href = `/paginas/estado-admision.html?codigo=${encodeURIComponent(result.codigo)}`;
                statusLink.textContent = "Consultar el estado de la solicitud";

                const code = document.createElement("strong");
                code.textContent = `Folio de admisión: ${result.codigo}`;
                const message = document.createElement("p");
                message.textContent = result.mensaje;
                admissionFormMessage.replaceChildren(code, message, statusLink);

                const unconfigured = (result.notificaciones || [])
                    .filter((channel) => channel.estado !== "enviado")
                    .map((channel) => ({
                        channel: channel.canal === "whatsapp" ? "WhatsApp" : "correo",
                        status: channel.estado
                    }));
                if (unconfigured.length) {
                    const warning = document.createElement("p");
                    warning.textContent = `El proceso ya está disponible en la página de estado. ${unconfigured.map(({ channel, status }) => status === "no_configurado"
                        ? `Falta configurar ${channel}.`
                        : `No se pudo enviar la notificación por ${channel}; el equipo debe revisar la configuración.`).join(" ")}`;
                    admissionFormMessage.append(warning);
                }
                submitButton.textContent = "Solicitud enviada";
            } catch (error) {
                admissionFormMessage.textContent = error.message || "No fue posible enviar la solicitud. Inténtalo nuevamente.";
                admissionFormMessage.classList.add("is-error");
                submitButton.disabled = false;
                submitButton.textContent = originalButtonText;
            }
        }
    );


    /* ==========================================================
       ESTADO INICIAL
       ========================================================== */

    const initialRadio =
        document.querySelector(
            'input[name="misma_nacionalidad"]:checked'
        );

    if (initialRadio) {
        const sharedNationality = initialRadio.value === "si";
        commonNationalityContainer.hidden = !sharedNationality;
        commonNationality.required = sharedNationality;
        if (!sharedNationality) commonNationality.value = "";
    }

});
