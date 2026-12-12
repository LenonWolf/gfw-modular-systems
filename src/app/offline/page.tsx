"use client";

import Link from "next/link";
import { Alert, Button, Card } from "@lenonwolf/scre-design-system";

export default function OfflinePage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-svh w-full max-w-5xl items-center justify-center px-5 py-10 sm:px-8"
    >
      <Card
        role="region"
        aria-labelledby="offline-title"
        className="w-full max-w-xl"
      >
        <p className="font-mono text-xs uppercase tracking-widest">
          GFW Modular Systems
        </p>
        <h1 id="offline-title" className="mt-3 text-3xl font-semibold">
          No hay conexión a internet
        </h1>
        <Alert className="mt-5" variant="info" title="Estás sin conexión">
          No pudimos cargar esta página. Comprueba tu conexión e inténtalo de
          nuevo; tus datos privados no se guardan para uso sin conexión.
        </Alert>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => window.location.reload()}>
            Reintentar conexión
          </Button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-lg border border-forest px-4 py-2 text-sm font-medium text-deep underline-offset-4 hover:bg-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep"
          >
            Ir al inicio
          </Link>
        </div>
      </Card>
    </main>
  );
}
