# calibration-vault

Interfaz web estática (motor JS offline): [https://lorenhey.github.io/calibration-vault/](https://lorenhey.github.io/calibration-vault/)

`calibration-vault` mantiene bibliotecas de darks, flats, bias y otros frames de calibración astronómica con suficiente metadata y trazabilidad para determinar exactamente cuándo pueden reutilizarse y cuándo deben volver a adquirirse.

Este sistema no es un organizador de carpetas ni un renombrador masivo. Es una bóveda reproducible de calibraciones astronómicas que evalúa cámara, ganancia, offset, binning, exposición, temperatura real, filtro y época óptica de forma determinista.

## Interfaz web

La página publicada en GitHub Pages (`index.html`, `css/style.css`, `js/calvault-engine.js`, `js/app.js`) ejecuta el motor determinista localmente en el navegador sin dependencias externas ni telemetría:

- **Coverage & Plan**: desglose por grupo de lights (objetivo, filtro, exposición, temperatura y época óptica) y plan priorizado de calibraciones faltantes.
- **Match Explanations (Why / Why Not)**: evaluación explícita de cada master del vault frente a cada grupo de lights, mostrando motivos de compatibilidad o rechazo y advertencias.
- **Vault Masters**: inventario de masters sin inventar metadata ausente.
- **Matching Policy**: reglas configurables (cámara, gain, offset, binning, exposición exacta para darks, época óptica y tolerancias de ΔT y ángulo de rotador) con recálculo inmediato.
- **Thermal & Flat Model**: cálculo cuantitativo de residuales de corriente oscura y desajuste óptico bajo parámetros de referencia.
- **Calibration Lockfile**: generación y exportación de `calibration.lock.yaml`.
- Selector de tema **System / Dark / Light** (por defecto `System`, con paletas clásicas blanco y negro).

## Ejemplo de uso (CLI)

```bash
calibration-vault match M31-session/
```

Resultado esperado en el flujo de cobertura:

```text
184 lights

173 fully covered
11 missing calibration

Missing:
300 s dark / -10 °C / gain 100
affects 11 frames
```

## Características

- Ingestión estructurada de metadata FITS y deduplicación por SHA-256 sin mover archivos originales.
- Creación de masters con trazabilidad (lineage) y versionado.
- Motor de compatibilidad determinista: evalúa cámara, gain, offset, binning, exposición, temperatura real, filtro y tren óptico.
- Épocas de configuración óptica (invalida flats previos a cambios de tren óptico o rotador).
- Lockfiles YAML para reproducibilidad histórica.

## Instalación (paquete Python y CLI)

Requisitos: Python `>= 3.10`.

```bash
git clone https://github.com/lorenhey/calibration-vault.git
cd calibration-vault
pip install -e .
```

Comandos disponibles (`calibration-vault` o alias `calvault`): `init`, `ingest`, `build-master`, `match` y `demo`.

## Pruebas

```bash
PYTHONPATH=src pytest -v tests/
node tests/test_calvault_engine.js
```

## Licencia / Dominio público

**Public Domain — CC0 1.0 Universal** ([CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) · [LICENSE](LICENSE)).

Todo el contenido original de este repositorio (código fuente Python y JavaScript, pruebas, documentación e interfaz web estática) está dedicado al dominio público bajo **CC0 1.0 Universal**.

Las dependencias externas declaradas en `pyproject.toml` (Astropy, NumPy, SciPy, Pydantic, SQLAlchemy, Alembic, Typer, Rich, Streamlit, Pandas, PyYAML, PyArrow y herramientas de desarrollo) y las GitHub Actions usadas en CI/CD no forman parte de esta dedicación y conservan sus respectivas licencias originales.
