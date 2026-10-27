
// ==========================================================
// MENÚ HAMBURGUESA
// ==========================================================

const menuToggle = document.getElementById("menuToggle");

const menu = document.getElementById("menu");


menuToggle.addEventListener("click", () => {

    menu.classList.toggle("show");

    const abierto = menu.classList.contains("show");

    menuToggle.setAttribute(
        "aria-expanded",
        abierto
    );

});



// ==========================================================
// SUBMENÚS EN DISPOSITIVOS TÁCTILES
// ==========================================================

const dropdownLinks =
    document.querySelectorAll(".dropdown-link");


dropdownLinks.forEach(link => {

    link.addEventListener("click", function(event) {

        /*
         * En dispositivos pequeños evitamos que el enlace
         * navegue inmediatamente y utilizamos el clic para
         * abrir/cerrar el submenú.
         */

        if (window.innerWidth <= 700) {

            event.preventDefault();

            const parent =
                this.parentElement;


            parent.classList.toggle("open");

        }

    });

});



// ==========================================================
// CERRAR MENÚ AL CAMBIAR A PANTALLA GRANDE
// ==========================================================

window.addEventListener("resize", () => {

    if (window.innerWidth > 700) {

        menu.classList.remove("show");

        document
            .querySelectorAll(".dropdown.open")
            .forEach(item => {

                item.classList.remove("open");

            });

    }

});


// ==========================================================
// CARGAR MENÚ
// ==========================================================

async function cargarMenu() {

    try {

        const respuesta =
            await fetch("menu.html");


        if (!respuesta.ok) {

            throw new Error(
                "No se pudo cargar el menú"
            );

        }


        const html =
            await respuesta.text();


        document
            .getElementById("menu-container")
            .innerHTML = html;


        // Una vez cargado el HTML,
        // activamos el comportamiento del menú.

        activarMenu();


        marcarPaginaActual();

    }

    catch (error) {

        console.error(
            "Error cargando el menú:",
            error
        );

    }

}



// ==========================================================
// FUNCIONAMIENTO DEL MENÚ
// ==========================================================

function activarMenu() {


    const menuToggle =
        document.getElementById("menuToggle");


    const menu =
        document.getElementById("menu");


    // ==============================================
    // MENÚ HAMBURGUESA
    // ==============================================

    if (menuToggle) {

        menuToggle.addEventListener(
            "click",
            () => {

                menu.classList.toggle("show");

                const abierto =
                    menu.classList.contains("show");


                menuToggle.setAttribute(
                    "aria-expanded",
                    abierto
                );

            }
        );

    }


    // ==============================================
    // SUBMENÚS
    // ==============================================

    const dropdownLinks =
        document.querySelectorAll(
            ".dropdown-link"
        );


    dropdownLinks.forEach(link => {

        link.addEventListener(
            "click",
            function(event) {


                if (window.innerWidth <= 700) {

                    event.preventDefault();


                    const parent =
                        this.parentElement;


                    parent.classList.toggle(
                        "open"
                    );

                }

            }
        );

    });

}



// ==========================================================
// MARCAR PÁGINA ACTUAL
// ==========================================================

function marcarPaginaActual() {


    const paginaActual =
        window.location.pathname
        .split("/")
        .pop();


    const enlaces =
        document.querySelectorAll(
            ".menu a"
        );


    enlaces.forEach(enlace => {


        const href =
            enlace.getAttribute("href");


        if (href === paginaActual) {

            enlace.classList.add("active");

        }

    });

}



// ==========================================================
// EJECUTAR
// ==========================================================

cargarMenu();
