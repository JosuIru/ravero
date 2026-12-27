/**
 * SOLO PARA CASA — lo que no se publica en la web, y las frases que delatan un documento interno (2026-12-27).
 * ============================================================================
 * La ayuda pública llevaba dentro los planes de redes sociales, y colgaban a la vista los paneles de trabajo. Se
 * mira por dos lados: por NOMBRE (esto no sube) y por CONTENIDO (un documento interno con otro nombre tampoco).
 * Lo usan build-web-bundle.js, que lo borra, y validate/deploy-sin-material-bloqueado.js, que para la publicación.
 */
'use strict';

const SOLO_PARA_CASA = ['dashboard.html', 'escucha.html', 'docs', 'excelencia-musical.html', 'test-instrumentos.html',
  'arquitectura.html', 'test-mando.html', 'referencias-sonido.html', 'ronda-ciega.html', 'reportes', 'CLAUDE.md', '.claude', '.git'];

// Frases enteras y no palabras sueltas: «presupuesto» o «ingresos» a secas salen en el motor y en textos normales.
const FRASES_INTERNAS = [
  /plan de negocio|modelo de negocio|business plan|negozio-plan/i,
  /presupuesto (?:de|del|para) (?:la |el )?(?:proyecto|web|cliente|campaña|empresa)/i,
  /previsi[oó]n de (?:ingresos|ventas)|punto de equilibrio|captar inversi[oó]n|inversores|subvenci[oó]n|nlnet/i,
  /textos de perfil|primeras publicaciones|publicaci[oó]n semanal|calendario de publicaciones/i,
  /\/home\/josu|\.netrc|gestor de contraseñas|veredictos?\.json/i,
];

module.exports = { SOLO_PARA_CASA, FRASES_INTERNAS };
