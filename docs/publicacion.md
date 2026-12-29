# Publicación de AVT

## Producción en avt.org.ar

El [flujo de producción](../.github/workflows/production.yml) valida cada actualización de `feature/production` y `main` y cada solicitud de incorporación a `main`. Comprueba la compilación, los enlaces y los metadatos, la sintaxis de PHP, el despliegue simulado y la navegación con Chrome. Un push o un merge solo ejecuta esas comprobaciones.

La compilación sirve la portada original en `/`, las secciones en rutas como `/nosotros/` y el formulario en `/contact.php`. Excluye el selector, las carpetas de las demos y sus recursos exclusivos. Las URL canónicas y sociales apuntan a `https://avt.org.ar/`. El paquete permite la indexación.

### Antes del primer lanzamiento

1. Revisá con AVT los [contenidos y permisos pendientes](../README.md#contenido-pendiente). Configurá `CONTACT_EMAIL` y `FROM_EMAIL` en el hosting y verificá el remitente y la recepción en la casilla institucional.
2. Confirmá el acceso HTTPS a `avt.org.ar:2083` y que cPanel asigne al dominio una raíz exclusiva en `~/public_html`. El script admite `www.avt.org.ar` como alias. Si encuentra otras raíces compartidas o anidadas, demos, una portada ajena, un índice incompatible o un `.htaccess` con `noindex`, se detiene. Para la instalación inicial puede faltar `index.html` si las carpetas que va a instalar están libres. No borres archivos para forzar la validación.
3. En [Settings → Environments](https://github.com/julianlamanna/AVT/settings/environments) configurá `production` para la rama `main`. Guardá el usuario de cPanel en `AVT_PROD_CPANEL_USERNAME` y un token específico en `AVT_PROD_CPANEL_TOKEN` como secretos del entorno. Podés exigir un revisor. Los secretos de desarrollo y `AVT_DEPLOY` quedan separados.
4. Revisá los cambios antes de integrarlos en `main`. La ejecución manual estará disponible una vez que el flujo esté en esa rama.

### Ejecución manual

En **Actions → AVT · Producción → Run workflow**, seleccioná `main`. Dejá la confirmación vacía para hacer solo las pruebas. Para publicar, escribí `avt.org.ar` en el campo de confirmación y ejecutá el flujo.

La ejecución confirmada guarda el paquete probado durante 14 días, con `.htaccess` incluido. El trabajo de publicación descarga ese mismo paquete, comprueba que el commit siga siendo el último de `main` y vuelve a validar el destino antes de acceder a cPanel. Si ya existen `.htaccess` o `contact.php`, conserva las copias del servidor. Respeta `.well-known` y las carpetas ajenas a la entrega.

Prepará un respaldo independiente antes del primer lanzamiento. El script prepara los archivos fuera de la raíz web, respalda los elementos que reemplaza en `~/.avt-…/previous/`, cambia la portada al final y verifica las páginas y los recursos por HTTPS con una consulta de versión. Si falla, intenta revertir los traslados. El flujo de producción no purga la caché de la cuenta. Tras la publicación, comprobá también las URL sin parámetros y el correo. Ante una interrupción, usá el procedimiento de recuperación del final con la raíz `~/public_html/`.

## Desarrollo en dev.avt.org.ar

La rama `dev` alimenta la [demo de AVT](https://dev.avt.org.ar/). El [flujo de desarrollo](../.github/workflows/avt.yml) compila el selector y las dos propuestas con `npm run build:demos` y conserva el paquete durante 14 días. Las demos tienen bloqueada la indexación.

### Primera publicación en desarrollo

1. En el cPanel de AVT, entrá en **Seguridad → Administrar tokens de API** y creá un token para este proyecto. Guardalo directamente en GitHub.
2. En [Actions secrets](https://github.com/julianlamanna/AVT/settings/secrets/actions), agregá dos secretos del repositorio. `CPANEL_USERNAME` contiene el usuario de cPanel y `AVT_ACTIONS` contiene el token. Evitá enviarlos por chat o incluirlos en archivos.
3. En **Actions → AVT · Desarrollo → Run workflow**, elegí la rama `dev`, marcá **Publicar en dev.avt.org.ar** y ejecutá el flujo. Al terminar, comprobá el [selector](https://dev.avt.org.ar/), la [Demo 1](https://dev.avt.org.ar/demo-1/) y la [Demo 2](https://dev.avt.org.ar/demo-2/).

Para publicar automáticamente cada actualización de `dev`, creá la [variable del repositorio](https://github.com/julianlamanna/AVT/settings/variables/actions) `AVT_DEPLOY` con el valor `true`. Podés desactivar esa opción quitando la variable. La publicación manual queda disponible.

### Caché del hosting

Si la dirección corta sigue mostrando una portada anterior, en el flujo manual de `dev` seleccioná solo **Verificar la versión publicada y refrescar la caché de AVT**. Primero se comprueba que el selector y los recursos publicados corresponden a la compilación. Si hay diferencias al abrir las direcciones sin parámetros, se renueva la caché temporal de NGINX de la cuenta AVT, incluido el dominio principal. Este modo no cambia archivos ni configuraciones y se detiene si la cuenta aloja otros dominios.

## Respaldo y recuperación

El flujo de desarrollo usa HTTPS en `dev.avt.org.ar:2083`. Antes de subir archivos confirma que cPanel asigna al subdominio una carpeta propia en `~/dev.avt.org.ar` y reconoce la portada de AVT. Si la configuración difiere, la publicación se detiene. El flujo mantiene `.well-known`, `.htaccess` y `contact.php` existentes.

La versión se prepara fuera del sitio. Los elementos reemplazados se guardan en `~/.avt-…/previous/`. El registro del paso de publicación indica el nombre exacto. Tras comprobar por HTTPS las páginas y los recursos, el primer despliegue mueve a ese mismo respaldo las carpetas antiguas de AVT. Si una operación falla, el flujo intenta revertir los traslados.

Ante una interrupción, activá **Mostrar archivos ocultos** en el administrador de archivos de cPanel. Revisá `previous/` y `next/`. Si hay que restaurar la carpeta anterior, apartá primero los archivos nuevos a una carpeta privada y devolvé los elementos respaldados a la raíz correspondiente (`~/dev.avt.org.ar/` o `~/public_html/`), excepto `commit.txt` y `ready.txt`. Conservá los archivos de configuración y las carpetas ajenas al sitio. Los respaldos privados permanecen en la cuenta hasta que decidas retirarlos.
