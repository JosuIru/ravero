<?php
/**
 * CUÁNTA GENTE HAY CONECTADA AHORA (2026-12-25, el usuario: «un pequeño contador de la gente conectada en ese momento,
 * sin aviso de cookies y sin que consuma»).
 * ================================================================
 * Cada pestaña de Ravero manda una señal por minuto con un número al azar que solo vive en su memoria (ni cookie ni
 * localStorage: por eso no hace falta aviso). Aquí se apunta «ese número dio señales a tal hora» y se devuelve cuántos
 * siguen vivos. No se guarda la IP, ni el navegador, ni historial: una libreta de números con su hora, que caducan solos.
 *
 * Barato a propósito: una petición corta por minuto y pestaña, un archivo pequeño con cerrojo. Nada queda esperando
 * (no ocupa plazas de PHP como el mando). Vale para PHP 7.4 y 8. La carpeta datos-conectados/ la crea él y no se puede
 * leer desde fuera.
 */
declare(strict_types=1);
ini_set('display_errors', '0');

const CARPETA_DE_CONECTADOS = __DIR__ . '/datos-conectados';
const LIBRETA_DE_CONECTADOS = CARPETA_DE_CONECTADOS . '/senales.json';
const FORMATO_DE_LA_SENAL = '/^[a-z0-9]{16}$/';
// La pestaña avisa cada 60 s; con 150 s se perdona una señal perdida (red floja, pestaña dormida un momento).
const SEGUNDOS_DE_VIDA = 150;
// Tope de la libreta: si alguien se inventa números para inflar el contador, el archivo no crece sin fin.
const MAXIMO_DE_SENALES = 5000;

function responderConectados(int $codigo, array $respuesta): void
{
    http_response_code($codigo);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($respuesta);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') responderConectados(405, ['error' => 'metodo']);
$peticion = json_decode((string) file_get_contents('php://input', false, null, 0, 200), true);
$senal = is_array($peticion) && is_string($peticion['senal'] ?? null) ? $peticion['senal'] : '';
if (!preg_match(FORMATO_DE_LA_SENAL, $senal)) responderConectados(400, ['error' => 'senal']);
$seVa = !empty($peticion['adios']);

if (!is_dir(CARPETA_DE_CONECTADOS)) @mkdir(CARPETA_DE_CONECTADOS, 0700, true);
if (!is_file(CARPETA_DE_CONECTADOS . '/.htaccess')) @file_put_contents(CARPETA_DE_CONECTADOS . '/.htaccess', "Require all denied\n");

$libreta = @fopen(LIBRETA_DE_CONECTADOS, 'c+');
if (!$libreta || !flock($libreta, LOCK_EX)) responderConectados(503, ['error' => 'cerrojo']);
$apuntadas = json_decode((string) stream_get_contents($libreta), true);
if (!is_array($apuntadas)) $apuntadas = [];

$ahora = time();
$vivas = [];
foreach ($apuntadas as $senalApuntada => $ultimaVez) {
    if (is_int($ultimaVez) && $ahora - $ultimaVez < SEGUNDOS_DE_VIDA) $vivas[(string) $senalApuntada] = $ultimaVez;
}
if ($seVa) {
    unset($vivas[$senal]);
} elseif (isset($vivas[$senal]) || count($vivas) < MAXIMO_DE_SENALES) {
    $vivas[$senal] = $ahora;
}

ftruncate($libreta, 0);
rewind($libreta);
fwrite($libreta, json_encode($vivas));
fflush($libreta);
flock($libreta, LOCK_UN);
fclose($libreta);

responderConectados(200, ['conectados' => count($vivas)]);
