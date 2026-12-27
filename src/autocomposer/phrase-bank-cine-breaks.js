/**
 * BANCO DE FRASES DE CINE-BREAKS (fusión, 2026-12-21)
 * ================================================================================================
 * CINE-BREAKS (fusión, 2026-12-21). El usuario: «cine breaks suena flojo, mucha trompetilla y poca música
 * frenética». Cantaba del banco de arriba (electro-funk: vamp, clavinet, grito de metales) con saltos de sinte, y el
 * juez la marcaba SALTARINA (46 % de paso). Un tráiler sobre breaks a 170 canta como una orquesta con prisa: líneas por
 * grados en menor natural que corren en corcheas y semicorcheas, y el himno de notas largas encima del break. Un solo
 * salto por frase, y para llamar.
 * Se cuelga del banco (phrase-bank.js, que se carga antes y elige este por BANCO_DE_LA_CARA): el banco ya pasa del tope de tamaño.
 */
(function () {
  'use strict';
  if (!window.PhraseBank || !window.PhraseBank.PHRASES) return;
  window.PhraseBank.PHRASES['fusion-cine-breaks'] = [
      {
        name: "cine-ostinato-que-sube",
        // La cuerda que corre hacia arriba y se deja caer: el motor de cualquier persecución.
        notes: [[0, 0.5], [2, 0.5], [3, 0.5], [2, 0.5], [3, 0.5], [5, 0.5], [7, 1], [5, 0.5], [3, 0.5], [2, 1], [0, 2]],
      },
      {
        name: "cine-himno",
        // Notas largas sobre el break que va a doble: el contraste que levanta el pecho.
        notes: [[7, 1], [8, 1], [7, 1], [5, 1], [3, 2], [2, 1], [3, 1], [5, 4]],
      },
      {
        name: "cine-carrera",
        // Semicorcheas que dan vueltas a la quinta y bajan: lo frenético.
        notes: [[7, 0.25], [8, 0.25], [7, 0.25], [5, 0.25], [7, 0.25], [8, 0.25], [10, 0.25], [8, 0.25],
                [7, 0.5], [5, 0.5], [3, 0.5], [2, 0.5], [3, 2]],
      },
      {
        name: "cine-llamada",
        // El único salto: la quinta que llama, y la respuesta que baja por grados.
        notes: [[0, 1], [7, 1], [8, 0.5], [7, 0.5], [5, 0.5], [3, 0.5], [5, 2], [3, 1], [2, 1], [0, 2]],
      },
      {
        name: "cine-descenso-tragico",
        // De la octava a la tercera, por grados: la caída del segundo acto.
        notes: [[12, 1], [10, 0.5], [8, 0.5], [7, 1], [5, 0.5], [3, 0.5], [2, 1], [3, 0.5], [5, 0.5], [3, 2]],
      },
      {
        name: "cine-pulso-de-tension",
        // La nota repetida con su vecina, que empuja hacia arriba sin llegar: el reloj de la cuenta atrás.
        notes: [[3, 0.5], [3, 0.5], [2, 0.5], [3, 0.5], [5, 0.5], [5, 0.5], [3, 0.5], [5, 0.5], [7, 1], [8, 1], [7, 2]],
      },
    ];
})();
