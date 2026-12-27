


    // =====================================================
    // POP-UP DE ADMISIÓN
    // =====================================================

    const admissionModal =
        document.getElementById("admissionModal");

    const closeAdmissionModal =
        document.getElementById("closeAdmissionModal");

    const cancelAdmissionModal =
        document.getElementById("cancelAdmissionModal");

    const admissionModalOverlay =
        document.getElementById("admissionModalOverlay");

    const admissionButtons =
        document.querySelectorAll("[data-admission-modal]");


    // =====================================================
    // ABRIR POP-UP
    // =====================================================

    function openAdmissionModal() {

        admissionModal.classList.add("active");

        admissionModal.setAttribute(
            "aria-hidden",
            "false"
        );

        document.body.style.overflow = "hidden";
    }


    // =====================================================
    // CERRAR POP-UP
    // =====================================================

    function closeAdmissionModalFunction() {

        admissionModal.classList.remove("active");

        admissionModal.setAttribute(
            "aria-hidden",
            "true"
        );

        document.body.style.overflow = "";
    }


    // =====================================================
    // BOTONES SOLICITA ADMISIÓN
    // =====================================================

    admissionButtons.forEach(button => {

        button.addEventListener(
            "click",
            openAdmissionModal
        );

    });


    // =====================================================
    // CERRAR
    // =====================================================

    closeAdmissionModal.addEventListener(
        "click",
        closeAdmissionModalFunction
    );


    cancelAdmissionModal.addEventListener(
        "click",
        closeAdmissionModalFunction
    );


    admissionModalOverlay.addEventListener(
        "click",
        closeAdmissionModalFunction
    );


    // =====================================================
    // CERRAR CON ESC
    // =====================================================

    document.addEventListener(
        "keydown",
        function(event) {

            if (
                event.key === "Escape" &&
                admissionModal.classList.contains("active")
            ) {

                closeAdmissionModalFunction();

            }

        }
    );

