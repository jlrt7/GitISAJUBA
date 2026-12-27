
const formulario = document.getElementById("contactForm");

if (formulario) {
    const mensajeExito = document.getElementById("mensajeExito");
    const mensajeError = document.getElementById("mensajeError");
    const botonEnviar = formulario.querySelector('button[type="submit"]');

    formulario.addEventListener("submit", async (event) => {
        event.preventDefault();
        mensajeExito.style.display = "none";
        mensajeError.style.display = "none";
        botonEnviar.disabled = true;

        const datos = Object.fromEntries(new FormData(formulario).entries());

        try {
            const respuesta = await fetch("/api/contacto", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(datos)
            });
            const resultado = await respuesta.json();

            if (!respuesta.ok) {
                throw new Error(resultado.mensaje || "No pudimos enviar tu mensaje.");
            }

            mensajeExito.textContent = resultado.mensaje;
            mensajeExito.style.display = "block";
            formulario.reset();
        } catch (error) {
            mensajeError.textContent = error.message || "No pudimos conectar con el centro. Inténtalo más tarde.";
            mensajeError.style.display = "block";
        } finally {
            botonEnviar.disabled = false;
        }
    });
}

