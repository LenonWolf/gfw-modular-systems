import Link from "next/link";
import { LegalLinks } from "@/components/legal/legal-links";
import { Brand, Icon, TerritorialPerspective3D } from "@/components/onboarding/visuals";
export default function Home() {
  return (
    <div className="welcome flex min-h-screen flex-col">
      <header className="site-header">
        <Brand />
        <nav aria-label="Navegación principal">
          <Link className="header-login" href="/iniciar-sesion">
            Iniciar sesión
          </Link>
          <Link className="button button-small" href="/registro">
            Registrar empresa <Icon name="arrow" />
          </Link>
        </nav>
      </header>
      <main id="main-content" className="flex-1">
        <section className="hero">
          <div className="hero-copy reveal">
            <span className="eyebrow">
              <span className="status-dot" /> CONECTA. VISUALIZA. EVOLUCIONA.
            </span>
            <h1>
              Tu empresa,
              <br />
              con una visión
              <br />
              <em>más amplia.</em>
            </h1>
            <p className="hero-description">
              Gestiona tu empresa y explora tu información geográfica. Una
              plataforma modular para darle una nueva perspectiva a tu
              organización.
            </p>
            <div className="hero-actions">
              <Link href="/registro" className="button">
                Registrar empresa <Icon name="arrow" />
              </Link>
              <Link href="/iniciar-sesion" className="secondary-link">
                Iniciar sesión <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <div className="hero-note">
              <Icon name="shield" />
              <span>Seguridad por diseño. Desde el origen.</span>
            </div>
          </div>
          <div className="hero-art reveal">
            <div className="map-topline">
              <span>
                <span className="status-dot" /> PERSPECTIVA TERRITORIAL
              </span>
              <Icon name="layers" />
            </div>
            <TerritorialPerspective3D />
            <div className="map-label map-label-one">
              <Icon name="pin" />
              <span>
                Información que
                <br />
                <strong>encuentra su lugar.</strong>
              </span>
            </div>
            <div className="map-caption">
              <span>EL CONTEXTO CAMBIA TODO.</span>
              <span>01 — 03</span>
            </div>
          </div>
        </section>
        <section className="pillars" aria-label="Nuestra plataforma">
          <div className="pillar-intro">
            <span className="eyebrow">UNA BASE. MÁS POSIBILIDADES.</span>
            <h2>
              Todo empieza
              <br />
              con una conexión.
            </h2>
          </div>
          <article>
            <span className="pillar-number">01 /</span>
            <Icon name="layers" />
            <h3>Una estructura modular</h3>
            <p>
              Un punto de partida organizado para los procesos de tu empresa.
            </p>
          </article>
          <article>
            <span className="pillar-number">02 /</span>
            <Icon name="pin" />
            <h3>Perspectiva geográfica</h3>
            <p>El territorio como contexto para explorar tu información.</p>
          </article>
          <article>
            <span className="pillar-number">03 /</span>
            <Icon name="shield" />
            <h3>Seguridad desde la base</h3>
            <p>
              Un enfoque de diseño que pone el cuidado de los datos primero.
            </p>
          </article>
        </section>
      </main>
      <footer className="site-footer mt-auto">
        <span>© 2026 SCRE Sistema Modular</span>
        <LegalLinks />
        <span>TECNOLOGÍA CON PERSPECTIVA.</span>
        <span>
          Morelia, México <span aria-hidden="true">↗</span>
        </span>
      </footer>
    </div>
  );
}
