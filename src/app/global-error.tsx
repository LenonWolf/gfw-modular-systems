"use client"; // Los error boundaries deben ser Client Components

import "./globals.css";
import { Button } from "@lenonwolf/scre-design-system";
import { RouteState } from "@/components/ui/route-state";

// Reemplaza al layout raíz cuando este falla: define su propio <html> y <body>
// e importa los estilos globales, que no se heredan aquí.
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <html lang="es-MX">
    <body className="bg-sage text-deep">
      <title>Algo salió mal | SCRE Sistema Modular</title>
      <RouteState kind="error" title="Algo salió mal" description="La aplicación no pudo cargarse. Puede ser un fallo temporal del servicio. Inténtalo de nuevo en unos momentos.">
        <Button type="button" variant="primary" onClick={() => retry()}>Reintentar</Button>
      </RouteState>
    </body>
  </html>;
}
