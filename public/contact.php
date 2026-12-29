<?php
declare(strict_types=1);

/* Configure here or, preferably, through hosting environment variables.
 * Empty defaults intentionally prevent delivery to an invented address.
 * No credentials belong in this repository. PHP 8.1+.
 */
const CONTACT_EMAIL = ''; // Recipient: or env CONTACT_EMAIL.
const AVT_MAIL_FILE = ''; // Only the deployment sets this private filename.
const AVT_ISOLATED = false;
const FROM_EMAIL = '';    // Sender authorized by the hosting domain: or env FROM_EMAIL.
const FROM_NAME = 'AVT · Sitio web'; // Or env FROM_NAME.
const MINIMUM_SECONDS = 3;
const MAX_MESSAGE_LENGTH = 5000;
const RATE_WINDOW = 900;
const RATE_ATTEMPTS = 5;

ini_set('display_errors', '0');
ini_set('log_errors', '1');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $payload): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

set_exception_handler(static function (Throwable $error): void {
    // Log only the error type. Never log form contents or recipient addresses.
    error_log('AVT contact: ' . get_class($error));
    respond(503, ['ok' => false, 'message' => 'Ocurrió un error. No pudimos enviar el mensaje. Intentá nuevamente más tarde.']);
});

function textLength(string $value): int {
    return preg_match_all('/./us', $value) ?: 0;
}

function input(string $key): string {
    $value = $_POST[$key] ?? '';
    if (!is_string($value) || !preg_match('//u', $value)) {
        respond(422, ['ok' => false, 'message' => 'Revisá los datos del formulario.']);
    }
    return trim($value);
}

function clean(string $value): string {
    return trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', strip_tags($value)) ?? '');
}

function safeEmail(string $value): bool {
    return strlen($value) <= 254 && !preg_match('/[\r\n\x00]/', $value) && filter_var($value, FILTER_VALIDATE_EMAIL) !== false;
}

/** Atomic per-IP rate limiting; files contain timestamps only, outside the web root.
 * If storage is unavailable, fail closed. CONTACT_RATE_DIR may select a private writable directory.
 */
function rateLimit(string $bucket, int $maximum): void {
    $directory = getenv('CONTACT_RATE_DIR') ?: sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'avt-contact-' . substr(hash('sha256', __DIR__), 0, 12);
    if (!is_dir($directory) && !@mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Rate storage unavailable');
    }
    $identity = hash('sha256', __DIR__ . '|' . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
    $path = $directory . DIRECTORY_SEPARATOR . $bucket . '-' . $identity . '.json';
    $file = @fopen($path, 'c+');
    if ($file === false || !flock($file, LOCK_EX)) throw new RuntimeException('Rate storage lock unavailable');
    $raw = stream_get_contents($file);
    $entries = json_decode($raw ?: '[]', true);
    $entries = is_array($entries) ? array_values(array_filter($entries, static fn($time): bool => is_int($time) && $time > time() - RATE_WINDOW)) : [];
    if (count($entries) >= $maximum) {
        flock($file, LOCK_UN);
        fclose($file);
        header('Retry-After: ' . RATE_WINDOW);
        respond(429, ['ok' => false, 'message' => 'Recibimos varios intentos en poco tiempo. Esperá 15 minutos antes de volver a intentar.']);
    }
    $entries[] = time();
    rewind($file);
    if (!ftruncate($file, 0) || fwrite($file, json_encode($entries)) === false || !fflush($file)) {
        throw new RuntimeException('Rate storage write failed');
    }
    flock($file, LOCK_UN);
    fclose($file);
    // Bounded opportunistic cleanup. No user-controlled paths or message data are stored.
    if (random_int(1, 20) === 1) {
        $checked = 0;
        foreach (new DirectoryIterator($directory) as $entry) {
            if (++$checked > 200) break;
            if ($entry->isFile() && !$entry->isLink() && preg_match('/^(request|send)-[a-f0-9]{64}\.json$/', $entry->getFilename()) && $entry->getMTime() < time() - 2 * RATE_WINDOW) {
                @unlink($entry->getPathname());
            }
        }
    }
}

/** Replace this adapter with PHPMailer + SMTP when the hosting provides it. */
function deliver(string $recipient, string $sender, string $senderName, string $replyTo, string $subject, string $body): bool {
    $headers = [
        'From' => '=?UTF-8?B?' . base64_encode($senderName) . '?= <' . $sender . '>',
        'Reply-To' => $replyTo,
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => 'base64',
    ];
    return @mail($recipient, '=?UTF-8?B?' . base64_encode($subject) . '?=', chunk_split(base64_encode($body)), $headers);
}

if (AVT_ISOLATED && !preg_match('/^(?:www\.)?avt\.org\.ar(?::(?:80|443))?$/iD', $_SERVER['HTTP_HOST'] ?? '')) {
    respond(404, ['ok' => false]);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(405, ['ok' => false, 'message' => 'Usá el formulario para enviar tu consulta.']);
}
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 40000) {
    respond(413, ['ok' => false, 'message' => 'El mensaje es demasiado extenso.']);
}
// A token is required even if the Origin header is absent; cross-site requests are rejected.
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
    respond(403, ['ok' => false, 'message' => 'Abrí el formulario desde este sitio.']);
}
rateLimit('request', 60);
$secure = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_name('avt_contact');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $secure, 'httponly' => true, 'samesite' => 'Strict']);
if (!session_start(['use_strict_mode' => true, 'use_only_cookies' => true])) throw new RuntimeException('Session unavailable');
$_SESSION['tokens'] = array_filter($_SESSION['tokens'] ?? [], static fn($started): bool => is_int($started) && $started > time() - 7200);
$action = input('action');
$recipient = getenv('CONTACT_EMAIL') ?: CONTACT_EMAIL;
$sender = getenv('FROM_EMAIL') ?: FROM_EMAIL;
$senderName = getenv('FROM_NAME') ?: FROM_NAME;
if (AVT_MAIL_FILE !== '') {
    $path = dirname(__DIR__, AVT_ISOLATED ? 2 : 1) . '/.avt-mail/' . AVT_MAIL_FILE;
    if (!is_file($path) || is_link($path)) throw new RuntimeException('Mail configuration unavailable');
    $recipient = trim((string) @file_get_contents($path));
    if (!safeEmail($recipient) || !is_callable('mail')) throw new RuntimeException('Mail unavailable');
    $sender = 'hola@avt.org.ar';
    $senderName = FROM_NAME;
}
if ($action === 'prepare') {
    // Keep several tokens so forms open in separate tabs work independently.
    if (count($_SESSION['tokens']) >= 8) array_shift($_SESSION['tokens']);
    $token = bin2hex(random_bytes(32));
    $_SESSION['tokens'][$token] = time();
    respond(200, ['ok' => true, 'token' => $token, 'minimumWait' => MINIMUM_SECONDS]);
}
if ($action !== 'send') respond(400, ['ok' => false, 'message' => 'Solicitud inválida.']);
$token = input('token');
if (strlen($token) !== 64 || !isset($_SESSION['tokens'][$token])) {
    respond(403, ['ok' => false, 'code' => 'token', 'message' => 'La sesión del formulario venció. Volvé a presionar Enviar mensaje.']);
}
if (input('website') !== '') respond(422, ['ok' => false, 'message' => 'No pudimos validar el formulario.']);
if (time() - $_SESSION['tokens'][$token] < MINIMUM_SECONDS) {
    respond(429, ['ok' => false, 'message' => 'Esperá unos segundos y volvé a enviar el formulario.']);
}
rateLimit('send', RATE_ATTEMPTS);
$nameRaw = input('name');
$email = input('email');
$phone = input('phone');
$reason = input('reason');
$messageRaw = input('message');
$name = clean($nameRaw);
$message = clean($messageRaw);
$reasons = ['Consulta general', 'Prevención', 'Eventos', 'Prensa', 'Instituciones', 'Otro'];
$errors = [];
if (textLength($name) < 2 || textLength($nameRaw) > 100 || preg_match('/[\r\n]/', $nameRaw)) $errors['name'] = true;
if (!safeEmail($email)) $errors['email'] = true;
if (strlen($phone) > 30 || ($phone !== '' && !preg_match('/^[+0-9() .-]{5,30}$/', $phone))) $errors['phone'] = true;
if (!in_array($reason, $reasons, true)) $errors['reason'] = true;
if (textLength($message) < 10 || textLength($messageRaw) > MAX_MESSAGE_LENGTH) $errors['message'] = true;
if (input('privacy') !== 'accepted') $errors['privacy'] = true;
if ($errors) respond(422, ['ok' => false, 'fields' => $errors, 'message' => 'Revisá los campos obligatorios, el email y la extensión del mensaje.']);
if (!safeEmail($recipient) || !safeEmail($sender) || preg_match('/[\r\n\x00]/', $senderName) || strlen($senderName) > 200 || str_ends_with($recipient, '.invalid') || str_ends_with($sender, '.invalid')) {
    respond(503, ['ok' => false, 'message' => 'El envío de consultas todavía no está habilitado. Por favor, intentá más adelante.']);
}
$body = "Consulta desde el sitio AVT\r\n\r\nNombre: {$name}\r\nEmail: {$email}\r\nTeléfono: " . ($phone ?: 'No informado') . "\r\nMotivo: {$reason}\r\nPrivacidad: aceptada\r\n\r\nMensaje:\r\n{$message}\r\n";
if (!deliver($recipient, $sender, $senderName, $email, 'Consulta AVT — ' . $reason, $body)) {
    respond(503, ['ok' => false, 'message' => 'Ocurrió un error. El mensaje no pudo enviarse. Probá nuevamente más tarde.']);
}
unset($_SESSION['tokens'][$token]);
respond(200, ['ok' => true, 'message' => 'Mensaje enviado. Gracias por escribirnos.']);
