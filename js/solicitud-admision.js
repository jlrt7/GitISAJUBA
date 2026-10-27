
document.addEventListener("DOMContentLoaded", () => {

    const admissionForm = document.getElementById("admissionForm");
    const studentCount = document.getElementById("studentCount");
    const studentsContainer = document.getElementById("studentsContainer");
    const studentDocumentsContainer =
        document.getElementById("studentDocumentsContainer");

    const commonNationality =
        document.getElementById("commonNationality");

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

                        <option value="Inicial">
                            Nivel Inicial
                        </option>

                        <option value="1ro Primaria">
                            1ro de Primaria
                        </option>

                        <option value="2do Primaria">
                            2do de Primaria
                        </option>

                        <option value="3ro Primaria">
                            3ro de Primaria
                        </option>

                        <option value="4to Primaria">
                            4to de Primaria
                        </option>

                        <option value="5to Primaria">
                            5to de Primaria
                        </option>

                        <option value="6to Primaria">
                            6to de Primaria
                        </option>

                        <option value="1ro Secundaria">
                            1ro de Secundaria
                        </option>

                        <option value="2do Secundaria">
                            2do de Secundaria
                        </option>

                        <option value="3ro Secundaria">
                            3ro de Secundaria
                        </option>

                        <option value="4to Secundaria">
                            4to de Secundaria
                        </option>

                        <option value="5to Secundaria">
                            5to de Secundaria
                        </option>

                        <option value="6to Secundaria">
                            6to de Secundaria
                        </option>

                    </select>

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

            </div>
        `;


        studentDocumentsContainer.appendChild(card);
    }


    /* ==========================================================
       NACIONALIDAD
       ========================================================== */

    nationalityQuestion.forEach(radio => {

        radio.addEventListener("change", () => {

            if (radio.value === "si") {

                commonNationality
                    ?.closest(".form-group")
                    ?.classList.remove("hidden");

            } else {

                commonNationality
                    ?.closest(".form-group")
                    ?.classList.add("hidden");
            }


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


    /* ==========================================================
       ENVÍO DEL FORMULARIO
       ========================================================== */

    admissionForm?.addEventListener(
        "submit",
        function (event) {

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


            alert(
                "La solicitud ha sido validada correctamente.\n\n" +
                "El siguiente paso será enviarla al sistema."
            );


            /*
             * AQUÍ CONECTAREMOS POSTERIORMENTE
             * EL FORMULARIO CON EL BACKEND:
             *
             * fetch("/api/admisiones", {
             *     method: "POST",
             *     body: new FormData(admissionForm)
             * });
             */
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

        if (initialRadio.value === "si") {

            commonNationality
                ?.closest(".form-group")
                ?.classList.remove("hidden");

        } else {

            commonNationality
                ?.closest(".form-group")
                ?.classList.add("hidden");
        }
    }

});
