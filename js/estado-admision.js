
document.addEventListener("DOMContentLoaded", () => {

    const statusForm =
        document.getElementById("statusForm");

    const applicationNumber =
        document.getElementById("applicationNumber");

    const statusResult =
        document.getElementById("statusResult");


    statusForm.addEventListener(
        "submit",
        function (event) {

            event.preventDefault();


            const number =
                applicationNumber.value
                    .trim()
                    .toUpperCase();


            if (!number) {

                applicationNumber.focus();

                return;
            }


            /*
             * SIMULACIÓN
             *
             * Posteriormente sustituiremos esta sección
             * por una petición fetch() a:
             *
             * GET /api/admisiones/ADM-2026-00001
             */


            document.getElementById(
                "resultApplicationNumber"
            ).textContent = number;


            document.getElementById(
                "resultApplicant"
            ).textContent =
                "Nombre del solicitante";


            document.getElementById(
                "resultDate"
            ).textContent =
                "02/09/2026";


            document.getElementById(
                "resultStudents"
            ).textContent =
                "2 estudiantes";


            document.getElementById(
                "resultUpdated"
            ).textContent =
                "02/09/2026";


            /* ----------------------------------------------
               ESTUDIANTES DE EJEMPLO
               ---------------------------------------------- */

            const studentsList =
                document.getElementById(
                    "resultStudentsList"
                );


            studentsList.innerHTML = `

                <div class="status-student-item">

                    <div class="status-student-number">
                        1
                    </div>

                    <div class="status-student-name">
                        Estudiante de ejemplo
                    </div>

                    <div class="status-student-grade">
                        5to de Primaria
                    </div>

                </div>


                <div class="status-student-item">

                    <div class="status-student-number">
                        2
                    </div>

                    <div class="status-student-name">
                        Segundo estudiante
                    </div>

                    <div class="status-student-grade">
                        1ro de Secundaria
                    </div>

                </div>

            `;


            /* ----------------------------------------------
               MOSTRAR RESULTADO
               ---------------------------------------------- */

            statusResult.hidden = false;


            statusResult.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        }
    );

});

