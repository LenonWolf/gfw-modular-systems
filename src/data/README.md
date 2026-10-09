# Catálogo geográfico de México

`mexico.json` contiene 32 entidades y 2,478 municipios/alcaldías devueltos por el servicio INEGI el 2026-10-08. Se preservan sus claves (entidad: dos dígitos; municipio: clave compuesta de cinco dígitos) y nombres, sin datos demográficos.

Fuente: https://www.inegi.org.mx/servicios/catalogounico.html

Endpoints: `https://gaia.inegi.org.mx/wscatgeo/v2/mgee` y `https://gaia.inegi.org.mx/wscatgeo/v2/mgem/{cve_ent}` para cada entidad. Es una instantánea del catálogo ofrecido por la fuente, no una afirmación de actualización administrativa en tiempo real. Actualizar ambas colecciones juntas y ejecutar las pruebas de integridad antes de reemplazarla.
