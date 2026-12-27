# Fase 3 — Music Transformer (symbolic)

Pipeline para entrenar un Transformer decoder-only sobre MIDI tokenizado y desplegarlo in-browser.

## Por qué

Los n-gram de Fase 1+2 capturan transiciones locales (bi/trigramas, ~2-3 tokens de contexto). Un Transformer captura:
- **Contexto largo**: 512 tokens (8-16 bars) de memoria
- **Motif recurrence**: frases que vuelven transformadas
- **Dynamic tension**: build-ups y resolutions aprendidos de datos reales
- **Style imitation**: aprende el "feel" del corpus de entrenamiento

Trade-off: más coste (GPU, €€€) y menos control directo que los n-gram.

---

## Setup

```bash
cd scripts/transformer
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Verificar que el pipeline compila y aprende algo:

```bash
python verify_pipeline.py
```

Output esperado: `✓ PASS — el pipeline aprende (loss baja > 0.1)` en ~30-60s CPU.

---

## Pipeline completo

### 1 · Tokenizar MIDI

```bash
# Una canción
python tokenize_midi.py --input song.mid --output tokens.npy

# Un corpus entero (recorre .mid recursivamente)
python tokenize_midi.py --input /path/to/lakh_midi_subset --output lakh_tokens.npy --vocab_out vocab.json
```

Vocabulario: ~200 tokens.
- Tokens especiales: `[PAD]`, `[BOS]`, `[EOS]`, `BAR`
- Position: `POS_0..POS_15` (16avos por bar)
- Pitch: `PITCH_36..PITCH_95` (C2 a B6)
- Duration: `DUR_1..DUR_16`
- Velocity: `VEL_0..VEL_7`

Cada nota = 4 tokens (POS + PITCH + VEL + DUR).

### 2 · Entrenar

```bash
python train.py \
  --data lakh_tokens.npy \
  --out ckpt \
  --steps 50000 \
  --batch_size 32 \
  --block_size 512 \
  --n_layer 6 --n_head 8 --n_embd 384 \
  --lr 3e-4 \
  --eval_every 500 \
  --save_every 2000
```

Configs sugeridas:

| Preset | Params | Coste aprox. | Calidad |
|--------|-------:|-------------:|---------|
| tiny   | 0.1M   | CPU minutos  | pipeline check |
| small  | 12M    | 1× A100 × 1 día   | demo funcional |
| medium | 25M    | 1× A100 × 3-5 días | producción inicial |
| large  | 75M    | 2× A100 × 1 semana | Stanford AMT scale |

### 3 · Generar MIDI

```bash
python generate.py \
  --ckpt ckpt/model_final.pt \
  --num 512 \
  --temperature 0.9 \
  --top_k 40 \
  --output out.mid
```

### 4 · Exportar a ONNX para browser

```bash
python export_onnx.py \
  --ckpt ckpt/model_final.pt \
  --output musicgpt.onnx \
  --quantize
```

Genera `musicgpt.onnx` (fp32) + `musicgpt.int8.onnx` (cuantizado, 4× más pequeño).

### 5 · Desplegar en la app

1. Mover `musicgpt.int8.onnx` → `../../assets/models/musicgpt.onnx`
2. Mover `vocab.json` → `../../assets/models/musicgpt-vocab.json`
3. Añadir en `index.html`:
   ```html
   <script src="https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/ort.min.js"></script>
   <script>window.USE_TRANSFORMER_SAMPLER = true;</script>
   <script src="src/config/transformer-sampler.js"></script>
   ```
4. El sampler ya esta wired en `sync-melodic-clips.js` via la API `generateRhythmicPhrase`. Con el flag activo, la melodía aprendida por el transformer reemplaza al n-gram.

---

## Datasets de entrenamiento

### Lakh MIDI Dataset (LMD)
- 176,581 archivos MIDI multitrack
- Descarga: <https://colinraffel.com/projects/lmd/>
- Licencia: académica/research. Revisar ToS para uso comercial.
- Filtering útil: LMD-matched (45k files con metadata de Million Song Dataset).

### MAESTRO (classical piano)
- 200+ horas de piano profesional
- Licencia: CC-BY-NC-SA
- URL: <https://magenta.tensorflow.org/datasets/maestro>

### Corpus custom
El pipeline acepta cualquier directorio de `.mid` o `.midi`:
```bash
python tokenize_midi.py --input /any/midi/dir --output mine.npy
```

---

## Coste de entrenamiento (estimaciones 2025)

Alquiler GPU en **Vast.ai** / **RunPod** / **Lambda**:

| GPU | €/hora | Días training (small) | Coste small | Días training (medium) | Coste medium |
|-----|-------:|----------------------:|------------:|-----------------------:|-------------:|
| RTX 4090 | 0.30 | 3-5 | ~40€ | 10-14 | ~100€ |
| A100 40GB | 0.70 | 1-2 | ~35€ | 3-5 | ~80€ |
| H100 | 2.50 | 0.5-1 | ~40€ | 1-2 | ~80€ |

Recomendación: **1× A100 40GB en Vast.ai** → sweet spot precio/velocidad.

Presupuesta 2-3 intentos (algunos fallan por hiperparámetros/overfitting). Budget realista: **150-300€ para un modelo medium usable**.

---

## Plan de ejecución sugerido (6-8 semanas)

### Semana 1 — Corpus prep (local, 0€)
- [ ] Descargar Lakh MIDI subset (LMD-matched, ~500 MB)
- [ ] Filtrar por género con Million Song Dataset metadata
- [ ] Tokenizar con `tokenize_midi.py`
- [ ] Verificar distribución de tokens, tamaño del .npy resultante
- [ ] `verify_pipeline.py` corre OK

### Semana 2 — Baseline tiny (CPU/GPU local, 0€)
- [ ] Entrenar preset `tiny` en 1k tokens para ver curva de loss
- [ ] Ajustar block_size, batch_size, lr según memoria disponible
- [ ] Generar primeros samples MIDI (serán ruido pero coherentes en vocab)

### Semana 3 — Alquiler GPU + training small (~50€)
- [ ] Subir tokens + code a Vast.ai A100
- [ ] Entrenar preset `small` (12M params, 50k steps)
- [ ] Monitorear val_loss — target < 3.5 nats/token
- [ ] Descargar checkpoint final

### Semana 4 — Iteración y eval (~50€)
- [ ] Generar 20 samples MIDI, escuchar, anotar
- [ ] Si calidad pobre: ajustar (más data, más steps, diferente arquitectura)
- [ ] Si calidad ok: preparar export ONNX

### Semana 5 — Export + in-browser (local, 0€)
- [ ] Exportar ONNX + quantize INT8
- [ ] Medir tamaño y latencia de inferencia en Chrome/Edge
- [ ] Target: <200ms por bar generado en WebGPU, <500ms en WASM

### Semana 6 — Integration + A/B (local)
- [ ] Activar `window.USE_TRANSFORMER_SAMPLER = true`
- [ ] Comparar lado a lado con n-gram en la app
- [ ] Decidir: transformer default, n-gram fallback, o mezcla probabilística

---

## Puntos de parada honestos

Antes de gastar €€€:

1. **¿`verify_pipeline.py` pasa?** Si no, el pipeline tiene un bug que hay que arreglar antes de GPU.
2. **¿El corpus tiene al menos 1M tokens?** Por debajo, no vale la pena Transformer — quedate con n-gram.
3. **¿Has definido métrica de éxito?** "Suena mejor" es subjetivo. Mide: val_loss < X, % notas en escala, distribución de intervalos similar a los datos.

Si después de Semana 3 el val_loss no baja de 4.0 o los samples suenan ruidosos, **no lances más GPU**. Vuelve a Fase 2, amplía el corpus n-gram o usa un modelo pre-entrenado como punto de partida (fine-tuning en vez de from-scratch).

## Modelos pre-entrenados alternativos

Si quieres saltar el entrenamiento from-scratch:

- **Anticipatory Music Transformer** (Stanford, Apache-2.0, ~75M params): <https://huggingface.co/stanford-crfm/music-small-800k>
- **MMM** (Multi-track Music Machine, ISMIR 2020): <https://github.com/AI-Guru/MMM-JSB>
- **Magenta Music Transformer** (Google, Apache-2.0): <https://github.com/magenta/magenta/tree/main/magenta/models/music_vae>

Fine-tuning uno de estos sobre tu corpus custom = resultados en días, no semanas, y ~20€ de GPU.

---

## Estructura de archivos

```
scripts/transformer/
├── README.md                 ← esto
├── requirements.txt
├── tokenize_midi.py          ← MIDI → tokens
├── dataset.py                ← PyTorch Dataset
├── model.py                  ← MusicGPT (nanoGPT-like)
├── train.py                  ← training loop
├── generate.py               ← inferencia + tokens → MIDI
├── export_onnx.py            ← PyTorch → ONNX + INT8
└── verify_pipeline.py        ← smoke test sin datos reales

src/config/transformer-sampler.js   ← stub JS, carga ONNX in-browser
assets/models/musicgpt.onnx         ← (vacío hasta que entrenes)
assets/models/musicgpt-vocab.json   ← (vacío hasta que entrenes)
```
