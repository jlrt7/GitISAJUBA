
const formulario =
    document.getElementById("contactForm");

const mensajeExito =
    document.getElementById("mensajeExito");


formulario.addEventListener("submit", function (event) {

    event.preventDefault();


    const nombre =
        document.getElementById("nombre").value;

    const correo =
        document.getElementById("correo").value;

    const telefono =
        document.getElementById("telefono").value;

    const asunto =
        document.getElementById("asunto").value;

    const mensaje =
        document.getElementById("mensaje").value;


    console.log({
        nombre,
        correo,
        telefono,
        asunto,
        mensaje
    });


    mensajeExito.style.display = "block";


    formulario.reset();


    setTimeout(() => {

        mensajeExito.style.display = "none";

    }, 5000);

});

