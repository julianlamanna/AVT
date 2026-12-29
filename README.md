# AVT Argentina

El sitio de la Asociación de Víctimas de Tránsito de Argentina se genera con Astro 6.3.8. La compilación predeterminada abre el diseño original en `https://avt.org.ar/` y genera 20 páginas con rutas directas. Hay nueve páginas principales, nueve notas y dos fichas de agenda. El selector, la segunda propuesta, las historias de muestra y los eventos ficticios quedan reservados para desarrollo.

| Destino | Compilación | Verificación | Inicio |
| --- | --- | --- | --- |
| Producción | `npm run build` | `npm test` | Portada de AVT en `/` |
| Desarrollo | `npm run build:demos` | `npm test -- --demos` | Selector en `/` y propuestas en `/demo-1/` y `/demo-2/` |

Cada compilación reemplaza el contenido de `dist/`. Ninguno de esos comandos publica el sitio.

Ambas versiones usan el isologotipo horizontal de AVT con la bandera argentina en el encabezado y el menú móvil. El pie lleva el isologotipo gris y el crédito de [Xerif](https://xerif.com.ar/). El enlace de la firma responde al puntero y al foco de teclado. El movimiento se desactiva con la preferencia de movimiento reducido.

## Desarrollo

Instalá Node 24 y, para probar el formulario, PHP 8.1 o posterior. Desde la raíz del repositorio ejecutá lo siguiente.

```sh
npm ci
npm run build
npm test
npm run preview
```

Abrí el [sitio local](http://127.0.0.1:8080/). También podés usar `npm run dev` para trabajar en las plantillas con recarga automática. El servidor de Astro no ejecuta PHP. El hosting debe habilitar PHP y servir las rutas de `dist/` desde `/`.

## Edición y pruebas

- `src/pages/[...route].astro` genera el sitio público. Las rutas de desarrollo viven en `demos/pages/`. Ambas compilaciones usan la plantilla `src/components/SitePage.astro`.
- Editá los textos en `data/content.mjs` y `data/institutional.mjs`. Los bloques comunes viven en `src/pages.mjs` y `src/institutional.mjs`. El manifiesto de fotos está en `data/client-images.json`.
- Los estilos de base viven en `public/assets/css/style.css`. El diseño original agrega `original.css` y, en Nosotros, `team.css`. Los recursos exclusivos de las demos están en `demos/public/`.
- La agenda pública, los textos de las notas y de prevención, los perfiles del equipo y los canales de contacto del diseño original viven en `data/original.mjs`. Las plantillas de los destacados y del equipo están en `src/highlights.mjs` y `src/team.mjs`. Los promedios de la misión usan la [estimación de la OMS para 2025](https://www.who.int/es/news-room/fact-sheets/detail/road-traffic-injuries). El dato histórico de 2021 corresponde al [informe de 2023](https://www.who.int/es/publications/i/item/9789240086517).
- `npm test` valida la compilación, las rutas, los recursos, las anclas, las marcas y las etiquetas de indexación. Para simular la publicación y la recuperación ante errores, ejecutá `node --test tools/deploy-cpanel.test.mjs`. Para simular el subdominio después de compilar las demos, definí `AVT_TARGET=dev` al ejecutar la prueba.
- Para revisar el sitio con Chrome instalado, iniciá `node qa/serve.cjs` en otra terminal tras la compilación. Abrí [la vista de pruebas](http://127.0.0.1:8081/) o ejecutá `npm run test:browser`. Las pruebas cubren navegación, galería, filtros, temas, tamaños de pantalla y auditorías automáticas de accesibilidad.
- Para las demos, agregá `-- --demos` a las pruebas de navegador o contacto. Con las demos compiladas y el servidor activo, `npm run previews` renueva las capturas del selector para la próxima ejecución de `npm run build:demos`.
- En Windows, `npm run test:contact` prueba el formulario con PHP y correo simulado en la máquina local. Usa los puertos 8082, 8083 y 25260.

## Hosting

La [guía de publicación](docs/publicacion.md) explica cómo configurar los secretos del entorno `production`. Los cambios en `feature/production` y `main` ejecutan pruebas automáticas. En **Actions → AVT · Producción → Run workflow**, elegí `main` y dejá `confirmar` vacío para comprobar la conexión a cPanel y la raíz del sitio en modo de solo lectura. Para publicar, iniciá otra ejecución con `confirmar` igual a `avt.org.ar`. La comprobación de cPanel se repite antes de instalar la versión.

Cuando la raíz tiene alias, cada versión se instala en `~/public_html/avt-site-<uuid>/`. Las reglas de `.htaccess` sirven sus rutas solo en `avt.org.ar` y `www.avt.org.ar`. Se conservan el `index.html` de la raíz y las reglas originales para que los demás alias mantengan su portada. Para [volver a la versión anterior](docs/publicacion.md#producción-con-alias), restaurá el `.htaccess` respaldado y conservá la carpeta a la que apunta. En una raíz exclusiva libre, el flujo admite la instalación directa en `~/public_html/`.

## Contenidos y correo

El sitio público admite indexación. La sección Casos explica cómo contactar a la asociación. Publicá testimonios únicamente con autorización de sus protagonistas. Antes del lanzamiento, revisá la política de privacidad y los términos de uso con AVT y confirmá los permisos de las fotos. Las demos mantienen `noindex, nofollow`.

El formulario usa `mail()` con `hola@avt.org.ar` como remitente y la dirección del visitante en `Reply-To`. La casilla de destino se configura mediante el secreto `AVT_PROD_CONTACT_EMAIL` y se guarda en `~/.avt-mail/`, fuera de la raíz pública. Si marcás `probar_formulario` al publicar, el flujo envía un único mensaje de prueba tras el despliegue. Confirmá su recepción en la casilla de destino.

## Materiales

La marca con bandera se adaptó del PDF provisto por AVT. La galería usa fotografías de la asociación. La imagen de la calle de la Demo 1 es una [ilustración conceptual generada con IA](qa/hero-prevencion-prompt.md). Las fotografías ilustrativas de Unsplash se identifican en `tools/download-assets.mjs`, incluida la [fotografía de Zaky Yuhda](https://unsplash.com/fr/photos/une-route-vide-entouree-darbres-et-dherbe-gSpeTgfr8oM).

Los retratos de «Nuestro equipo» se guardan en `public/assets/images/nosotros/` como WebP cuadrados. Usá el nombre y el apellido en minúsculas, sin tildes y con guiones, como en `monica-grillo.webp`. Indicá el nombre del archivo en el campo `photo` del perfil en `data/original.mjs`. Si se omite ese campo, el listado y la ficha muestran las iniciales.

Las fotos de Viviam Perrone y Natalio Nicodemo provienen de las dos imágenes grupales de AVT que usa el carrusel. La de Walter Gorbak proviene de su CV. Para la demo se usó una [foto de Silvia Fredes durante su entrevista en Testimonios.ar](https://testimonios.ar/silvia-fredes-martina-esta-en-la-risa-de-los-ninos-que-vienen-a-esta-plaza/). Antes de la publicación definitiva, conviene confirmar el permiso de uso de esa foto o reemplazarla por un retrato de la asociación.

El nombre y el cargo o título de cada integrante salen de `name` y `role`. Cada texto de `bio` se muestra como un párrafo al abrir el perfil. El cliente aportó el cargo de Mónica Grillo, la trayectoria de Natalio Nicodemo y el CV de Walter Gorbak. Para las reseñas se consultaron la [guía de Madres del Dolor](https://madresdeldolor.org.ar/sites/default/files/var/www/html/sites/default/files/archivos/Gu%C3%ADa%20Para%20V%C3%ADctimas_0.pdf#page=3), la [entrevista a Silvia Fredes](https://testimonios.ar/silvia-fredes-martina-esta-en-la-risa-de-los-ninos-que-vienen-a-esta-plaza/) y el [mapa de Estrellas Amarillas de la Ciudad](https://buenosaires.gob.ar/movilidad-e-infraestructura/movilidad/seguridad-vial/mapa-de-estrellas-amarillas-en-la-ciudad).

Las fotos ilustrativas de las notas se descargan desde las direcciones de Unsplash registradas en `tools/download-assets.mjs`. Las fichas de [bicicleta](https://unsplash.com/photos/gray-fixie-bike-leaning-on-black-wall-tG36rvCeqng), [educación](https://unsplash.com/es/fotos/a-group-of-people-in-a-room-with-a-projector-screen-1-aA2Fadydc), [comunidad](https://unsplash.com/photos/four-person-hands-wrap-around-shoulders-while-looking-at-sunset-PGnqT0rXWLs), [ciudad](https://unsplash.com/photos/pathway-between-high-rise-buildings-nV7GJmSq3zc) y [encuentro](https://unsplash.com/photos/person-gesturing-during-meeting-with-laptop-5QgIuuBxKwM) remiten a la [licencia de Unsplash](https://unsplash.com/license). Antes de la publicación definitiva conviene revisar los permisos de terceros sobre rostros y marcas según los [términos de uso](https://unsplash.com/terms).

Las fuentes Lora y Nunito Sans se sirven localmente con sus licencias OFL en `public/assets/fonts/`. La segunda propuesta incluye Manrope y su licencia en `demos/public/assets/fonts/`. Se incluyen Bootstrap 5.3.8 con licencia MIT y Font Awesome Free 6.7.2 con los avisos de licencia correspondientes.
