// Red de seguridad para la consolidación de configs duplicadas (ver memoria duplicate-global-functions-risk).
// USO: abrir la app en http://localhost:8080 (hard-reload Ctrl+Shift+R), pegar este script en la consola.
// Devuelve una tabla "NOMBRE  hash  nClaves  bytes". Comparar con golden-snapshot.tsv:
// si un hash cambia tras consolidar una config QUE NO debía cambiar -> la consolidación alteró comportamiento.
(function(){
  const nombresConfig = ["AUTO_COMPOSER_MELODY_PROFILES","AUTO_COMPOSER_GENRE_PROFILES","AUTO_COMPOSER_SCALE_MAP","ORCHESTRATION_PROFILES","GENRE_FILL_PATTERNS","GENRE_ENERGY_CURVES","GENRE_PATTERN_VARIATIONS","PATTERN_SECTION_MODIFIERS","RISER_TYPES","SECTION_FX_PROFILES","TRANSITION_TYPES","CHORD_SUGGESTIONS","AUTO_DJ_MACRO_HARMONY_BY_PHASE","GENRE_TRACK_INSTRUMENTS","AUTO_COMPOSER_CHORUS_CADENCE_GENRES","AUTO_COMPOSER_SECTION_REAL_BANKS"];
  function ordenarRecursivo(v){ if(Array.isArray(v))return v.map(ordenarRecursivo); if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v).sort())o[k]=ordenarRecursivo(v[k]);return o;} return v; }
  function hashCadena(s){ let h=5381; for(let i=0;i<s.length;i++){ h=((h*33)^s.charCodeAt(i))>>>0; } return h; }
  return nombresConfig.map(n=>{
    const v=window[n];
    if(v===undefined) return n+"\tAUSENTE";
    let j; try{ j=JSON.stringify(ordenarRecursivo(v)); }catch(e){ return n+"\tERR"; }
    const nc=(v&&typeof v==='object'&&!Array.isArray(v))?Object.keys(v).length:'-';
    return n+"\t"+hashCadena(j)+"\t"+nc+"\t"+j.length;
  }).join("\n");
})()
