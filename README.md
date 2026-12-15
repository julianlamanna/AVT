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

Abrí el [selector local](http://127.0.0.1:8080/). También podés usar `npm run dev` para trabajar en las plantillas con recarga automática. El servidor de Astro no ejecuta PHP. La compilación usa Astro 6.3.8 y genera 53 páginas HTML en `dist/`. El hosting necesita servir esos archivos desde la raíz del subdominio, con PHP habilitado. Conservá el archivo oculto `.htaccess`.

## Edición y pruebas

- `src/pages/index.astro` contiene el selector. `src/pages/[demo]/[...route].astro` genera las páginas de cada propuesta con la cabecera, la galería y el pie de `src/components/`.
- Editá los textos en `data/content.mjs` y `data/institutional.mjs`. Los bloques comunes viven en `src/pages.mjs` y `src/institutional.mjs`. El manifiesto de fotos está en `data/client-images.json`.
- Los estilos de base viven en `public/assets/css/style.css`. La segunda demo agrega `modern.css`. El selector usa `selector.css`.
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

Las fuentes Lora, Manrope y Nunito Sans se sirven localmente y tienen sus licencias OFL en `public/assets/fonts/`. Se incluyen Bootstrap 5.3.8 con licencia MIT y Font Awesome Free 6.7.2 con los avisos de licencia correspondientes.
