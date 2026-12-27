(function () {
  "use strict";

  const SONG_FORM_GENRE_RULES = Object.freeze({
    "festival-edm": Object.freeze({ target: "trance", allowed: Object.freeze(["trance", "goa", "house", "hardtechno", "techno"]) }),
    "techno-peak-time": Object.freeze({ target: "techno", allowed: Object.freeze(["techno", "hardtechno", "industrial"]) }),
    "deep-house-journey": Object.freeze({ target: "house", allowed: Object.freeze(["house", "afrobeats", "ambient"]) }),
    "lofi-tape": Object.freeze({ target: "lofi", allowed: Object.freeze(["lofi", "ambient"]) }),
    "dnb-roller": Object.freeze({ target: "drumandbass", allowed: Object.freeze(["drumandbass", "drill", "trap"]) }),
    "warmup-set": Object.freeze({ target: "ambient", allowed: Object.freeze(["ambient", "lofi", "house", "synthwave"]) }),
    "prime-time-set": Object.freeze({ target: "hardtechno", allowed: Object.freeze(["techno", "hardtechno", "trance", "goa", "drumandbass"]) }),
    "closing-set": Object.freeze({ target: "synthwave", allowed: Object.freeze(["ambient", "synthwave", "house", "reggae"]) }),
    "cinematic-drop": Object.freeze({ target: "synthwave", allowed: Object.freeze(["synthwave", "ambient", "trance"]) }),
    "reggae-dub": Object.freeze({ target: "reggae", allowed: Object.freeze(["reggae", "ska"]) }),
    "reggae-roots": Object.freeze({ target: "reggae", allowed: Object.freeze(["reggae"]) }),
    "ska-party": Object.freeze({ target: "ska", allowed: Object.freeze(["ska"]) }),
    "rock-anthem": Object.freeze({ target: "rock", allowed: Object.freeze(["rock"]) }),
    "metal-breakdown": Object.freeze({ target: "metal", allowed: Object.freeze(["metal"]) }),
    "pop-radio": Object.freeze({ target: "pop", allowed: Object.freeze(["pop"]) }),
    "punk-fast": Object.freeze({ target: "punk", allowed: Object.freeze(["punk", "rock"]) }),
  });

  function applySongFormGenreCoercion(ctx) {
    const state = ctx?.state;
    if (!state) return false;
    if (!ctx?.isPhraseBoundary || !ctx?.allowSongFormGenreCoercion) return false;
    // SOLO LA FORMA QUE ELIGIÓ EL USUARIO OBLIGA AL GÉNERO (2026-11-03, «se meten géneros que no están en la
    // lista»). La forma casi nunca es «auto»: la ponen sola el perfil del género y la cara de la canción. Y
    // al rotar, la de la canción saliente sigue puesta unos compases (la cara manda en su canción): medido
    // con una sonda de rotación, techno→trance→house y a los 4 compases la coerción devolvía house a TECHNO
    // porque la forma seguía siendo techno-peak-time. Con lofi detrás de festival-edm metía TRANCE, que nadie
    // había elegido. La regla existe para que un «quiero forma X» del usuario lleve su género, nada más.
    if (state.__songFormElegidaPorUsuario !== true) return false;

    const songForm = String(ctx.songForm || "auto");
    const rule = SONG_FORM_GENRE_RULES[songForm];
    if (!rule) return false;

    const currentGenre = String(state.autoComposerGenre || "");
    if (rule.allowed.includes(currentGenre)) return false;

    const target = rule.target;
    // Setter canónico (system): coerción de subsistema — género + pending limpio.
    window.setAutoComposerGenre(target, { mode: "system", pending: null });

    if (typeof ctx.applyAutoComposerGenreImmediate === "function") {
      ctx.applyAutoComposerGenreImmediate(target, { smoothTransition: true });
    }
    if (typeof ctx.applyAutoComposerGenreInstrumentHint === "function") {
      ctx.applyAutoComposerGenreInstrumentHint(target);
    }
    return true;
  }

  window.AutoDjGenreCoercion = Object.freeze({
    applySongFormGenreCoercion,
    SONG_FORM_GENRE_RULES,
  });
})();
