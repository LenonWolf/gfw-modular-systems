import type { ReactNode } from "react";
import { Brand, Icon } from "@/components/onboarding/visuals";

type Kind = "error" | "not-found" | "loading";
const icons = { error: "alert", "not-found": "pin", loading: "progress" } as const;

export const routeAction = "inline-flex min-h-11 items-center justify-center rounded-lg border border-forest px-5 py-2 text-sm font-medium transition-colors motion-reduce:transition-none";
export const routePrimary = `${routeAction} bg-forest text-mint hover:bg-deep`;
export const routeSecondary = `${routeAction} bg-transparent text-deep hover:bg-mint`;

// Pantalla común para errores, recursos no encontrados y cargas de ruta.
export function RouteState({ kind, title, description, children, brand = true, landmark = true }: {
  kind: Kind; title: string; description: string; children?: ReactNode; brand?: boolean;
  // false cuando la página ya define su propio <main>
  landmark?: boolean;
}) {
  const Root = landmark ? "main" : "div";
  const role = kind === "error" ? "alert" : kind === "loading" ? "status" : undefined;
  return <Root id={landmark ? "main-content" : undefined} className="grid min-h-svh place-items-center bg-sage px-6 py-12 text-deep">
    <div className="w-full max-w-lg">
      {brand && <div className="mb-10"><Brand /></div>}
      <div role={role} aria-live={kind === "loading" ? "polite" : undefined} className="rounded-2xl border border-forest/35 bg-mint/30 p-6 sm:p-8">
        <span className={`grid size-12 place-items-center rounded-xl ${kind === "error" ? "bg-error-surface text-error-text" : "bg-mint text-deep"}`}>
          <Icon name={icons[kind]} className={kind === "loading" ? "animate-spin motion-reduce:animate-none" : ""} />
        </span>
        <h1 className="mt-5 text-2xl font-medium tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-3 text-sm leading-7">{description}</p>
        {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
      </div>
    </div>
  </Root>;
}
