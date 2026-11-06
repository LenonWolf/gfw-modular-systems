import Link from "next/link";

// enlaces legales de los pies de pagina; cada uno mide al menos 44 px de alto para poder tocarlo
export function LegalLinks({ className = "" }: { className?: string }) {
  const enlace = "inline-flex min-h-11 items-center underline underline-offset-4";
  return (
    <nav aria-label="Documentos legales" className={`flex flex-wrap items-center gap-x-5 ${className}`}>
      <Link href="/aviso-de-privacidad" className={enlace}>
        Aviso de privacidad
      </Link>
      <Link href="/condiciones-de-uso" className={enlace}>
        Condiciones de uso
      </Link>
    </nav>
  );
}
