#!/usr/bin/env node
/**
 * PARONES DE AUDIO — "de pronto corta todo", melodía Y percusión.
 *
 *   npm run eval:parones -- pop 220
 *   node scripts/eval/parones-audio.js techno 240
 *
 * Mide el RMS del máster cada 200 ms (analyser colgado de masterOutputGain) junto al nº de
 * clips, el compás y la fase, y reporta las rachas por debajo de la mediana−18 dB.
 *
 * POR QUÉ HACE FALTA, y no vale contar notas: las sondas que cuentan notas de clips NO VEN
 * la percusión (va por patrones, no por clips MIDI) ni los silencios de la cadena de audio.
 * Un "corta todo" solo se ve midiendo lo que sale por el máster.
 *
 * DOS TRAMPAS, las dos pagadas:
 *  · MEDIR POCO NO VE NADA. El caso real (bug-parones-tras-el-wrap) aparece a partir de
 *    t≈190 s, cuando ocurre el wrap de ventana. Con 150 s: cero parones. Con 220 s: cuatro.
 *    Medir ≥220 s, y más de una pasada.
 *  · Leer el arreglo AL FINAL miente sobre los huecos: la poda ya borró lo que quedó atrás.
 *    Por eso esto muestrea EN VIVO y anota el compás en el instante de cada medida.
 */
// Rutas RELATIVAS al propio fichero (2026-08-17): estaban cableadas a
// la carpeta de un equipo concreto, así que en cualquier otro equipo o checkout
// reventaban con MODULE_NOT_FOUND antes de medir nada.
const http=require('http'); const fs=require('fs'); const path=require('path');
const puppeteer=require('puppeteer-core');
const ROOT=require('path').resolve(__dirname, '..', '..'); const GEN=process.argv[2]||'pop'; const SEG=Number(process.argv[3]||150);
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wav':'audio/wav','.mp3':'audio/mpeg','.flac':'audio/flac','.ogg':'audio/ogg','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
function server(){return new Promise(r=>{const s=http.createServer((rq,rs)=>{const rel=decodeURIComponent(rq.url.split('?')[0]).replace(/^\/+/,'')||'index.html';const abs=path.join(ROOT,rel);if(!abs.startsWith(ROOT)||!fs.existsSync(abs)||fs.statSync(abs).isDirectory()){rs.writeHead(404);rs.end();return;}rs.writeHead(200,{'Content-Type':MIME[path.extname(abs)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(abs).pipe(rs);});s.listen(0,'127.0.0.1',()=>r(s));});}
(async()=>{
  const srv=await server(); const port=srv.address().port;
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',protocolTimeout:0,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--mute-audio', '--use-fake-device-for-media-stream']});
  const p=await b.newPage();
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle2',timeout:60000});
  await new Promise(r=>setTimeout(r,3500));
  await p.evaluate((g)=>{
    document.getElementById('playBtn')?.click();
    window.setAutoComposerEnabled?.(true);
    if(g!=='ROTACION'){ window.setAutoComposerGenre(g,{apply:true});
      window.state.autoComposerGenreManualLock=true; window.state.autoComposerLockedGenre=window.state.autoComposerGenre; }
    const ctx=window.audioCtx; if(!ctx) return;
    const an=ctx.createAnalyser(); an.fftSize=2048;
    for(const n of ['masterOutputGain','masterUserVolGain','masterBus']){
      try{ if(window[n]&&window[n].connect){ window[n].connect(an); break; } }catch(_e){}
    }
    const buf=new Float32Array(an.fftSize);
    window.__nivel=[];
    setInterval(()=>{
      an.getFloatTimeDomainData(buf);
      let s=0; for(const v of buf) s+=v*v;
      const rms=Math.sqrt(s/buf.length);
      window.__nivel.push({ t:+(performance.now()/1000).toFixed(1),
        db: rms>0 ? +(20*Math.log10(rms)).toFixed(1) : -99,
        compas: Math.floor((Number(window.state.playbackStepCounter)||0)/16),
        fase: String(window.state.autoComposerMacroPhase||'?'),
        genero: String(window.state.autoComposerGenre||'?'),
        clips: (window.arrangementState.clips||[]).length,
        // los que van a sonar YA: cubren el compás actual o el siguiente
        inminentes: (()=>{ const c=Math.floor((Number(window.state.playbackStepCounter)||0)/16); let n=0;
          for(const cl of (window.arrangementState.clips||[])){ const i=Math.round(Number(cl.startBar)||0);
            const d=Math.max(1,Math.round(Number(cl.durationBars)||1));
            if(c>=i && c<i+d) n++; } return n; })(),
        largo: Number(window.arrangementState.length)||0 });
    }, 200);
  }, GEN);
  await new Promise(r=>setTimeout(r,SEG*1000));
  const r=await p.evaluate(()=>window.__nivel||[]);
  const dbs=r.map(x=>x.db).filter(x=>x>-99);
  if(!dbs.length){ console.log('sin datos'); }
  else{
    // Vaciados del arrangement: caídas bruscas del número de clips
    const clips=r.map(x=>x.clips);
    const maxClips=Math.max(...clips);
    const vaciados=[];
    for(let i=1;i<r.length;i++){
      const caida=r[i-1].clips-r[i].clips;
      if(caida >= Math.max(20, maxClips*0.35)) vaciados.push({t:r[i].t, de:r[i-1].clips, a:r[i].clips, compas:r[i].compas, db:r[i].db});
    }
    console.log(`  CLIPS: máx ${maxClips} · mín ${Math.min(...clips)} · vaciados bruscos: ${vaciados.length}`);
    for(const v of vaciados.slice(0,10)){
      console.log(`     t=${v.t}s  clips ${v.de} → ${v.a}  compás ${v.compas}  nivel ${v.db} dB`);
      const idx=r.findIndex(x=>x.t===v.t);
      const ventana=r.slice(Math.max(0,idx-10), idx+40);
      console.log('       nivel dB alrededor:  '+ventana.map(x=>x.db.toFixed(0)).join(' '));
      console.log('       clips alrededor:     '+ventana.map(x=>x.clips).join(' '));
      console.log('       compás alrededor:    '+ventana.map(x=>x.compas).join(' '));
      console.log('       clips QUE SUENAN:    '+ventana.map(x=>x.inminentes).join(' '));
    }
    const mediana=[...dbs].sort((a,b)=>a-b)[Math.floor(dbs.length/2)];
    const umbral=mediana-18;   // 18 dB por debajo de lo normal = agujero audible
    console.log(`\n=== ${GEN} · ${SEG}s ===  mediana ${mediana} dB · umbral de parón ${umbral.toFixed(1)} dB`);
    // rachas por debajo del umbral
    const rachas=[]; let ini=null;
    for(let i=0;i<r.length;i++){
      const bajo = r[i].db < umbral;
      if(bajo && ini===null) ini=i;
      if(!bajo && ini!==null){ rachas.push([ini,i-1]); ini=null; }
    }
    if(ini!==null) rachas.push([ini,r.length-1]);
    const largas=rachas.filter(([a,z])=>(z-a+1)*0.2>=0.6);
    console.log(`  parones ≥0,6 s: ${largas.length}`);
    for(const [a,z] of largas.slice(0,6)){
      const dur=((z-a+1)*0.2).toFixed(1);
      console.log(`     t=${r[a].t}s dur ${dur}s compás ${r[a].compas} fase ${r[a].fase} (min ${Math.min(...r.slice(a,z+1).map(x=>x.db)).toFixed(1)} dB)`);
      const v=r.slice(Math.max(0,a-6), z+7);
      console.log('        compás:        '+v.map(x=>x.compas).join(' '));
      console.log('        nivel dB:      '+v.map(x=>x.db.toFixed(0)).join(' '));
      console.log('        clips totales: '+v.map(x=>x.clips).join(' '));
      console.log('        CLIPS QUE CUBREN ESE COMPÁS: '+v.map(x=>x.inminentes).join(' '));
    }
  }
  await b.close(); srv.close();
})();
