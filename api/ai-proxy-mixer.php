<?php
/**
 * AI Proxy Simple - Mesa de Mezclas
 * Reenvía peticiones a Claude API sin exponer la clave del servidor.
 *
 * IMPORTANTE: Crear config.php con CLAUDE_API_KEY
 *
 * Endurecido el 2026-09-19. Este endpoint es público y gasta la CLAUDE_API_KEY del
 * servidor, así que no puede ser un relevo abierto para cualquiera:
 *   - Acota `max_tokens`: un cliente no puede pedir 8000 y disparar el gasto.
 *   - Limita el ritmo por IP (por defecto 60/min) para cortar el abuso automatizado.
 *   - Si config.php define ALLOWED_ORIGINS (array), restringe el origen y deja de
 *     aceptar CORS desde cualquier sitio.
 *
 * OJO: CORS solo frena a los NAVEGADORES de otros sitios; no frena a curl. Lo que
 * acota el abuso con script es el límite de ritmo. La solución completa es autenticar
 * (cuentas o un token de sesión); esto solo sube el listón.
 *
 * Todo lo accesorio falla ABIERTO: si el límite de ritmo no puede leer su fichero,
 * la petición pasa. Preferimos servir el chat antes que romperlo.
 */

// Cargar configuración
$configFile = __DIR__ . '/config.php';
if (file_exists($configFile)) {
    require_once $configFile;
} else {
    // Intentar variable de entorno
    define('CLAUDE_API_KEY', getenv('CLAUDE_API_KEY') ?: '');
}

// Valores por defecto; config.php puede sobreescribirlos con define().
if (!defined('MAX_TOKENS_PERMITIDOS')) {
    define('MAX_TOKENS_PERMITIDOS', 1500);
}
if (!defined('PETICIONES_POR_MINUTO')) {
    define('PETICIONES_POR_MINUTO', 60);
}
// 2026-12-09: el cliente elegía modelo y tamaño de entrada a su gusto (el más caro con 200.000 tokens, a cuenta de
// la clave del servidor). Solo pasan los modelos que ofrece el selector de la app (src/core/ai-music-creator.js) y
// cuerpos de hasta 128 KB (la app manda las 10 últimas réplicas, de hasta 1500 tokens cada una).
if (!defined('MODELOS_PERMITIDOS')) {
    define('MODELOS_PERMITIDOS', [
        'claude-haiku-5-5',
        'claude-sonnet-5-5',
        'claude-opus-5-5',
    ]);
}
if (!defined('BYTES_MAXIMOS_DEL_CUERPO')) {
    define('BYTES_MAXIMOS_DEL_CUERPO', 131072);
}

header('Content-Type: application/json');
header('Vary: Origin');

// CORS. Sin ALLOWED_ORIGINS se mantiene el comportamiento de siempre (abierto).
$origen = $_SERVER['HTTP_ORIGIN'] ?? '';
$origenesPermitidos = defined('ALLOWED_ORIGINS') ? (array) ALLOWED_ORIGINS : null;
if ($origenesPermitidos !== null) {
    // Una petición sin cabecera Origin (curl, same-origin) no es un cruce de origen.
    if ($origen !== '' && !in_array($origen, $origenesPermitidos, true)) {
        http_response_code(403);
        die(json_encode(['error' => 'Origin not allowed']));
    }
    if ($origen !== '') {
        header('Access-Control-Allow-Origin: ' . $origen);
    }
} else {
    header('Access-Control-Allow-Origin: *');
}
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, x-api-key, anthropic-version');

// Preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Solo POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    die(json_encode(['error' => 'Method not allowed']));
}

// Verificar API key configurada
if (!defined('CLAUDE_API_KEY') || empty(CLAUDE_API_KEY)) {
    http_response_code(500);
    die(json_encode(['error' => 'API key not configured on server']));
}

// Límite de ritmo por IP (fail-open: nunca deja fuera una petición legítima)
if (!dentroDelLimiteDeRitmo(PETICIONES_POR_MINUTO)) {
    http_response_code(429);
    header('Retry-After: 60');
    die(json_encode(['error' => 'Too many requests']));
}

// Leer body
$body = file_get_contents('php://input');
if (empty($body)) {
    http_response_code(400);
    die(json_encode(['error' => 'Empty request body']));
}

if (strlen($body) > BYTES_MAXIMOS_DEL_CUERPO) {
    http_response_code(413);
    die(json_encode(['error' => 'Request body too large']));
}

// Acotar max_tokens. Solo si el cliente pide MÁS de lo permitido: así la petición
// legítima viaja byte a byte idéntica y nadie nota el cambio.
$datos = json_decode($body, true);
if (!is_array($datos)) {
    http_response_code(400);
    die(json_encode(['error' => 'Invalid JSON']));
}
if (!isset($datos['model']) || !in_array($datos['model'], (array) MODELOS_PERMITIDOS, true)) {
    http_response_code(400);
    die(json_encode(['error' => 'Model not allowed']));
}
if (is_array($datos) && isset($datos['max_tokens']) && (int) $datos['max_tokens'] > MAX_TOKENS_PERMITIDOS) {
    $datos['max_tokens'] = MAX_TOKENS_PERMITIDOS;
    $body = json_encode($datos);
}

// Reenviar a Claude
$ch = curl_init('https://api.anthropic.com/v1/messages');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $body,
    CURLOPT_HTTPHEADER => [
        'x-api-key: ' . CLAUDE_API_KEY,
        'anthropic-version: 2023-06-01',
        'Content-Type: application/json'
    ],
    CURLOPT_TIMEOUT => 60
]);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$error = curl_error($ch);
curl_close($ch);

// Error de curl
if ($error) {
    http_response_code(500);
    die(json_encode(['error' => 'Proxy error: ' . $error]));
}

// Devolver respuesta de Claude
http_response_code($httpCode);
echo $response;

/**
 * ¿La IP sigue dentro del límite? Ventana deslizante de 60 s en un fichero temporal.
 * Cualquier problema (fichero no escribible, flock, JSON roto) devuelve true: el
 * límite es una defensa contra el abuso, no un requisito para que el chat funcione.
 */
function dentroDelLimiteDeRitmo($maxPorMinuto)
{
    $maxPorMinuto = (int) $maxPorMinuto;
    if ($maxPorMinuto <= 0) {
        return true;
    }

    $ip = $_SERVER['REMOTE_ADDR'] ?? 'desconocida';
    $fichero = sys_get_temp_dir() . '/ai-proxy-mesa-' . md5($ip) . '.json';
    $ahora = time();

    $manejador = @fopen($fichero, 'c+');
    if (!$manejador) {
        return true;
    }
    if (!flock($manejador, LOCK_EX)) {
        fclose($manejador);
        return true;
    }

    $previo = json_decode((string) stream_get_contents($manejador), true);
    $ventana = (is_array($previo) && isset($previo['inicio'], $previo['cuenta'])
        && ($ahora - (int) $previo['inicio']) < 60)
        ? ['inicio' => (int) $previo['inicio'], 'cuenta' => (int) $previo['cuenta']]
        : ['inicio' => $ahora, 'cuenta' => 0];

    $ventana['cuenta']++;
    $dentro = $ventana['cuenta'] <= $maxPorMinuto;

    rewind($manejador);
    ftruncate($manejador, 0);
    fwrite($manejador, json_encode($ventana));
    fflush($manejador);
    flock($manejador, LOCK_UN);
    fclose($manejador);

    return $dentro;
}
