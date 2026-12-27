/**
 * EL ACORDE DE UN GRADO, APILADO EN LA ESCALA DEL COMPÁS — una sola definición para las varas que lo necesitan
 * (expresion, no-acordes, apoyo-del-solista).
 *
 * APILAR TERCERAS SOLO TIENE SENTIDO EN SIETE NOTAS (2026-10-17 en expresion; 2026-11-08 extendido a las otras dos). En
 * una escala de 5, 6 u 8 notas, el grado +2 no es la 3.ª: en la escala de blues de dnb (ocho notas) el «acorde» de Mi♭
 * salía Mi♭-Fa-La♭-Do, sin su 3.ª ni su 5.ª, y no-acordes daba jump-up con 45 % de notas fuera (57 % «sueltas») que eran
 * la quinta y la tercera del acorde. Fuera de las siete notas, el acorde de respaldo es raíz y 5.ª más las terceras y la
 * 7.ª menor que la escala tenga (y, extendido, la 9.ª y la 11.ª que tenga).
 */
'use strict';

function acordeDeLaEscala(raiz, clasesDeEscala, extendida) {
  const escala = [...new Set(clasesDeEscala)].sort((a, b) => a - b);
  if (escala.length !== 7) {
    const acorde = new Set([raiz, (raiz + 7) % 12]);
    const intervalos = extendida ? [2, 3, 4, 5, 10] : [3, 4, 10];
    for (const intervalo of intervalos) if (escala.includes((raiz + intervalo) % 12)) acorde.add((raiz + intervalo) % 12);
    return acorde;
  }
  const paso = escala.indexOf(raiz);
  if (paso < 0) return new Set([raiz, (raiz + 7) % 12]);
  return new Set((extendida ? [0, 1, 2, 3, 4, 6] : [0, 2, 4, 6]).map((salto) => escala[(paso + salto) % escala.length]));
}

module.exports = { acordeDeLaEscala };
