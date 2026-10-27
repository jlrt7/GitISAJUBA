
document.addEventListener("DOMContentLoaded", () => {

    const studentCount =
        document.getElementById("studentCount");

    const studentsContainer =
        document.getElementById("studentsContainer");

    const studentDocumentsContainer =
        document.getElementById(
            "studentDocumentsContainer"
        );

    const commonNationalityContainer =
        document.getElementById(
            "commonNationalityContainer"
        );

    const commonNationality =
        document.getElementById(
            "commonNationality"
        );

    const nationalityOptions =
        document.querySelectorAll(
            'input[name="misma_nacionalidad"]'
        );


    /* =====================================================
       CAMBIO DE MISMA NACIONALIDAD
       ===================================================== */

    nationalityOptions.forEach(option => {

        option.addEventListener("change", () => {

            if (option.value === "si" && option.checked) {

                commonNationalityContainer.hidden = false;

                commonNationality.required = true;

            }


            if (option.value === "no" && option.checked) {

                commonNationalityContainer.hidden = true;

                commonNationality.required = false;

                commonNationality.value = "";

            }


            generateStudents();

        });

    });


    /* =====================================================
       CAMBIO DE NACIONALIDAD COMÚN
       ===================================================== */

    commonNationality.addEventListener(
        "change",
        generateStudents
    );


    /* =====================================================
       CAMBIO DE CANTIDAD
       ===================================================== */

    studentCount.addEventListener(
        "input",
        generateStudents
    );


    /* =====================================================
       GENERAR ESTUDIANTES
       ===================================================== */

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
            commonNationality.value;


        for (let i = 1; i <= quantity; i++) {

            createStudent(i, sameNationality, selectedNationality);

            createStudentDocuments(i);

        }

    }


    /* =====================================================
       CREAR FORMULARIO DEL ESTUDIANTE
       ===================================================== */

    function createStudent(
        number,
        sameNationality,
        selectedNationality
    ) {

        const studentCard =
            document.createElement("article");

        studentCard.className =
            "student-card";


        studentCard.innerHTML = `

            <div class="student-card-header">

                <div class="student-number">
                    ${number}
                </div>

                <div>

                    <h3>
                        Estudiante ${number}
                    </h3>

                    <p>
                        Información del estudiante
                    </p>

                </div>

            </div>


            <div class="form-grid">


                <!-- NOMBRE -->

                <div class="form-group">

                    <label
                        for="student${number}Nombre"
                    >
                        Nombre
                        <span>*</span>
                    </label>

                    <input
                        type="text"
                        id="student${number}Nombre"
                        name="estudiantes[${number}][nombre]"
                        placeholder="Nombre"
                        required
                    >

                </div>


                <!-- APELLIDOS -->

                <div class="form-group">

                    <label
                        for="student${number}Apellidos"
                    >
                        Apellidos
                        <span>*</span>
                    </label>

                    <input
                        type="text"
                        id="student${number}Apellidos"
                        name="estudiantes[${number}][apellidos]"
                        placeholder="Apellidos"
                        required
                    >

                </div>


                <!-- GRADO -->

                <div class="form-group">

                    <label
                        for="student${number}Grado"
                    >
                        Grado que solicita
                        <span>*</span>
                    </label>

                    <select
                        id="student${number}Grado"
                        name="estudiantes[${number}][grado]"
                        required
                    >

                        <option value="">
                            Seleccione el grado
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


                <!-- COLEGIO -->

                <div class="form-group">

                    <label
                        for="student${number}Colegio"
                    >
                        Colegio o escuela de procedencia
                        <span>*</span>
                    </label>

                    <input
                        type="text"
                        id="student${number}Colegio"
                        name="estudiantes[${number}][colegio]"
                        placeholder="Nombre del centro educativo"
                        required
                    >

                </div>


                <!-- FECHA DE NACIMIENTO -->

                <div class="form-group">

                    <label
                        for="student${number}Nacimiento"
                    >
                        Fecha de nacimiento
                        <span>*</span>
                    </label>

                    <input
                        type="date"
                        id="student${number}Nacimiento"
                        name="estudiantes[${number}][fecha_nacimiento]"
                        required
                    >

                </div>


                <!-- NACIONALIDAD -->

                ${
                    sameNationality
                    ?

                    `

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

                    `

                    :

                    `

                    <div class="form-group">

                        <label
                            for="student${number}Nacionalidad"
                        >
                            Nacionalidad
                            <span>*</span>
                        </label>

                        <select
                            id="student${number}Nacionalidad"
                            name="estudiantes[${number}][nacionalidad]"
                            required
                        >

                            <option value="">
                                Seleccione una nacionalidad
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

                            <option value="Colombiana">
                                Colombiana
                            </option>

                            <option value="Estadounidense">
                                Estadounidense
                            </option>

                            <option value="Española">
                                Española
                            </option>

                            <option value="Otra">
                                Otra
                            </option>

                        </select>

                    </div>

                    `
                }

            </div>

        `;


        studentsContainer.appendChild(
            studentCard
        );

    }


    /* =====================================================
       DOCUMENTOS DE CADA ESTUDIANTE
       ===================================================== */

    function createStudentDocuments(number) {

        const documentCard =
            document.createElement("article");

        documentCard.className =
            "student-document-card";


        documentCard.innerHTML = `

            <div class="student-document-header">

                <div class="student-number">
                    ${number}
                </div>

                <div>

                    <h3>
                        Documentos del estudiante ${number}
                    </h3>

                    <p>
                        Adjunte los documentos requeridos.
                    </p>

                </div>

            </div>


            <div class="documents-grid">


                <!-- ACTA DE NACIMIENTO -->

                <div class="document-upload">

                    <div class="document-upload-icon">
                        📄
                    </div>

                    <div class="document-upload-info">

                        <h3>
                            Acta de nacimiento
                        </h3>

                        <p>
                            Documento requerido
                        </p>

                    </div>

                    <label class="upload-button">

                        Seleccionar archivo

                        <input
                            type="file"
                            name="estudiantes[${number}][acta_nacimiento]"
                            accept=".pdf,.jpg,.jpeg,.png"
                            required
                        >

                    </label>

                </div>


                <!-- BOLETÍN -->

                <div class="document-upload">

                    <div class="document-upload-icon">
                        📑
                    </div>

                    <div class="document-upload-info">

                        <h3>
                            Boletín de notas
                        </h3>

                        <p>
                            Boletín del centro anterior
                        </p>

                    </div>

                    <label class="upload-button">

                        Seleccionar archivo

                        <input
                            type="file"
                            name="estudiantes[${number}][boletin_notas]"
                            accept=".pdf,.jpg,.jpeg,.png"
                            required
                        >

                    </label>

                </div>


                <!-- CARTA DE CONDUCTA -->

                <div class="document-upload">

                    <div class="document-upload-icon">
                        📋
                    </div>

                    <div class="document-upload-info">

                        <h3>
                            Carta de conducta
                        </h3>

                        <p>
                            Carta del centro anterior
                        </p>

                    </div>

                    <label class="upload-button">

                        Seleccionar archivo

                        <input
                            type="file"
                            name="estudiantes[${number}][carta_conducta]"
                            accept=".pdf,.jpg,.jpeg,.png"
                            required
                        >

                    </label>

                </div>


                <!-- CARTA DE PAGO -->

                <div class="document-upload">

                    <div class="document-upload-icon">
                        💳
                    </div>

                    <div class="document-upload-info">

                        <h3>
                            Carta de pago
                        </h3>

                        <p>
                            Carta de pago del centro anterior
                        </p>

                    </div>

                    <label class="upload-button">

                        Seleccionar archivo

                        <input
                            type="file"
                            name="estudiantes[${number}][carta_pago]"
                            accept=".pdf,.jpg,.jpeg,.png"
                            required
                        >

                    </label>

                </div>

            </div>

        `;


        studentDocumentsContainer.appendChild(
            documentCard
        );

    }


    /* =====================================================
       ENVÍO
       ===================================================== */

    const admissionForm =
        document.getElementById(
            "admissionForm"
        );


    admissionForm.addEventListener(
        "submit",
        event => {

            event.preventDefault();

            alert(
                "La solicitud está lista para ser enviada."
            );

        }
    );

});
