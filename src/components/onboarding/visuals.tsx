import Link from "next/link";
import { Terrain } from "./terrain";
import type { ReactNode } from "react";

export function Icon({
  name,
  className = "",
}: {
  name: "arrow" | "layers" | "shield" | "pin" | "upload" | "check" | "back";
  className?: string;
}) {
  const paths = {
    arrow: <path d="M4 12h15M13 5l7 7-7 7" />,
    back: <path d="M20 12H5M11 5l-7 7 7 7" />,
    layers: <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" />,
    shield: (
      <>
        <path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),
    pin: (
      <>
        <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
    upload: <path d="M12 16V3M7 8l5-5 5 5M4 16v5h16v-5" />,
    check: <path d="m5 12 4 4L19 6" />,
  };
  return (
    <svg
      className={`icon ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand ${inverse ? "brand-inverse" : ""}`}
      aria-label="GFW Modular Systems, inicio"
    >
      <span className="brand-mark">
        <Icon name="layers" />
      </span>
      <span className="brand-wordmark">
        GFW<span>MODULAR SYSTEMS</span>
      </span>
    </Link>
  );
}
export { Terrain } from "./terrain";
export function AuthShell({
  children,
  register = false,
}: {
  children: ReactNode;
  register?: boolean;
}) {
  return (
    <div className="auth-shell grid min-h-svh content-start items-start min-[801px]:grid-cols-[38%_62%] min-[801px]:max-[1100px]:grid-cols-[34%_66%]">
      <aside className="auth-aside relative flex overflow-hidden bg-deep px-[6%] py-5 text-mint min-[801px]:sticky min-[801px]:top-0 min-[801px]:h-svh min-[801px]:flex-col min-[801px]:px-[10%] min-[801px]:py-8">
        <Brand inverse />
        <div className="aside-story relative z-10 mt-[clamp(24px,6vh,65px)] max-[800px]:hidden">
          <span className="eyebrow">
            <span className="status-dot" /> UNA VISIÓN CONECTADA
          </span>
          <h2>
            Tu organización.
            <br />
            Tu territorio.
            <br />
            <em>Una nueva perspectiva.</em>
          </h2>
          <p>
            La base para conectar tu empresa con el valor de la información
            geográfica.
          </p>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col max-[800px]:hidden"><Terrain compact /></div>
        <div className="aside-bottom">
          <Icon name="shield" />
          <span>
            Seguridad por diseño.
            <br />
            <strong>Desde el primer paso.</strong>
          </span>
          <span className="aside-index">GFW / 01</span>
        </div>
      </aside>
      <main className="auth-main flex min-w-0 flex-col px-[7%] pt-5 max-[800px]:px-[6%] max-[800px]:pt-4" id="main-content">
        <nav className="auth-nav" aria-label="Navegación de acceso">
          <Link className="text-link" href="/">
            <Icon name="back" /> Volver al inicio
          </Link>
          <span>
            {register ? "¿Ya tienes cuenta?" : "¿Nuevo en GFW?"}{" "}
            <Link href={register ? "/log-in" : "/sign-up"}>
              {register ? "Inicia sesión" : "Registra tu empresa"}
            </Link>
          </span>
        </nav>
        <div
          className={`form-container reveal mx-auto mt-5 w-full pb-5 ${register ? "registration-container max-w-[550px]" : "login-container max-w-[430px] min-[801px]:mt-[clamp(24px,5vh,48px)]"}`}
        >
          {children}
        </div>
        <footer className="auth-footer mt-2 flex flex-wrap justify-between gap-2.5 border-t border-deep/15 py-4 text-[9px]">
          <span>GFW Modular Systems</span>
          <span>Diseñado para conectar.</span>
        </footer>
      </main>
    </div>
  );
}
