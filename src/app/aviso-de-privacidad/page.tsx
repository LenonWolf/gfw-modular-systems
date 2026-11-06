import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { RESPONSABLE_DOMICILIO, RESPONSABLE_NOMBRE, SOPORTE_CORREO } from "@/lib/site-info";

export const metadata: Metadata = { title: "Aviso de privacidad" };

// el inventario de datos debe coincidir con lo que el sistema guarda de verdad
// (registro de empresa y administrador, bitacora, cookies y limite por IP)
const secciones: LegalSection[] = [
  {
    id: "responsable",
    title: "Responsable del tratamiento",
    content: (
      <>
        <p>
          El responsable del tratamiento de tus datos personales es el <strong>{RESPONSABLE_NOMBRE}</strong>,
          que desarrolla GFW Modular Systems como proyecto escolar y no como producto comercial.
        </p>
        <p>Domicilio: {RESPONSABLE_DOMICILIO}.</p>
        <p>
          Contacto para temas de privacidad: <a href={`mailto:${SOPORTE_CORREO}`}>{SOPORTE_CORREO}</a>.
        </p>
      </>
    ),
  },
  {
    id: "datos",
    title: "Datos personales que recabamos",
    content: (
      <>
        <p>Al registrar una empresa y su cuenta de administrador, la plataforma guarda:</p>
        <ul>
          <li>De la empresa: razón social, correo empresarial, RFC, giro, estado, municipio y, si decides subirlo, su logo.</li>
          <li>Del administrador: nombre completo y correo electrónico.</li>
          <li>Tu contraseña, que nunca se guarda en claro: solo se conserva un resumen cifrado (hash).</li>
          <li>Una bitácora de acciones de la cuenta (por ejemplo, inicios de sesión, intentos fallidos y cambios de contraseña), con fecha y la cuenta que las realizó. No incluye contraseñas ni códigos.</li>
          <li>Al recuperar tu contraseña: un código temporal y un token de un solo uso, guardados únicamente como hash.</li>
          <li>Una huella cifrada (hash) de tu dirección IP, usada solo para limitar solicitudes abusivas. No guardamos tu IP en claro.</li>
        </ul>
        <p>No recabamos datos personales sensibles ni datos de menores de edad.</p>
      </>
    ),
  },
  {
    id: "finalidades",
    title: "Finalidades del tratamiento",
    content: (
      <>
        <p>Usamos tus datos para las finalidades necesarias del servicio:</p>
        <ul>
          <li>Crear y administrar la cuenta de tu empresa y de su administrador.</li>
          <li>Autenticarte, proteger tu cuenta y permitirte recuperar tu contraseña.</li>
          <li>Registrar acciones para dar trazabilidad y detectar usos indebidos.</li>
          <li>Enviarte correos operativos, como el código de verificación y el aviso de cambio de contraseña.</li>
        </ul>
        <p>No usamos tus datos para publicidad ni mercadotecnia, y no tenemos finalidades secundarias.</p>
      </>
    ),
  },
  {
    id: "encargados",
    title: "Encargados y transferencias",
    content: (
      <>
        <p>
          Para operar el servicio, algunos proveedores tratan datos por nuestra cuenta como encargados. Ninguno
          puede usarlos para fines propios:
        </p>
        <ul>
          <li>Supabase: base de datos y almacenamiento privado de logos.</li>
          <li>Vercel: hospedaje de la aplicación.</li>
          <li>Proveedor de correo electrónico (actualmente Brevo): envío de códigos y avisos.</li>
        </ul>
        <p>
          No vendemos tus datos ni los transferimos a terceros, salvo que una autoridad competente lo requiera
          conforme a la ley.
        </p>
      </>
    ),
  },
  {
    id: "arco",
    title: "Derechos ARCO y revocación del consentimiento",
    content: (
      <>
        <p>
          Puedes acceder a tus datos, rectificarlos, cancelarlos u oponerte a su tratamiento (derechos ARCO), y
          revocar tu consentimiento en cualquier momento.
        </p>
        <p>
          Envía tu solicitud a <a href={`mailto:${SOPORTE_CORREO}`}>{SOPORTE_CORREO}</a> indicando tu nombre, el
          correo de tu cuenta, el derecho que deseas ejercer y una descripción clara de tu solicitud. Responderemos
          por el mismo medio.
        </p>
        <p>
          Algunos datos, como la bitácora de acciones, se conservan sin modificarse para garantizar la
          trazabilidad y la seguridad de la plataforma.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies y tecnologías similares",
    content: (
      <>
        <p>Solo usamos cookies estrictamente necesarias para que el servicio funcione:</p>
        <ul>
          <li>Cookie de sesión de tu cuenta, que dura hasta 8 horas.</li>
          <li>
            Cookies temporales de la recuperación de contraseña (<code>gfw_rec</code> y <code>gfw_rec_token</code>),
            que duran minutos y se borran al terminar.
          </li>
        </ul>
        <p>No usamos cookies de analítica, publicidad ni seguimiento entre sitios.</p>
      </>
    ),
  },
  {
    id: "seguridad",
    title: "Seguridad y conservación",
    content: (
      <>
        <p>
          Protegemos tus datos con conexiones cifradas, contraseñas guardadas con hash, límites contra intentos
          repetidos, códigos de un solo uso con vigencia corta y acceso restringido a los datos de cada empresa.
          Ningún sistema es infalible, por lo que no podemos garantizar seguridad absoluta.
        </p>
        <ul>
          <li>Los datos de la cuenta se conservan mientras exista la cuenta.</li>
          <li>Los códigos de recuperación vencen a los 10 minutos.</li>
          <li>Las huellas de IP para limitar abusos se eliminan de forma periódica.</li>
        </ul>
      </>
    ),
  },
  {
    id: "cambios",
    title: "Cambios a este aviso",
    content: (
      <p>
        Podemos actualizar este aviso. La versión vigente siempre estará en esta página con su fecha de última
        actualización. Si el cambio es importante, lo comunicaremos en la plataforma.
      </p>
    ),
  },
];

export default function PrivacyNoticePage() {
  return (
    <LegalPage
      eyebrow="LEGAL"
      title="Aviso de privacidad"
      intro="Este aviso explica qué datos personales recaba GFW Modular Systems, para qué los usa, con quién los comparte y cómo puedes ejercer tus derechos, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares."
      sections={secciones}
    />
  );
}
