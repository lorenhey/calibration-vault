# calibration-vault

[Español](#español) · [English](#english)

---

## Español

Herramienta de línea de comandos y librería en Python para catalogar frames de calibración astronómica (darks, flats, bias) a partir de sus headers FITS, construir masters y verificar compatibilidad con sesiones de lights.

### Alcance

- Indexación de archivos FITS en SQLite (`vault.db`) sin mover los archivos originales.
- Deduplicación por hash SHA-256.
- Normalización de metadata FITS: cámara, ganancia, offset, binning, exposición, temperatura real y setpoint, filtro y configuración óptica.
- Construcción de masters (combinación por mediana) y registro de procedencia.
- Evaluación de compatibilidad según política configurable (cámara, ganancia, offset, binning, exposición y tolerancia térmica).
- Análisis de cobertura y exportación de manifiestos en YAML (`calibration.lock`).
- Interfaz web estática offline (`index.html`) para evaluar cobertura, políticas de compatibilidad, modelo térmico/óptico y generación de lockfiles, junto con una interfaz local en Streamlit (`src/calibration_vault/gui/app.py`).

### Instalación

Requiere Python `>= 3.10`.

```bash
git clone https://github.com/lorenhey/calibration-vault.git
cd calibration-vault
pip install -e .
```

Instala los ejecutables `calibration-vault` y `calvault`.

### Uso

```bash
# Inicializar un vault
calibration-vault init ./mi-vault

# Indexar archivos o carpetas FITS
calibration-vault ingest ./darks --vault-dir ./mi-vault

# Generar un master a partir de los raws indexados
calibration-vault build-master --frame-type dark --vault-dir ./mi-vault

# Buscar masters compatibles para un light
calibration-vault match ./M31_001.fit --vault-dir ./mi-vault

# Crear un vault de prueba con darks sintéticos
calibration-vault demo ./demo_vault
```

### Pruebas

```bash
PYTHONPATH=src pytest -v tests/
node tests/test_calvault_engine.js
```

### Licencia

Dominio público bajo [CC0 1.0 Universal](LICENSE). Las dependencias declaradas en `pyproject.toml` conservan sus licencias originales.

---

## English

Python CLI and library to catalog astronomical calibration FITS frames (darks, flats, bias) from their headers, build masters, and check compatibility with light-frame sessions.

### Scope

- FITS file indexing in SQLite (`vault.db`) without moving original files.
- Deduplication via SHA-256 hash.
- FITS metadata normalization: camera, gain, offset, binning, exposure, actual and setpoint temperature, filter, and optical configuration.
- Master frame construction (median combination) with provenance tracking.
- Compatibility evaluation under a configurable policy (camera, gain, offset, binning, exposure, and thermal tolerance).
- Coverage analysis and YAML lockfile manifest export (`calibration.lock`).
- Offline static web interface (`index.html`) for exploring coverage, matching policies, thermal/optical mismatch modeling, and lockfile generation, alongside a local Streamlit UI (`src/calibration_vault/gui/app.py`).

### Installation

Requires Python `>= 3.10`.

```bash
git clone https://github.com/lorenhey/calibration-vault.git
cd calibration-vault
pip install -e .
```

Installs the `calibration-vault` and `calvault` executables.

### Usage

```bash
# Initialize a vault
calibration-vault init ./my-vault

# Ingest FITS files or directories
calibration-vault ingest ./darks --vault-dir ./my-vault

# Build a master from indexed raw frames
calibration-vault build-master --frame-type dark --vault-dir ./my-vault

# Find compatible masters for a light frame
calibration-vault match ./M31_001.fit --vault-dir ./my-vault

# Create a demo vault with synthetic darks
calibration-vault demo ./demo_vault
```

### Tests

```bash
PYTHONPATH=src pytest -v tests/
node tests/test_calvault_engine.js
```

### License

Public domain under [CC0 1.0 Universal](LICENSE). Third-party dependencies declared in `pyproject.toml` retain their original licenses.
