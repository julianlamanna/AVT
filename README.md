# AVT Argentina

Sitio de desarrollo de la Asociación de Víctimas de Tránsito. El selector en `/` abre dos versiones completas que comparten los contenidos, los recursos y el formulario. Desde el pie se puede cambiar de diseño sin perder la página.

| Ruta | Propuesta |
| --- | --- |
| `/demo-1/` | Diseño original con Lora y Nunito Sans. |
| `/demo-2/` | Portada con galería de actividades, accesos a los cuatro ejes, Manrope y tamaños de lectura mayores. |

Ambas versiones usan el isologotipo horizontal de AVT con la bandera argentina en el encabezado y el menú móvil. El pie lleva el isologotipo gris y el crédito de [Xerif](https://xerif.com.ar/). El enlace de la firma responde al puntero y al foco de teclado. El movimiento se desactiva con la preferencia de movimiento reducido.

## Desarrollo

Instalá Node 24 y, para probar el formulario, PHP 8.1 o posterior. Desde la raíz del repositorio ejecutá lo siguiente.

```sh
npm ci
npm run build
npm test
npm run preview
```

Abrí el [selector local](http://127.0.0.1:8080/). También podés usar `npm run dev` para trabajar en las plantillas con recarga automática. El servidor de Astro no ejecuta PHP. La compilación usa Astro 6.3.8 y genera 54 páginas HTML en `dist/`. El hosting necesita servir esos archivos desde la raíz del subdominio, con PHP habilitado. Conservá el archivo oculto `.htaccess`.

## Edición y pruebas

- `src/pages/index.astro` contiene el selector. `src/pages/[demo]/[...route].astro` genera las páginas de cada propuesta con la cabecera, la galería y el pie de `src/components/`.
- Editá los textos en `data/content.mjs` y `data/institutional.mjs`. Los bloques comunes viven en `src/pages.mjs` y `src/institutional.mjs`. El manifiesto de fotos está en `data/client-images.json`.
- Los estilos de base viven en `public/assets/css/style.css`. La primera demo agrega `demo-1.css` y, en Nosotros, `team.css`. La segunda agrega `modern.css`. El selector usa `selector.css`.
- Los destacados, los perfiles del equipo y los canales de contacto de la Demo 1 viven en `data/original.mjs`. Las plantillas de los destacados y del equipo están en `src/highlights.mjs` y `src/team.mjs`. Los promedios de la misión usan la [estimación de la OMS para 2025](https://www.who.int/es/news-room/fact-sheets/detail/road-traffic-injuries). El dato histórico de 2021 corresponde al [informe de 2023](https://www.who.int/es/publications/i/item/9789240086517).
- `npm test` valida la compilación, las rutas, los recursos, las anclas, las marcas y las etiquetas de indexación. Para simular la publicación y la recuperación ante errores, ejecutá `node --test tools/deploy-cpanel.test.mjs`.
- Para revisar el sitio con Chrome instalado, iniciá `node qa/serve.cjs` en otra terminal tras la compilación. Abrí [la vista de pruebas](http://127.0.0.1:8081/) o ejecutá `npm run test:browser`. Las pruebas cubren navegación, galería, filtros, temas, tamaños de pantalla y auditorías automáticas de accesibilidad.
- Con el mismo servidor, ejecutá `npm run previews` para renovar las capturas del selector y después `npm run build` para incluirlas en la entrega.
- En Windows, `npm run test:contact` prueba el formulario con PHP y correo simulado en la máquina local. Usa los puertos 8082, 8083 y 25260.

## Hosting

La [guía de publicación](docs/publicacion.md) explica cómo activar la actualización de [dev.avt.org.ar](https://dev.avt.org.ar/) desde la rama `dev`. El repositorio es privado. Las credenciales se guardan en GitHub Actions. Se conservan la configuración de correo y el archivo de Apache que tenga el servidor.

## Contenido pendiente

El entorno mantiene `noindex, nofollow`. Las notas, historias y propuestas de agenda identificadas como FPO son de muestra. Faltan datos de contacto, perfiles sociales y la aprobación de textos legales. La efeméride del 15 de noviembre de 2026 no implica una actividad confirmada de la asociación.

Para activar el correo, configurá `CONTACT_EMAIL` y `FROM_EMAIL` en el servidor. El remitente debe estar autorizado por el hosting. El formulario usa `mail()`, reserva la dirección del visitante para `Reply-To` e informa que el envío está deshabilitado cuando falta la configuración. Antes de abrir el servicio al público, probá la entrega en la casilla institucional.

## Materiales

La marca con bandera se adaptó del PDF provisto por AVT. La galería usa fotografías de la asociación. La imagen de la calle de la Demo 1 es una [ilustración conceptual generada con IA](qa/hero-prevencion-prompt.md). Las fotografías ilustrativas de Unsplash se identifican en `tools/download-assets.mjs`, incluida la [fotografía de Zaky Yuhda](https://unsplash.com/fr/photos/une-route-vide-entouree-darbres-et-dherbe-gSpeTgfr8oM).

Los retratos de «Nuestro equipo» se guardan en `public/assets/images/nosotros/` como WebP cuadrados. Usá el nombre y el apellido en minúsculas, sin tildes y con guiones. Para sumar la foto de Mónica Grillo, guardá `monica-grillo.webp` y agregá `photo: 'monica-grillo.webp'` a su perfil en `data/original.mjs`. Mientras falte la foto, el listado y el modal muestran sus iniciales.

Las fotos de Viviam Perrone y Natalio Nicodemo provienen de las dos imágenes grupales de AVT que usa el carrusel. La de Walter Gorbak proviene de su CV. Para la demo se usó una [foto de Silvia Fredes durante su entrevista en Testimonios.ar](https://testimonios.ar/silvia-fredes-martina-esta-en-la-risa-de-los-ninos-que-vienen-a-esta-plaza/). Antes de la publicación definitiva, conviene confirmar el permiso de uso de esa foto o reemplazarla por un retrato de la asociación.

El nombre y el cargo o título de cada integrante salen de `name` y `role`. Cada texto de `bio` se muestra como un párrafo al abrir el perfil. El cliente aportó el cargo de Mónica Grillo, la trayectoria de Natalio Nicodemo y el CV de Walter Gorbak. Para las reseñas se consultaron la [guía de Madres del Dolor](https://madresdeldolor.org.ar/sites/default/files/var/www/html/sites/default/files/archivos/Gu%C3%ADa%20Para%20V%C3%ADctimas_0.pdf#page=3), la [entrevista a Silvia Fredes](https://testimonios.ar/silvia-fredes-martina-esta-en-la-risa-de-los-ninos-que-vienen-a-esta-plaza/) y el [mapa de Estrellas Amarillas de la Ciudad](https://buenosaires.gob.ar/movilidad-e-infraestructura/movilidad/seguridad-vial/mapa-de-estrellas-amarillas-en-la-ciudad).

Las fotos ilustrativas de las notas se descargan desde las direcciones de Unsplash registradas en `tools/download-assets.mjs`. Las fichas de [bicicleta](https://unsplash.com/photos/gray-fixie-bike-leaning-on-black-wall-tG36rvCeqng), [educación](https://unsplash.com/es/fotos/a-group-of-people-in-a-room-with-a-projector-screen-1-aA2Fadydc), [comunidad](https://unsplash.com/photos/four-person-hands-wrap-around-shoulders-while-looking-at-sunset-PGnqT0rXWLs), [ciudad](https://unsplash.com/photos/pathway-between-high-rise-buildings-nV7GJmSq3zc) y [encuentro](https://unsplash.com/photos/person-gesturing-during-meeting-with-laptop-5QgIuuBxKwM) remiten a la [licencia de Unsplash](https://unsplash.com/license). Antes de la publicación definitiva conviene revisar los permisos de terceros sobre rostros y marcas según los [términos de uso](https://unsplash.com/terms).

Las fuentes Lora, Manrope y Nunito Sans se sirven localmente y tienen sus licencias OFL en `public/assets/fonts/`. Se incluyen Bootstrap 5.3.8 con licencia MIT y Font Awesome Free 6.7.2 con los avisos de licencia correspondientes.
