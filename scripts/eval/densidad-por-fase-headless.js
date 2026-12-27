#!/usr/bin/env node
// Notas/compás y velocity media por pista × fase de destino (clips escritos). Uso: node ... <genero> <seg>
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),puppeteer=require('puppeteer-core');
const repo=path.resolve(__dirname,'..','..');const GENERO=process.argv[2]||'classical';const DUR=Number(process.argv[3]||150);
const MIME={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.flac':'audio/flac','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let rel=decodeURIComponent(q.url.split('?')[0]);if(rel==='/')rel='/index.html';const f=path.join(repo,rel);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
srv.listen(0,'127.0.0.1',async()=>{const port=srv.address().port;const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',protocolTimeout:0,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required','--mute-audio', '--use-fake-device-for-media-stream']});
const p=await b.newPage();await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle2',timeout:45000});await new Promise(r=>setTimeout(r,3500));
const res=await p.evaluate(async({g,dur})=>{const w=ms=>new Promise(r=>setTimeout(r,ms));const s=window.state;
window.setAutoComposerGenre(g,{apply:true});s.autoComposerGenreManualLock=true;s.autoComposerLockedGenre=g;s.autoComposerIntensity=0.55;
try{await window.audioCtx.resume()}catch(e){}window.setAutoComposerEnabled(true);
let t=0;while(t<25000&&!(s.playing&&window.audioCtx.state==='running')){try{await window.audioCtx.resume()}catch(e){}await w(500);t+=500;}
// muestrear cada 4 s la fase OÍDA y, por pista, las notas del clip activo en el compás actual
const acc={};const STEPS=window.STEPS||16;
for(let k=0;k<dur/4;k++){await w(4000);const fase=String(s.autoComposerMacroPhase||'?');const step=s.playbackStepCounter|0;const bar=Math.floor(step/STEPS);
 const AS=window.arrangementState||{};for(const clip of (AS.clips||[])){if(!(bar>=clip.startBar&&bar<clip.startBar+(clip.durationBars||1))||!clip.midiClipId)continue;const tr={id:clip.trackId};const mc=window.midiClips?.[clip.midiClipId];if(!mc)continue;
  const rel=bar-clip.startBar;const notas=(mc.notes||[]).filter(n=>Math.floor(n.startStep/STEPS)===rel);const k2=tr.id+'|'+fase;acc[k2]=acc[k2]||{m:0,n:0,v:0,d:0};acc[k2].m++;acc[k2].n+=notas.length;acc[k2].v+=notas.reduce((a,n)=>a+(n.velocity||0),0);acc[k2].d+=notas.reduce((a,n)=>a+(n.durationSteps||0),0);}}
const out={};for(const [k,a] of Object.entries(acc)){out[k]={muestras:a.m,notasPorCompas:+(a.n/a.m).toFixed(1),velMedia:a.n?Math.round(a.v/a.n):0,durMedia:a.n?+(a.d/a.n).toFixed(1):0}}return out;},{g:GENERO,dur:DUR});
const pistas={};for(const [k,v] of Object.entries(res)){const [t,f]=k.split('|');(pistas[t]=pistas[t]||{})[f]=v}
for(const [t,fs2] of Object.entries(pistas).sort()){console.log('■',t);for(const f of ['intro','groove','build','peak','break','final','outro']){if(fs2[f])console.log(`   ${f.padEnd(7)} n/compás ${String(fs2[f].notasPorCompas).padStart(5)} · vel ${String(fs2[f].velMedia).padStart(3)} · dur ${fs2[f].durMedia} (${fs2[f].muestras} muestras)`)}}
await b.close();srv.close();});
