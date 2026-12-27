<?php
/**
 * Configuración del API Proxy
 *
 * INSTRUCCIONES:
 * 1. Copia este archivo como config.php
 * 2. Reemplaza 'tu-api-key-aqui' con tu API key de Claude
 * 3. Asegúrate de que config.php NO esté en el repositorio (.gitignore)
 */

define('CLAUDE_API_KEY', 'tu-api-key-aqui');

/**
 * Opcionales. Si NO se definen, el proxy mantiene el comportamiento de siempre.
 */

// Tope de tokens por respuesta. Un cliente que pida más, recibe este tope.
// define('MAX_TOKENS_PERMITIDOS', 1500);

// Peticiones por minuto y por IP (0 = sin límite). Corta el abuso automatizado.
// define('PETICIONES_POR_MINUTO', 60);

// Si se define, solo estos orígenes pueden llamar desde un NAVEGADOR (CORS).
// No frena a curl: eso lo hace PETICIONES_POR_MINUTO. Añade aquí el dominio real
// y los de desarrollo que uses (localhost con su puerto, tauri://localhost...).
// define('ALLOWED_ORIGINS', ['https://gailu.net', 'http://localhost:8123']);
