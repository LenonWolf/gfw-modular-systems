import Link from "next/link";
import type { ReactNode } from "react";
import { Brand, Icon } from "@/components/onboarding/visuals";
import { LegalLinks } from "./legal-links";
import { FECHA_ACTUALIZACION_LEGAL } from "@/lib/site-info";

export interface LegalSection {
  id: string;
  title: string;
  content: ReactNode;
}

// estructura comun de los documentos legales: titulo, fecha, indice con anclas y secciones
// es un Server Component sin datos dinamicos, asi que la pagina es estatica
export function LegalPage({
  eyebrow,
  title,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <div className="mx-auto flex min-h-screen max-w-[1100px] flex-col px-[6%] pb-10">
      <header className="flex items-center justify-between gap-4 border-b border-deep/20 py-6 print:hidden">
        <Brand />
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold underline underline-offset-4"
        >
          <Icon name="back" className="icon !size-4" /> Volver al inicio
        </Link>
      </header>

      <main id="main-content" className="grid flex-1 gap-10 py-10 min-[900px]:grid-cols-[240px_1fr]">
        <nav
          aria-label="Contenido del documento"
          className="print:hidden min-[900px]:sticky min-[900px]:top-6 min-[900px]:self-start"
        >
          <p className="eyebrow mb-3">EN ESTE DOCUMENTO</p>
          <ol className="m-0 grid list-none gap-0 p-0 text-[13px]">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline"
                >
                  <span className="font-mono text-xs">{String(index + 1).padStart(2, "0")}</span>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="min-w-0 max-w-[720px]">
          <span className="eyebrow">{eyebrow}</span>
          <h1 className="my-3 text-[clamp(30px,4vw,46px)] font-medium leading-[1.1] tracking-tight">{title}</h1>
          <p className="font-mono text-xs">Última actualización: {FECHA_ACTUALIZACION_LEGAL}</p>
          <p className="mt-5 text-[15px] leading-7">{intro}</p>
          <p
            role="note"
            className="mt-5 rounded border border-forest bg-mint p-4 text-[13px] leading-6"
          >
            <strong>Proyecto académico.</strong> Este documento se elaboró para una materia del Instituto
            Tecnológico de Morelia. No sustituye la asesoría jurídica ni representa un servicio comercial.
          </p>

          {sections.map((section, index) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-titulo`} className="scroll-mt-6">
              <h2 id={`${section.id}-titulo`} className="mb-3 mt-10 text-[22px] font-medium tracking-tight">
                <span className="mr-2 font-mono text-[12px]">{String(index + 1).padStart(2, "0")}</span>
                {section.title}
              </h2>
              <div className="grid gap-3 text-[14px] leading-7 [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_ul]:m-0 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-1.5 [&_ul]:pl-5">
                {section.content}
              </div>
            </section>
          ))}
        </article>
      </main>

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-deep/20 pt-4 text-xs print:hidden">
        <span>© 2026 GFW Modular Systems</span>
        <LegalLinks />
      </footer>
    </div>
  );
}
