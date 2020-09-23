"""Motor de compatibilidad entre frames light y masters de calibración. / Compatibility engine between light frames and calibration masters."""

from typing import Any, Dict, List, Optional

from pydantic import BaseModel

from calibration_vault.db.models import FrameType, MasterFrame
from calibration_vault.ingest.metadata import CalibrationMetadata


class MatchPolicy(BaseModel):
    """Política configurable de compatibilidad de calibración. / Configurable calibration compatibility policy."""

    require_exact_gain: bool = True
    require_exact_offset: bool = True
    require_exact_binning: bool = True
    require_exact_exposure_for_dark: bool = True
    max_temperature_delta_dark: float = 1.0  # degrees C
    max_age_days: Optional[int] = None
    require_same_optical_config_for_flat: bool = True


class MatchResult(BaseModel):
    """Resultado determinístico de compatibilidad con motivos y advertencias. / Deterministic compatibility result with reasons and warnings."""

    is_compatible: bool
    reasons: List[str]
    warnings: List[str]
    score: float = 0.0  # Just for internal sorting


def evaluate_master_dark(
    light_meta: CalibrationMetadata,
    master: MasterFrame,
    policy: MatchPolicy,
) -> MatchResult:
    """Evalúa si un master dark es compatible con un frame light según la política. / Evaluate whether a master dark is compatible with a light frame under the policy."""
    reasons = []
    warnings = []

    # 1. Camera check
    if master.camera.model != light_meta.model:
        return MatchResult(
            is_compatible=False,
            reasons=["Discrepancia de modelo de cámara / Camera model mismatch"],
            warnings=[],
        )

    # 2. Gain / Offset / Binning
    if policy.require_exact_gain and master.gain != light_meta.gain:
        return MatchResult(
            is_compatible=False,
            reasons=[
                f"Discrepancia de ganancia / Gain mismatch: {master.gain} != {light_meta.gain}"
            ],
            warnings=[],
        )
    if policy.require_exact_offset and master.offset != light_meta.offset:
        return MatchResult(
            is_compatible=False,
            reasons=[
                f"Discrepancia de offset / Offset mismatch: {master.offset} != {light_meta.offset}"
            ],
            warnings=[],
        )
    if policy.require_exact_binning and (
        master.binning_x != light_meta.binning_x
        or master.binning_y != light_meta.binning_y
    ):
        return MatchResult(
            is_compatible=False,
            reasons=["Discrepancia de binning / Binning mismatch"],
            warnings=[],
        )

    # 3. Exposure
    if policy.require_exact_exposure_for_dark and master.exposure != light_meta.exposure:
        return MatchResult(
            is_compatible=False,
            reasons=[
                f"Discrepancia de exposición / Exposure mismatch: {master.exposure}s != {light_meta.exposure}s"
            ],
            warnings=[],
        )

    # 4. Temperature
    if light_meta.temperature_actual is not None and master.temperature_actual is not None:
        delta = abs(master.temperature_actual - light_meta.temperature_actual)
        if delta > policy.max_temperature_delta_dark:
            return MatchResult(
                is_compatible=False,
                reasons=[
                    f"Diferencia térmica de {delta:.1f}°C supera el límite de política ({policy.max_temperature_delta_dark}°C) / "
                    f"Temperature delta {delta:.1f}°C exceeds policy limit ({policy.max_temperature_delta_dark}°C)"
                ],
                warnings=[],
            )
        elif delta > 0:
            warnings.append(
                f"Diferencia térmica de {delta:.1f}°C / Temperature difference of {delta:.1f}°C"
            )
    else:
        warnings.append(
            "Faltan datos de temperatura real para comparación estricta. / "
            "Missing actual temperature data for strict comparison."
        )

    reasons.append(
        "Coincidencia exacta en cámara, ganancia, offset, binning y exposición. / "
        "Exact match on camera, gain, offset, binning, exposure."
    )
    return MatchResult(is_compatible=True, reasons=reasons, warnings=warnings, score=1.0)


class CompatibilityEngine:
    """Motor para buscar y ordenar masters compatibles con una política dada. / Engine to find and rank compatible masters under a given policy."""

    def __init__(self, policy: MatchPolicy = MatchPolicy()):
        self.policy = policy

    def find_compatible_darks(
        self, light_meta: CalibrationMetadata, candidate_darks: List[MasterFrame]
    ) -> List[tuple[MasterFrame, MatchResult]]:
        """Devuelve los master darks compatibles ordenados por puntaje descendente. / Return compatible master darks ordered by descending score."""
        results = []
        for dark in candidate_darks:
            result = evaluate_master_dark(light_meta, dark, self.policy)
            if result.is_compatible:
                results.append((dark, result))
        return sorted(results, key=lambda x: x[1].score, reverse=True)
