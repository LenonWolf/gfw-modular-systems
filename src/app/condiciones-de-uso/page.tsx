import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { SOPORTE_CORREO } from "@/lib/site-info";

export const metadata: Metadata = { title: "Condiciones de uso" };

const secciones: LegalSection[] = [
  {
    id: "objeto",
    title: "Objeto del servicio",
    content: (
      <p>
        GFW Modular Systems es una plataforma web modular con visor cartográfico para que una empresa administre
        mapas, áreas y módulos informativos. Estas condiciones regulan el uso de la plataforma por parte de las
        empresas y sus administradores.
      </p>
    ),
  },
  {
    id: "aceptacion",
    title: "Aceptación",
    content: (
      <p>
        Al crear una cuenta o usar la plataforma aceptas estas Condiciones de Uso y el{" "}
        <Link href="/aviso-de-privacidad">Aviso de privacidad</Link>. Si no estás de acuerdo, no uses el servicio.
      </p>
    ),
  },
  {
    id: "cuentas",
    title: "Cuentas y responsabilidad del administrador",
    content: (
      <ul>
        <li>Debes dar datos verdaderos y mantenerlos actualizados. Declaras tener facultades para registrar a la empresa.</li>
        <li>Eres responsable de la confidencialidad de tu contraseña y de lo que ocurra con tu cuenta.</li>
        <li>No compartas tu contraseña ni los códigos de verificación. GFW nunca te los pedirá.</li>
        <li>Si sospechas un acceso no autorizado, cambia tu contraseña y avisa al contacto de soporte.</li>
      </ul>
    ),
  },
  {
    id: "uso-aceptable",
    title: "Uso aceptable",
    content: (
      <>
        <p>Te comprometes a no:</p>
        <ul>
          <li>Intentar acceder a cuentas o datos de otras empresas.</li>
          <li>Probar vulnerabilidades, sobrecargar el servicio o evadir los límites de seguridad sin autorización escrita.</li>
          <li>Subir contenido ilícito, malicioso o que infrinja derechos de terceros.</li>
          <li>Usar la plataforma para actividades contrarias a la ley.</li>
        </ul>
      </>
    ),
  },
  {
    id: "contenido",
    title: "Contenido de la empresa",
    content: (
      <p>
        Tu empresa conserva la titularidad de su contenido, como logo, mapas, áreas y módulos informativos. Nos
        otorgas el permiso limitado necesario para almacenarlo y mostrarlo dentro de tu cuenta. Eres responsable
        de contar con los derechos para usarlo.
      </p>
    ),
  },
  {
    id: "disponibilidad",
    title: "Disponibilidad y carácter académico",
    content: (
      <p>
        La plataforma es un proyecto escolar y se ofrece tal cual, sin garantía de disponibilidad continua. Puede
        tener interrupciones, cambios o dejar de operar. No la uses para procesos críticos ni como único respaldo
        de información importante.
      </p>
    ),
  },
  {
    id: "propiedad-intelectual",
    title: "Propiedad intelectual",
    content: (
      <p>
        El software, el diseño y la marca de GFW Modular Systems pertenecen a sus autores. No puedes copiarlos,
        modificarlos ni distribuirlos fuera de lo permitido por la ley o por una autorización expresa.
      </p>
    ),
  },
  {
    id: "suspension",
    title: "Suspensión y terminación",
    content: (
      <p>
        Podemos suspender o cerrar una cuenta que incumpla estas condiciones o ponga en riesgo la seguridad de la
        plataforma. Puedes dejar de usar el servicio cuando quieras.
      </p>
    ),
  },
  {
    id: "responsabilidad",
    title: "Limitación de responsabilidad",
    content: (
      <p>
        En la medida permitida por la ley, los responsables del proyecto no responden por daños indirectos,
        pérdida de datos o de beneficios derivados del uso o de la imposibilidad de usar la plataforma.
      </p>
    ),
  },
  {
    id: "ley",
    title: "Ley aplicable y jurisdicción",
    content: (
      <p>
        Estas condiciones se rigen por las leyes de los Estados Unidos Mexicanos. Para su interpretación, las
        partes se someten a los tribunales competentes de Morelia, Michoacán.
      </p>
    ),
  },
  {
    id: "contacto",
    title: "Contacto",
    content: (
      <p>
        Para dudas sobre estas condiciones escribe a <a href={`mailto:${SOPORTE_CORREO}`}>{SOPORTE_CORREO}</a>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="LEGAL"
      title="Condiciones de uso"
      intro="Estas condiciones establecen las reglas para usar GFW Modular Systems. Léelas antes de registrar tu empresa."
      sections={secciones}
    />
  );
}
