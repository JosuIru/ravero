// LA MEDICIÓN BUENA: arranca el MODO RADIO REAL (__iniciarRadio) y lo deja sonar mucho
// rato, midiendo cada pocos segundos el ÚLTIMO trozo renderizado. Si el trozo 20 satura
// más que el trozo 2, la degradación con el tiempo es real y se puede perseguir.
// Rutas RELATIVAS al propio fichero (2026-08-17): estaban cableadas a
// la carpeta de un equipo concreto, así que en cualquier otro equipo o checkout
// reventaban con MODULE_NOT_FOUND antes de medir nada.
const http=require('http'); const fs=require('fs'); const path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=require('path').resolve(__dirname, '..', '..');
const GEN=process.argv[2]||'dark'; const MIN=Number(process.argv[3]||6);
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wav':'audio/wav','.mp3':'audio/mpeg','.flac':'audio/flac','.ogg':'audio/ogg','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
function server(){return new Promise(r=>{const s=http.createServer((rq,rs)=>{const rel=decodeURIComponent(rq.url.split('?')[0]).replace(/^\/+/,'')||'index.html';const abs=path.join(ROOT,rel);if(!abs.startsWith(ROOT)||!fs.existsSync(abs)||fs.statSync(abs).isDirectory()){rs.writeHead(404);rs.end();return;}rs.writeHead(200,{'Content-Type':MIME[path.extname(abs)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(abs).pipe(rs);});s.listen(0,'127.0.0.1',()=>r(s));});}
(async()=>{
  const srv=await server(); const port=srv.address().port;
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',protocolTimeout:0,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--mute-audio', '--use-fake-device-for-media-stream']});
  const p=await b.newPage();
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle2',timeout:60000});
  await new Promise(r=>setTimeout(r,4000));
  const arranque = await p.evaluate(async (g)=>{
    if(typeof window.__iniciarRadio!=='function') return {error:'sin __iniciarRadio'};
    window.__muestras=[];
    try { await window.__iniciarRadio(g, {}); } catch(e){ return {error:'no arranca: '+String(e && e.message || e)}; }
    // Vigía: cada 15 s mide el ÚLTIMO buffer que la radio ha renderizado.
    window.__vigia = setInterval(()=>{
      try{
        const buf = (typeof window.__radioUltimoBuffer==='function') ? window.__radioUltimoBuffer() : null;
        const est = window.__radioEstadoDebug || {};
        if(!buf || typeof buf.getChannelData!=='function') return;
        const d = buf.getChannelData(0); const sr = buf.sampleRate||48000;
        let pico=0, suma=0, cerca=0;
        const coef = Math.exp(-2*Math.PI*150/sr); let lp=0, sumaGrave=0;
        // submuestreo x4: suficiente para pico/RMS y 4 veces más barato
        for(let n=0;n<d.length;n+=1){
          const v=d[n], a=v<0?-v:v;
          if(a>pico) pico=a;
          suma += v*v;
          if(a>=0.98) cerca++;
          lp = v*(1-coef) + lp*coef; sumaGrave += lp*lp;
        }
        const rms=Math.sqrt(suma/d.length), rmsG=Math.sqrt(sumaGrave/d.length);
        window.__muestras.push({
          t: Math.round(performance.now()/1000),
          chunks: Number(est.chunksRenderizados)||0,
          cortes: Number(est.cortes)||0,
          mudos: Number(est.mudosDescartados)||0,
          susp: Number(est.suspensiones)||0,
          genero: String(window.state?.autoComposerGenre||'?'),
          picoDb: 20*Math.log10(Math.max(1e-9,pico)),
          rmsDb: 20*Math.log10(Math.max(1e-9,rms)),
          cercaPct: 100*cerca/d.length,
          gravePct: 100*(rmsG*rmsG)/Math.max(1e-12,rms*rms),
          drive: Number(window.MASTER_DRIVE_SCALE),
          loud: Number(window.MASTER_LOUDNESS_DRIVE),
          voces: Number(window.__vocesActivas)||-1,
          fase: String(window.state?.autoComposerMacroPhase||'?'),
          energia: +(Number(window.state?.autoComposerEnergy ?? -1)).toFixed(2),
          intens: +(Number(window.state?.autoComposerIntensity ?? window.state?.autoComposerSongRecipe?.intensity ?? -1)).toFixed(2),
          barsCambio: Number(window.__radioEstadoDebug?.barsDesdeCambio)||0,
          receta: String(window.state?.autoComposerSongRecipe?.name||'?'),
          volBass: +(Number(window.state?.channels?.bass?.volume ?? -1)).toFixed(2),
          volKick: +(Number(window.state?.channels?.kick?.volume ?? -1)).toFixed(2),
          volLead: +(Number(window.state?.channels?.lead?.volume ?? -1)).toFixed(2),
          instBass: String(window.state?.channels?.bass?.instrument || '-'),
          preMusic: +((window.musicBusPreGainNode?.gain?.value ?? -1)).toFixed(3),
          preDrums: +((window.drumsBusPreGainNode?.gain?.value ?? -1)).toFixed(3),
          satTrim: +(Number(window.state?.autoDjSaturationTrim ?? 1)).toFixed(3),
          cancion: Number(window.state?.autoComposerSongCounter)||0,
          canalesVivos: (()=>{ const c=window.state?.channels||{}; return Object.keys(c).filter(k=>(Number(c[k]?.volume)||0)>0.01).length; })(),
          sumaVol: (()=>{ const c=window.state?.channels||{}; return +Object.keys(c).reduce((s,k)=>s+(Number(c[k]?.volume)||0),0).toFixed(1); })(),
          nodos: (window.AudioNodeRegistry && typeof window.AudioNodeRegistry.getStats==='function')
            ? Number(window.AudioNodeRegistry.getStats().total)||0 : -1,
          timers: (window.TimerRegistry && typeof window.TimerRegistry.getStats==='function')
            ? Number(window.TimerRegistry.getStats().total)||0 : -1,
          topCat: (window.AudioNodeRegistry && typeof window.AudioNodeRegistry.getStats==='function')
            ? (Object.entries(window.AudioNodeRegistry.getStats().byCategory||{}).sort((a,b)=>b[1]-a[1])[0]||['-',0]).join(':') : '-',
        });
      }catch(_e){}
    }, 15000);
    return {ok:true};
  }, GEN);
  if(arranque.error){ console.log('ERROR:', arranque.error); await b.close(); srv.close(); return; }
  console.log(`radio arrancada en ${GEN}; midiendo ${MIN} minutos...`);
  await new Promise(r=>setTimeout(r, MIN*60*1000));
  const m = await p.evaluate(()=>{ clearInterval(window.__vigia); try{ window.__pararRadio && window.__pararRadio(); }catch(_e){} return window.__muestras||[]; });
  console.log(`\n=== ${GEN} · MODO RADIO REAL durante ${MIN} min · ${m.length} muestras ===`);
  for(const f of m) console.log('  J '+JSON.stringify({t:f.t,rms:+f.rmsDb.toFixed(1),cancion:f.cancion,fase:f.fase,energia:f.energia,intens:f.intens,barsCambio:f.barsCambio,receta:f.receta}));
  console.log(`   t(s)  género        chunk  pico dB   RMS dB   ≥0.98%  grave%   canción  fase`);
  for(const f of m){
    console.log(`  ${String(f.t).padStart(5)}  ${String(f.genero).padEnd(12)}  ${String(f.chunks).padStart(5)}  ${f.picoDb.toFixed(2).padStart(7)}  ${f.rmsDb.toFixed(2).padStart(7)}  ${f.cercaPct.toFixed(3).padStart(7)}  ${f.gravePct.toFixed(1).padStart(5)}  ${String(f.cancion).padStart(7)}  ${String(f.fase)}`);
  }
  // AGRUPADO POR CANCIÓN: la deriva de +3,5 dB de la sesión contamina cualquier media
  // global (las fases tempranas salen bajas y las tardías altas por el mero paso del
  // tiempo, no por dramaturgia). Dentro de UNA canción esa deriva es despreciable.
  const porCancion={};
  for(const f of m){ (porCancion[f.cancion]=porCancion[f.cancion]||[]).push(f); }
  console.log('\n  CONTRASTE DENTRO DE CADA CANCIÓN (sin el sesgo de la deriva):');
  for(const [c,fs] of Object.entries(porCancion)){
    if(fs.length<3) continue;
    const dbs=fs.map(x=>x.rmsDb);
    const min=Math.min(...dbs), max=Math.max(...dbs);
    const fMin=fs.find(x=>x.rmsDb===min)?.fase, fMax=fs.find(x=>x.rmsDb===max)?.fase;
    console.log(`     canción ${c}: rango ${(max-min).toFixed(1)} dB  ·  más floja=${fMin} (${min.toFixed(1)})  más llena=${fMax} (${max.toFixed(1)})`);
  }
  console.log('\n  RMS MEDIO POR CANCIÓN, solo fases de cuerpo (groove/build/peak) — la vara justa:');
  const porCancionCuerpo={};
  for(const f of m){ if(!/^(groove|build|peak)$/.test(f.fase)) continue; (porCancionCuerpo[f.cancion]=porCancionCuerpo[f.cancion]||[]).push(f.rmsDb); }
  for(const [c,v] of Object.entries(porCancionCuerpo)) console.log(`     canción ${c}: ${(v.reduce((s,x)=>s+x,0)/v.length).toFixed(1)} dB (${v.length} muestras)`);
  const porFase={};
  for(const f of m){ (porFase[f.fase]=porFase[f.fase]||[]).push(f.rmsDb); }
  console.log('\n  CONTRASTE ENTRE FASES (lo que hace que se cuente una historia):');
  const filas=Object.entries(porFase).map(([fase,v])=>[fase, v.reduce((s,x)=>s+x,0)/v.length, v.length]).sort((a,b)=>a[1]-b[1]);
  for(const [fase,media,n] of filas) console.log(`     ${String(fase).padEnd(10)} RMS medio ${media.toFixed(2).padStart(7)} dB  (${n} muestras)`);
  if(filas.length>1) console.log(`     → rango entre la fase más floja y la más llena: ${(filas[filas.length-1][1]-filas[0][1]).toFixed(1)} dB`);
  await b.close(); srv.close();
})();
