# Publicación de AVT

## Producción en avt.org.ar

El [flujo de producción](../.github/workflows/production.yml) valida cada actualización de `feature/production` y `main` y cada solicitud de incorporación a `main`. Comprueba la compilación, los enlaces y los metadatos, la sintaxis de PHP, el despliegue simulado y la navegación con Chrome. Un push o un merge solo ejecuta esas comprobaciones.

Las 20 rutas públicas incluyen la portada en `/`, ocho secciones, nueve notas y dos fichas de agenda. La compilación excluye las rutas de demostración, las historias ficticias y las actividades de muestra. El formulario apunta a `/contact.php`. Las URL canónicas y sociales usan `https://avt.org.ar/`. El paquete permite la indexación.

### Preparación

1. Revisá con AVT los [contenidos y permisos](../README.md#contenidos-y-correo). Confirmá que el hosting admite PHP 8.1 o posterior y autoriza envíos desde `hola@avt.org.ar`.
2. En [Settings → Environments](https://github.com/julianlamanna/AVT/settings/environments), elegí `production` y limitá los despliegues a la rama `main`. En **Environment secrets** cargá los valores de la tabla. Mantené las credenciales separadas de desarrollo y guardá el destinatario únicamente como secreto.
3. Revisá los cambios antes de integrarlos en `main`. Una vez que el flujo figure en esa rama, podés iniciar la comprobación manual.

| Secreto de producción | Valor |
| --- | --- |
| `AVT_PROD_CPANEL_USERNAME` | Usuario de la cuenta de cPanel que aloja el dominio. |
| `AVT_PROD_CPANEL_TOKEN` | Token de API emitido por cPanel para producción. |
| `AVT_PROD_CONTACT_EMAIL` | Dirección privada que recibirá las consultas del formulario. |

### Probar la conexión sin publicar

En **Actions → AVT · Producción → Run workflow**, seleccioná `main`, dejá el campo `confirmar` vacío y la casilla `probar_formulario` desmarcada. Ejecutá el flujo y revisá el resultado de la comprobación de cPanel.

La prueba autentica la cuenta por HTTPS en `avt.org.ar:2083` y consulta la configuración del dominio, sus alias y los archivos de la raíz. Comprueba que el destino sea `~/public_html/` y revisa si puede instalarse el sitio. No sube ni mueve archivos, no purga cachés y no envía correos. Una lectura exitosa acredita el acceso de consulta. Los permisos de escritura y la entrega del correo se comprueban por separado.

Si la autenticación falla, revisá las credenciales y la vigencia del token. Si la cuenta se autentica pero el destino se rechaza, revisá en cPanel las raíces compartidas o anidadas, los alias, los índices y las reglas de `.htaccess`. No borres archivos para forzar la validación.

### Cómo se sirve el sitio

- **Raíz con alias.** Cada versión ocupa una carpeta propia en `~/public_html/avt-site-<uuid>/`. El flujo conserva `~/public_html/index.html` y las reglas originales de `~/public_html/.htaccess`. Agrega reglas que sirven las rutas del paquete únicamente cuando el dominio solicitado es `avt.org.ar` o `www.avt.org.ar`. La reescritura es interna. El navegador sigue mostrando rutas como `/notas/` y `/contact.php`. Los demás alias conservan su portada y sus reglas anteriores.
- **Raíz exclusiva.** Si la raíz está libre, el flujo puede instalar el paquete directamente en `~/public_html/`. La primera instalación requiere que estén libres `index.html` y las carpetas gestionadas. En las actualizaciones, el flujo verifica que la portada sea de AVT antes de reemplazarla.

### Publicar y verificar el formulario

1. Prepará un respaldo independiente antes del primer lanzamiento. En **Actions → AVT · Producción → Run workflow**, elegí `main` y escribí exactamente `avt.org.ar` en `confirmar`.
2. Si querés probar el correo, marcá `probar_formulario`. Iniciá la ejecución. El flujo repite la comprobación de solo lectura antes de publicar y verifica que el commit siga siendo el último de `main`.
3. La ejecución confirmada guarda el paquete validado durante 14 días, incluido `.htaccess`. El despliegue prepara los archivos fuera de la raíz web y respalda los elementos reemplazados en `~/.avt-…/previous/`. La dirección de destino del formulario se configura en `~/.avt-mail/`, fuera de `public_html`. El remitente es `hola@avt.org.ar`.
4. Para activar la versión, el flujo actualiza `.htaccess` en la raíz con alias o cambia la portada al final en la raíz exclusiva. Luego comprueba por HTTPS las páginas y los recursos con una consulta de versión. Si la instalación falla, intenta revertir los cambios. Producción conserva `.well-known` y las carpetas ajenas al sitio. Una vez validados los archivos instalados y el formulario, el flujo [comprueba la caché automáticamente](#control-automático-de-caché-en-producción).
5. Si marcaste `probar_formulario`, el flujo realiza un solo envío de prueba tras publicar. Verificá por separado la bandeja de entrada y la carpeta de correo no deseado de la casilla configurada. La aceptación del envío por PHP no garantiza la entrega. Si falta el mensaje, revisá la configuración del correo y los registros del hosting antes de repetir la prueba.

### Control automático de caché en producción

Al publicar con `avt.org.ar` no hace falta ejecutar otro flujo. El paso de instalación compara las URL sin parámetros con el paquete que acaba de validar. Revisa todas las páginas, incluidas las notas y los eventos, y los recursos estáticos. También comprueba las referencias locales con versión fija que aparecen en el HTML, como `/assets/css/team.css?v=4`. Con la configuración de alias de AVT, también comprueba la portada de www y acepta su redirección al dominio principal.

- Si todo coincide, conserva la caché. Si detecta diferencias, espera, consulta otra vez el origen con un parámetro único y vuelve a pedir las URL afectadas sin parámetros.
- Solo solicita una renovación a NGINX si el origen coincide y una segunda respuesta HTTP 200 aún difiere del paquete. Antes de renovar, comprueba que se mantengan los dominios y alias revisados. Hace una única solicitud para toda la cuenta de AVT, aunque haya varias URL afectadas. Esto también renueva las copias temporales de desarrollo y los alias. Después vuelve a comprobar las URL públicas.
- Un error HTTP, un fallo de conexión o un origen distinto detienen la comprobación sin disparar una renovación. Si el control falla o persisten diferencias después de la renovación, GitHub Actions informa el fallo y mantiene la instalación ya validada. Revisá el registro antes de reintentar únicamente el control de caché.

Los pushes, las solicitudes de incorporación, las pruebas de conexión y el modo `solo_verificar` no ejecutan esta renovación.

### Revisar una publicación sin reinstalar

En el flujo de producción de `main`, escribí `avt.org.ar` y marcá `solo_verificar`. El flujo revisa por lectura qué versión está activa, compara archivos públicos con el paquete de ese commit por HTTPS y controla las direcciones sin parámetros. No instala archivos ni cambia reglas de Apache. La casilla `probar_formulario` solicita un envío real si las comprobaciones pasan. Dejala vacía si solo necesitás diagnosticar el estado del sitio.

### Renovar únicamente la caché de la cuenta

Para repetir el control con la configuración de alias de AVT, escribí `renovar-cache-avt.org.ar` en `confirmar`. El flujo comprueba que la versión activa coincida con el paquete de `main` y aplica el mismo criterio de renovación automática. No reinstala archivos ni envía correo aunque se marque la opción de prueba.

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

El registro de publicación indica la carpeta privada de respaldo de cada ejecución. Si se interrumpe una instalación, activá **Mostrar archivos ocultos** en el administrador de archivos de cPanel y revisá `previous/` y `next/` antes de intervenir.

### Producción con alias

1. Dejá `index.html` y las carpetas de las versiones en `~/public_html/`. Conservá también el archivo de correo de la versión anterior en `~/.avt-mail/`.
2. Guardá una copia privada del `.htaccess` actual y restaurá `previous/.htaccess` como `~/public_html/.htaccess`. Las reglas restauradas vuelven a dirigir las solicitudes a la carpeta anterior. Si era la primera instalación, se recupera el comportamiento original de la raíz.
3. Verificá ambos dominios de AVT y la portada de los otros alias.

### Producción con raíz exclusiva y desarrollo

El flujo de desarrollo usa HTTPS en `dev.avt.org.ar:2083`. Antes de subir archivos confirma que cPanel asigna al subdominio una carpeta propia en `~/dev.avt.org.ar` y reconoce la portada de AVT. Si la configuración difiere, la publicación se detiene. El flujo mantiene `.well-known`, `.htaccess` y `contact.php` existentes.

La versión se prepara fuera del sitio. Los elementos reemplazados se guardan en `~/.avt-…/previous/`. En desarrollo, tras comprobar por HTTPS las páginas y los recursos, el primer despliegue mueve a ese mismo respaldo las carpetas antiguas de AVT. Si una operación falla, el flujo intenta revertir los traslados.

Para restaurar la versión anterior, apartá primero los archivos nuevos en una carpeta privada y devolvé los elementos respaldados a la raíz correspondiente (`~/dev.avt.org.ar/` o `~/public_html/`), excepto `commit.txt` y `ready.txt`. Conservá los archivos de configuración y las carpetas ajenas al sitio. Los respaldos privados permanecen en la cuenta hasta que decidas retirarlos.
