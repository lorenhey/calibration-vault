"""Análisis de matriz de cobertura y calibraciones faltantes. / Coverage matrix and missing calibration gap analysis."""

from collections import defaultdict
from typing import Any, Dict, List

from calibration_vault.db.models import MasterFrame, RawFrame
from calibration_vault.ingest.metadata import CalibrationMetadata


class CoverageMatrix:
    """Calcula qué frames de calibración faltan para un conjunto de frames light. / Calculates what calibration frames are missing based on a set of science frames."""

    def __init__(self, masters: List[MasterFrame]):
        self.masters = masters
        self.darks = [m for m in masters if m.frame_type.value.lower() == "dark"]
        self.flats = [m for m in masters if m.frame_type.value.lower() == "flat"]

    def analyze_session(
        self, lights: List[CalibrationMetadata], dark_policy, flat_policy
    ) -> Dict[str, Any]:
        """Analiza una lista de frames light y devuelve cobertura y requerimientos faltantes. / Analyzes a list of light frames and returns coverage and missing requirements."""
        from calibration_vault.core.compatibility import evaluate_master_dark

        missing_darks = set()
        fully_covered = 0
        missing_calibration = 0

        for light in lights:
            # Find darks
            compatible_darks = [
                d
                for d in self.darks
                if evaluate_master_dark(light, d, dark_policy).is_compatible
            ]

            # Simple missing logic
            if not compatible_darks:
                missing_darks.add(
                    (
                        light.model,
                        light.gain,
                        light.offset,
                        light.exposure,
                        light.temperature_actual,
                    )
                )
                missing_calibration += 1
            else:
                fully_covered += 1

        # Format the plan
        plan = []
        for d in missing_darks:
            plan.append(f"{d[3]}s dark / {d[4]}°C / gain {d[1]}")

        return {
            "total_lights": len(lights),
            "fully_covered": fully_covered,
            "missing_calibration": missing_calibration,
            "missing_plan": plan,
        }
