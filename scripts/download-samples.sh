#!/bin/bash
# ============================================================================
# Script para descargar samples reales gratuitos (dominio público / CC0)
# Fuentes: Freepats, University of Iowa, Philharmonia Orchestra
# ============================================================================

set -e

SAMPLES_DIR="$(dirname "$0")/../assets/multisamples/ready-lite"
PACKS_DIR="$(dirname "$0")/../assets/multisamples/packs"
MANIFEST_DIR="$(dirname "$0")/../assets/multisamples"

mkdir -p "$SAMPLES_DIR"
mkdir -p "$PACKS_DIR"

echo "============================================"
echo "  Descargador de Samples Gratuitos"
echo "============================================"

# Función para crear manifest JSON
create_manifest() {
    local instrument=$1
    local dir="$SAMPLES_DIR/$instrument"
    local manifest="$MANIFEST_DIR/${instrument}-manifest.json"

    if [ -d "$dir" ]; then
        echo "Creando manifest para $instrument..."
        echo '{' > "$manifest"
        echo '  "files": [' >> "$manifest"

        local first=true
        for f in "$dir"/*.wav "$dir"/*.WAV 2>/dev/null; do
            if [ -f "$f" ]; then
                local relative="assets/multisamples/ready-lite/$instrument/$(basename "$f")"
                if [ "$first" = true ]; then
                    echo "    \"$relative\"" >> "$manifest"
                    first=false
                else
                    echo "    ,\"$relative\"" >> "$manifest"
                fi
            fi
        done

        echo '  ]' >> "$manifest"
        echo '}' >> "$manifest"
        echo "  -> $manifest creado"
    fi
}

# ============================================================================
# RHODES / ELECTRIC PIANO
# Fuente: Freepats (dominio público)
# ============================================================================
download_rhodes() {
    echo ""
    echo "[1/6] Descargando Rhodes Electric Piano..."
    local dir="$SAMPLES_DIR/rhodes"
    mkdir -p "$dir"

    # Freepats Rhodes samples
    local base_url="https://freepats.zenvoid.org/ElectricPiano/RhodesEP"

    for note in C2 E2 G#2 C3 E3 G#3 C4 E4 G#4 C5 E5 G#5 C6; do
        local file="RhodesEP-${note}.wav"
        if [ ! -f "$dir/$file" ]; then
            echo "  Descargando $file..."
            curl -sL "${base_url}/${file}" -o "$dir/$file" 2>/dev/null || echo "  (no disponible: $file)"
        fi
    done

    create_manifest "rhodes"
}

# ============================================================================
# UPRIGHT BASS / CONTRABAJO
# Fuente: Freepats (dominio público)
# ============================================================================
download_upright_bass() {
    echo ""
    echo "[2/6] Descargando Contrabajo Acústico..."
    local dir="$SAMPLES_DIR/upright-bass"
    mkdir -p "$dir"

    local base_url="https://freepats.zenvoid.org/Bass/AcousticBass"

    for note in E1 A1 D2 G2 C3 E3 A3; do
        local file="AcousticBass-${note}.wav"
        if [ ! -f "$dir/$file" ]; then
            echo "  Descargando $file..."
            curl -sL "${base_url}/${file}" -o "$dir/$file" 2>/dev/null || echo "  (no disponible: $file)"
        fi
    done

    create_manifest "upright-bass"
}

# ============================================================================
# FLAUTA
# Fuente: Philharmonia Orchestra (Creative Commons)
# ============================================================================
download_flute() {
    echo ""
    echo "[3/6] Descargando Flauta..."
    local dir="$SAMPLES_DIR/flute"
    mkdir -p "$dir"

    # Philharmonia tiene samples pero requieren scraping
    # Alternativa: usar Freepats
    local base_url="https://freepats.zenvoid.org/Woodwinds/Flute"

    for note in C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5 B5 C6; do
        local file="Flute-${note}.wav"
        if [ ! -f "$dir/$file" ]; then
            echo "  Descargando $file..."
            curl -sL "${base_url}/${file}" -o "$dir/$file" 2>/dev/null || echo "  (no disponible: $file)"
        fi
    done

    create_manifest "flute"
}

# ============================================================================
# PERCUSION LATINA (Conga, Bongo)
# Fuente: Freepats / 99Sounds (CC0)
# ============================================================================
download_latin_percussion() {
    echo ""
    echo "[4/6] Descargando Percusión Latina..."

    # Congas
    local dir="$SAMPLES_DIR/conga"
    mkdir -p "$dir"

    echo "  Descargando congas..."
    # Samples de 99sounds / Freepats
    local conga_url="https://freepats.zenvoid.org/Percussion/Congas"
    for type in low mid high slap; do
        local file="Conga-${type}.wav"
        curl -sL "${conga_url}/${file}" -o "$dir/$file" 2>/dev/null || true
    done
    create_manifest "conga"

    # Bongos
    dir="$SAMPLES_DIR/bongo"
    mkdir -p "$dir"

    echo "  Descargando bongos..."
    local bongo_url="https://freepats.zenvoid.org/Percussion/Bongos"
    for type in high low rim slap; do
        local file="Bongo-${type}.wav"
        curl -sL "${bongo_url}/${file}" -o "$dir/$file" 2>/dev/null || true
    done
    create_manifest "bongo"
}

# ============================================================================
# DJEMBE
# Fuente: Freepats (dominio público)
# ============================================================================
download_djembe() {
    echo ""
    echo "[5/6] Descargando Djembe..."
    local dir="$SAMPLES_DIR/djembe"
    mkdir -p "$dir"

    local base_url="https://freepats.zenvoid.org/Percussion/Djembe"

    for type in bass tone slap muted; do
        local file="Djembe-${type}.wav"
        if [ ! -f "$dir/$file" ]; then
            echo "  Descargando $file..."
            curl -sL "${base_url}/${file}" -o "$dir/$file" 2>/dev/null || echo "  (no disponible: $file)"
        fi
    done

    create_manifest "djembe"
}

# ============================================================================
# TIMPANI
# Fuente: Freepats / Philharmonia (CC)
# ============================================================================
download_timpani() {
    echo ""
    echo "[6/6] Descargando Timpani..."
    local dir="$SAMPLES_DIR/timpani"
    mkdir -p "$dir"

    local base_url="https://freepats.zenvoid.org/Percussion/Timpani"

    for note in C2 D2 E2 F2 G2 A2 B2 C3 D3; do
        local file="Timpani-${note}.wav"
        if [ ! -f "$dir/$file" ]; then
            echo "  Descargando $file..."
            curl -sL "${base_url}/${file}" -o "$dir/$file" 2>/dev/null || echo "  (no disponible: $file)"
        fi
    done

    create_manifest "timpani"
}

# ============================================================================
# DESCARGA ALTERNATIVA: Paquetes SFZ completos
# ============================================================================
download_sfz_packs() {
    echo ""
    echo "============================================"
    echo "  Descargando paquetes SFZ (opcional)"
    echo "============================================"

    # Salamander Grand Piano (muy popular, CC)
    echo ""
    echo "Salamander Grand Piano (492MB) - ¿Descargar? [s/N]"
    read -r response
    if [[ "$response" =~ ^[Ss]$ ]]; then
        echo "Descargando Salamander Grand Piano..."
        curl -L "https://freepats.zenvoid.org/Piano/SalamanderGrandPiano/SalamanderGrandPianoV3+20161209_48khz24bit.tar.xz" \
            -o "$PACKS_DIR/salamander-piano.tar.xz"
        echo "  Extrayendo..."
        tar -xf "$PACKS_DIR/salamander-piano.tar.xz" -C "$PACKS_DIR/"
        echo "  -> Salamander Piano instalado"
    fi

    # Drum Kit
    echo ""
    echo "Salamander Drum Kit (369MB) - ¿Descargar? [s/N]"
    read -r response
    if [[ "$response" =~ ^[Ss]$ ]]; then
        echo "Descargando Salamander Drum Kit..."
        curl -L "https://freepats.zenvoid.org/Drums/salamander-drumkit.tar.xz" \
            -o "$PACKS_DIR/salamander-drums.tar.xz"
        tar -xf "$PACKS_DIR/salamander-drums.tar.xz" -C "$PACKS_DIR/"
        echo "  -> Salamander Drums instalado"
    fi
}

# ============================================================================
# MENÚ PRINCIPAL
# ============================================================================
echo ""
echo "¿Qué deseas descargar?"
echo "  1) Solo instrumentos esenciales (Rhodes, Flute, Percussion)"
echo "  2) Todos los instrumentos nuevos"
echo "  3) Paquetes SFZ completos (piano, drums - grandes)"
echo "  4) Todo"
echo ""
read -p "Opción [1-4]: " option

case $option in
    1)
        download_rhodes
        download_flute
        download_latin_percussion
        ;;
    2)
        download_rhodes
        download_upright_bass
        download_flute
        download_latin_percussion
        download_djembe
        download_timpani
        ;;
    3)
        download_sfz_packs
        ;;
    4)
        download_rhodes
        download_upright_bass
        download_flute
        download_latin_percussion
        download_djembe
        download_timpani
        download_sfz_packs
        ;;
    *)
        echo "Opción no válida"
        exit 1
        ;;
esac

echo ""
echo "============================================"
echo "  ¡Descarga completada!"
echo "============================================"
echo ""
echo "Los samples están en: $SAMPLES_DIR"
echo "Los manifests en: $MANIFEST_DIR"
echo ""
echo "Recarga la página para usar los nuevos instrumentos."
