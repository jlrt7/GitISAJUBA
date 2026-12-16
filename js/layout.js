
async function cargarComponente(id, archivo) {

    try {

        const respuesta = await fetch(archivo);

        if (!respuesta.ok) {
            throw new Error(
                `No se pudo cargar ${archivo}`
            );
        }

        const contenido = await respuesta.text();

        const contenedor = document.getElementById(id);

        if (!contenedor) {
            console.error(
                `No existe el elemento #${id}`
            );
            return;
        }

        contenedor.innerHTML = contenido;

    } catch (error) {

        console.error(error);

    }

}


/* ==========================================================
   CARGAR HEADER, MENÚ Y FOOTER
   ========================================================== */

async function cargarLayout() {

    if (document.getElementById("header-container")) {
        await cargarComponente(
            "header-container",
            "/componentes/header.html"
        );
    }

    const menuContainer = document.getElementById("menu-container");
    if (menuContainer) {
        await cargarComponente(
            "menu-container",
            "/componentes/menu.html"
        );
    }

    await cargarComponente(
        "footer-container",
        "/componentes/footer.html"
    );


    /*
     * IMPORTANTE:
     * El menú ya fue cargado, por lo tanto
     * ahora podemos activar sus funciones.
     */

    if (menuContainer) {
        activarMenu();
        marcarPaginaActual();
    }

    if (window.ISJBAuth) {
        await window.ISJBAuth.actualizarEstadoSesion();
    }

}


/* ==========================================================
   MENÚ HAMBURGUESA
   ========================================================== */

function activarMenu() {

    const menuToggle =
        document.getElementById("menuToggle");

    const menu =
        document.getElementById("menu");


    if (!menuToggle || !menu) {

        console.error(
            "No se encontraron #menuToggle o #menu"
        );

        return;
    }


    /* Abrir / cerrar menú */

    menuToggle.addEventListener(
        "click",
        function () {

            menu.classList.toggle("show");

            const abierto =
                menu.classList.contains("show");

            menuToggle.setAttribute(
                "aria-expanded",
                abierto.toString()
            );

        }
    );


    /* ======================================================
       SUBMENÚ EN MÓVILES
       ====================================================== */

    const dropdownLinks =
        document.querySelectorAll(".dropdown-link");


    dropdownLinks.forEach(link => {

        link.addEventListener(
            "click",
            function (event) {

                /*
                 * En escritorio el submenu funciona
                 * mediante CSS :hover.
                 */

                if (window.innerWidth <= 700) {

                    event.preventDefault();

                    const dropdown =
                        this.closest(".dropdown");

                    if (!dropdown) {
                        return;
                    }

                    dropdown.classList.toggle("open");

                }

            }
        );

    });


    /* ======================================================
       AL CAMBIAR A ESCRITORIO
       ====================================================== */

    window.addEventListener(
        "resize",
        function () {

            if (window.innerWidth > 700) {

                menu.classList.remove("show");

                document
                    .querySelectorAll(".dropdown.open")
                    .forEach(item => {

                        item.classList.remove("open");

                    });


                menuToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );

            }

        }
    );

}


/* ==========================================================
   MARCAR PÁGINA ACTUAL
   ========================================================== */

function marcarPaginaActual() {

    let paginaActual =
        window.location.pathname;


    /*
     * Quitamos las barras iniciales
     */

    paginaActual =
        paginaActual.replace(/^\/+/, "");


    /*
     * Si estamos en /
     * consideramos que estamos en index.html
     */

    if (
        paginaActual === "" ||
        paginaActual === "/"
    ) {

        paginaActual = "index.html";

    }


    /*
     * Obtenemos solamente el nombre del archivo
     */

    paginaActual =
        paginaActual.split("/").pop();


    /*
     * Buscamos todos los enlaces del menú
     */

    const enlaces =
        document.querySelectorAll(
            "#menu a"
        );


    enlaces.forEach(enlace => {

        /*
         * Primero quitamos cualquier
         * estado activo anterior.
         */

        enlace.classList.remove("active");


        const href =
            enlace.getAttribute("href");


        if (!href) {
            return;
        }


        /*
         * Ignorar enlaces internos,
         * externos y correos.
         */

        if (
            href.startsWith("#") ||
            href.startsWith("http") ||
            href.startsWith("mailto:")
        ) {

            return;

        }


        let paginaEnlace;


        try {

            paginaEnlace =
                new URL(
                    href,
                    window.location.origin
                ).pathname;

        } catch (error) {

            return;

        }


        /*
         * Limpiamos la ruta
         */

        paginaEnlace =
            paginaEnlace
                .replace(/^\/+/, "")
                .split("/")
                .pop();


        /*
         * / equivale a index.html
         */

        if (
            paginaEnlace === "" ||
            paginaEnlace === "/"
        ) {

            paginaEnlace = "index.html";

        }


        /*
         * Comparar página actual
         */

        if (
            paginaEnlace.toLowerCase() ===
            paginaActual.toLowerCase()
        ) {

            /*
             * Activar el enlace
             */

            enlace.classList.add("active");


            /*
             * Si está dentro de un dropdown,
             * activar también el enlace padre.
             */

            const dropdown =
                enlace.closest(".dropdown");


            if (dropdown) {

                const enlacePadre =
                    dropdown.querySelector(
                        ":scope > .dropdown-link"
                    );


                if (enlacePadre) {

                    enlacePadre.classList.add(
                        "active"
                    );

                }

            }

        }

    });

}


/* ==========================================================
   INICIAR TODO
   ========================================================== */

document.addEventListener(
    "DOMContentLoaded",
    function () {

        cargarLayout();

    }
);