# calibration-vault

🌐 **Live Interactive Workbench v2.0.0**: [https://lorenhey.github.io/calibration-vault/](https://lorenhey.github.io/calibration-vault/)

`calibration-vault` mantiene bibliotecas de darks, flats y otros frames de calibración con suficiente metadata y provenance para saber exactamente cuándo pueden reutilizarse. 

Este sistema no es un simple organizador de carpetas ni un renombrador masivo. Es una bóveda reproducible de calibraciones astronómicas. Mantiene un registro de la cámara, ganancia, offset, binning, exposición, temperatura, filtros y la configuración óptica de cada frame de calibración.

## Ejemplo de uso

```bash
calibration-vault match M31-session/
```

Resultado:

```text
184 lights

173 fully covered
11 missing calibration

Missing:
300 s dark / -10 °C / gain 100
affects 11 frames
```

## Características

- Ingestión estructurada de metadata de archivos FITS.
- Creación de masters con trazabilidad (lineage) y versionado.
- Motor de compatibilidad riguroso: evalúa cámara, gain, temperatura, offset y tren óptico.
- Epochs de configuración óptica (invalida flats previos a cambios de tren óptico).
- Lockfiles para asegurar reproducibilidad histórica.
- Arquitectura inmutable basada en hashes.

## Instalación

Próximamente disponible.
