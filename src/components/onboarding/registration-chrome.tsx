import { Icon } from "./visuals";

// Encabezado del registro con el indicador de pasos
export function RegistrationHeader({ step }: { step: 0 | 1 }) {
    return (
        <>
        <div className="form-heading">
            <span className="eyebrow">EL INICIO DE ALGO MÁS GRANDE</span>
            <h1>
            Registra tu empresa<span className="heading-dot">.</span>
            </h1>
            <p>Crea el espacio de tu organización, empezando por ti.</p>
        </div>
        <ol className="stepper" aria-label="Progreso de registro">
            <li
            aria-current={step === 0 ? "step" : undefined}
            className={step === 0 ? "active" : "complete"}
            >
            <span>{step ? <Icon name="check" /> : "01"}</span> Datos de la
            empresa
            </li>
            <li
            aria-current={step === 1 ? "step" : undefined}
            className={step === 1 ? "active" : ""}
            >
            <span>02</span> Administrador principal
            </li>
        </ol>
        </>
    );
}

// Aviso de aceptación de condiciones y privacidad, solo en el paso de la cuenta
export function RegistrationLegalNote() {
    return (
        <p className="mt-3 text-xs leading-5">
        Al crear tu cuenta aceptas las{" "}
        <a
            href="/condiciones-de-uso"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        >
            Condiciones de Uso
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>{" "}
        y el{" "}
        <a
            href="/aviso-de-privacidad"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        >
            Aviso de Privacidad
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
        .
        </p>
    );
}
