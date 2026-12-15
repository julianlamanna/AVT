# Publicación en dev.avt.org.ar

La rama `dev` alimenta la [demo de AVT](https://dev.avt.org.ar/). Los cambios en `main` y `dev` y sus solicitudes de incorporación generan y prueban el sitio. El [flujo AVT](https://github.com/julianlamanna/AVT/actions/workflows/avt.yml) guarda durante 14 días un ZIP con el contenido de `dist/`, incluido `.htaccess`.

## Primera publicación

1. En el cPanel de AVT, entrá en **Seguridad → Administrar tokens de API** y creá un token para este proyecto. Guardalo directamente en GitHub.
2. En [Actions secrets](https://github.com/julianlamanna/AVT/settings/secrets/actions), agregá dos secretos del repositorio. `CPANEL_USERNAME` contiene el usuario de cPanel y `AVT_ACTIONS` contiene el token. Evitá enviarlos por chat o incluirlos en archivos.
3. En **Actions → AVT → Run workflow**, elegí la rama `dev`, marcá **Publicar en dev.avt.org.ar** y ejecutá el flujo. Al terminar, comprobá el [selector](https://dev.avt.org.ar/), la [Demo 1](https://dev.avt.org.ar/demo-1/) y la [Demo 2](https://dev.avt.org.ar/demo-2/).

Para publicar automáticamente cada actualización de `dev`, creá la [variable del repositorio](https://github.com/julianlamanna/AVT/settings/variables/actions) `AVT_DEPLOY` con el valor `true`. Podés desactivar esa opción quitando la variable. La publicación manual queda disponible.

## Caché del hosting

Si la dirección corta sigue mostrando una portada anterior, en el flujo manual de `dev` seleccioná solo **Verificar la versión publicada y refrescar la caché de AVT**. Primero se comprueba que el selector y los recursos publicados corresponden a la compilación. Si hay diferencias al abrir las direcciones sin parámetros, se renueva la caché temporal de NGINX de la cuenta AVT, incluido el dominio principal. Este modo no cambia archivos ni configuraciones y se detiene si la cuenta aloja otros dominios.

## Respaldo y recuperación

El flujo usa HTTPS en `dev.avt.org.ar:2083`. Antes de subir archivos confirma que cPanel asigna al subdominio una carpeta propia en `~/dev.avt.org.ar` y reconoce la portada de AVT. Si la configuración difiere, la publicación se detiene. El flujo mantiene `.well-known`, `.htaccess` y `contact.php` existentes.

La versión se prepara fuera del sitio. Los elementos reemplazados se guardan en `~/.avt-…/previous/`. El registro del paso de publicación indica el nombre exacto. Tras comprobar por HTTPS las páginas y los recursos, el primer despliegue mueve a ese mismo respaldo las carpetas antiguas de AVT. Si una operación falla, el flujo intenta revertir los traslados.

Ante una interrupción, activá **Mostrar archivos ocultos** en el administrador de archivos de cPanel. Revisá `previous/` y `next/`. Si hay que restaurar la carpeta anterior, apartá primero los archivos nuevos a una carpeta privada y devolvé los elementos respaldados a `~/dev.avt.org.ar/`, excepto `commit.txt` y `ready.txt`. Conservá los archivos de configuración y las carpetas ajenas al sitio. Los respaldos privados permanecen en la cuenta hasta que decidas retirarlos.
