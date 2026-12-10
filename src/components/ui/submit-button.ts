import type { CSSProperties, MouseEvent } from "react";

// Ajustes de tamaño del Button de la biblioteca como botón principal de los formularios de acceso
// (iniciar sesión, registro, activación y recuperación); la clase conserva el ancho y el icono.
export const submitButtonClass = "button submit-button";
export const submitButtonStyle: CSSProperties = {
  width: "100%",
  minHeight: "48px",
  fontSize: "12px",
  padding: "12px 20px",
};

// Los formularios validan al perder el foco (mode "onBlur"). Si el botón de envío tomara el foco
// al presionarlo, el campo activo se validaría, su mensaje de error cambiaría la altura del
// formulario y el botón se movería antes de soltar el mouse: el clic caería fuera y no se enviaría.
// Sin robar el foco, el submit valida todo de una vez. Teclado y toque no cambian.
export const conservarFocoAlPulsar = (event: MouseEvent<HTMLButtonElement>) => event.preventDefault();
