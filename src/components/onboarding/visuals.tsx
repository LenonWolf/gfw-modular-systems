import Link from "next/link";
import { LegalLinks } from "@/components/legal/legal-links";
import type { ReactNode } from "react";

export function Icon({
  name,
  className = "",
}: {
  name: "arrow" | "layers" | "shield" | "pin" | "upload" | "check" | "back" | "alert" | "progress";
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
    alert: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5M12 16.5h.01" />
      </>
    ),
    progress: <path d="M12 3a9 9 0 1 0 9 9" />,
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
// el logo lleva al inicio por defecto; dentro de una sesion se le pasa el destino del panel
export function Brand({
  inverse = false,
  href = "/",
  label = "GFW Modular Systems, inicio",
  onClick,
}: {
  inverse?: boolean;
  href?: string;
  label?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`brand ${inverse ? "brand-inverse" : ""}`}
      aria-label={label}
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
// Project model coordinates onto a shared isometric plane; no browser state is needed.
function project(x: number, y: number, z = 0) {
  return `${330 + (x - y) * 0.866},${325 + (x + y) * 0.5 - z}`;
}

function ModularBlock({ x, y, width, depth, elevation, height }: {
  x: number; y: number; width: number; depth: number; elevation: number; height: number;
}) {
  const roof = elevation + height;
  return (
    <g className="territorial-block" strokeLinejoin="round">
      <polygon className="territorial-face-shade" points={[project(x + width, y, roof), project(x + width, y + depth, roof), project(x + width, y + depth, elevation), project(x + width, y, elevation)].join(" ")} />
      <polygon className="territorial-face-side" points={[project(x, y + depth, roof), project(x + width, y + depth, roof), project(x + width, y + depth, elevation), project(x, y + depth, elevation)].join(" ")} />
      {Array.from({ length: 5 }, (_, index) => {
        const offset = (index + 0.5) * width / 5;
        return <path key={index} className="territorial-window" d={`M${project(x + offset, y + depth, elevation + 9)} L${project(x + offset, y + depth, roof - 9)}`} />;
      })}
      <polygon className="territorial-face-top" points={[project(x, y, roof), project(x + width, y, roof), project(x + width, y + depth, roof), project(x, y + depth, roof)].join(" ")} />
      <path className="territorial-roof-detail" d={`M${project(x + 9, y + 9, roof)} L${project(x + width - 9, y + 9, roof)} L${project(x + width - 9, y + depth - 9, roof)} L${project(x + 9, y + depth - 9, roof)} Z`} />
    </g>
  );
}

/** Dibujo de perspectiva territorial en 3D */
export function TerritorialPerspective3D({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`territorial-visual ${compact ? "territorial-compact" : "territorial-full"}`} aria-hidden="true">
      <div className="territorial-stage">
        <svg className="territorial-scene" viewBox="0 0 660 530" fill="none" focusable="false">
          <g className="territorial-grid">
            {Array.from({ length: 11 }, (_, index) => {
              const offset = -150 + index * 30;
              return <g key={index}><path d={`M${project(offset, -150)} L${project(offset, 150)}`} /><path d={`M${project(-150, offset)} L${project(150, offset)}`} /></g>;
            })}
            <path className="territorial-boundary" d={`M${project(-150, -150)} L${project(150, -150)} L${project(150, 150)} L${project(-150, 150)} Z`} />
          </g>
          <g className="territorial-contours">
            <path d="M88 323Q165 264 240 300T425 326 570 352M103 342Q165 287 245 318T431 345 548 370M130 360Q190 320 253 340T416 367 523 388" />
          </g>
          <path className="territorial-shadow" d="m330 249 163 94-163 94-163-94Z" />
          <ModularBlock x={-105} y={-85} width={210} depth={170} elevation={9} height={16} />
          <g className="territorial-guides">
            <path d={`M${project(-87, -67, 25)} L${project(-87, -67, 216)} M${project(87, -67, 25)} L${project(87, -67, 216)} M${project(87, 67, 25)} L${project(87, 67, 216)}`} />
          </g>
          <g className="territorial-building">
            <ModularBlock x={-87} y={-67} width={174} depth={134} elevation={34} height={49} />
            <g className="territorial-glass">
              <polygon points={[project(-94, -74, 97), project(94, -74, 97), project(94, 74, 97), project(-94, 74, 97)].join(" ")} />
            </g>
            <ModularBlock x={-68} y={-51} width={136} depth={102} elevation={110} height={47} />
            {!compact && <>
              <g className="territorial-glass"><polygon points={[project(-75, -58, 171), project(75, -58, 171), project(75, 58, 171), project(-75, 58, 171)].join(" ")} /></g>
              <ModularBlock x={-47} y={-35} width={94} depth={70} elevation={184} height={40} />
            </>}
          </g>
          <g className="territorial-scan">
            <polygon points={[project(-108, -88, 32), project(108, -88, 32), project(108, 88, 32), project(-108, 88, 32)].join(" ")} />
          </g>
          <path className="territorial-connection" d="M148 354v-94l44-26M512 344v-140l-50-29" />
          {[[148, 354], [512, 344]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`} className="territorial-node">
            <circle className="territorial-pulse" r="14" /><circle className="territorial-node-core" r="4" />
          </g>)}
          <g className="territorial-annotation">
            <text x="116" y="248">01 / BASE</text>
            <text x="463" y="161">{compact ? "02" : "03"} / MÓDULO</text>
            <path d="M550 112V80m-7 10 7-10 7 10" /><text x="545" y="68">N</text>
          </g>
        </svg>
      </div>
      <div className="territorial-coordinates">
        <span className="status-dot" />19° 42′ N / 101° 11′ O
        {!compact && <span>ILUSTRACIÓN</span>}
      </div>
    </div>
  );
}
export function AuthShell({
  children,
  register = false,
}: {
  children: ReactNode;
  register?: boolean;
}) {
  return (
    <div className="auth-shell grid min-h-svh grid-rows-[auto_minmax(0,1fr)] content-start min-[801px]:grid-rows-1 min-[801px]:grid-cols-[38%_62%] min-[801px]:max-[1100px]:grid-cols-[34%_66%]">
      <aside className="auth-aside relative flex overflow-hidden bg-deep px-[6%] py-5 text-mint min-[801px]:sticky min-[801px]:top-0 min-[801px]:h-svh min-[801px]:flex-col min-[801px]:px-[10%] min-[801px]:py-8">
        <Brand inverse />
        <div className="aside-story relative z-10 mt-[clamp(24px,6vh,65px)] max-[800px]:hidden">
          <span className="eyebrow">
            <span className="status-dot" /> UNA VISIÓN CONECTADA
          </span>
          {/* Lema decorativo: no es encabezado para que el h1 del formulario abra la jerarquía */}
          <p className="aside-title">
            Tu organización.
            <br />
            Tu territorio.
            <br />
            <em>Una nueva perspectiva.</em>
          </p>
          <p>
            La base para conectar tu empresa con el valor de la información
            geográfica.
          </p>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col max-[800px]:hidden"><TerritorialPerspective3D compact /></div>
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
      <main className="auth-main flex min-h-0 min-w-0 flex-col px-[7%] pt-5 min-[801px]:min-h-screen max-[800px]:px-[6%] max-[800px]:pt-4" id="main-content">
        <nav className="auth-nav" aria-label="Navegación de acceso">
          <Link className="text-link" href="/">
            <Icon name="back" /> Volver al inicio
          </Link>
          <span>
            {register ? "¿Ya tienes cuenta?" : "¿Nuevo en SCRE?"}{" "}
            <Link href={register ? "/iniciar-sesion" : "/registro"}>
              {register ? "Inicia sesión" : "Registra tu empresa"}
            </Link>
          </span>
        </nav>
        <div
          className={`form-container reveal mx-auto mt-5 w-full pb-5 ${register ? "registration-container max-w-[550px]" : "login-container max-w-[430px] min-[801px]:mt-[clamp(24px,5vh,48px)]"}`}
        >
          {children}
        </div>
        <footer className="auth-footer mt-auto flex flex-wrap items-center justify-between gap-x-2.5 gap-y-0 border-t border-deep/15 py-2 text-xs">
          <span>GFW Modular Systems</span>
          <LegalLinks />
          <span>Diseñado para conectar.</span>
        </footer>
      </main>
    </div>
  );
}
