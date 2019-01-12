from typing import List, Dict, Optional, Any
from pydantic import BaseModel
from calibration_vault.db.models import MasterFrame, FrameType
from calibration_vault.ingest.metadata import CalibrationMetadata

class MatchPolicy(BaseModel):
    require_exact_gain: bool = True
    require_exact_offset: bool = True
    require_exact_binning: bool = True
    require_exact_exposure_for_dark: bool = True
    max_temperature_delta_dark: float = 1.0 # degrees C
    max_age_days: Optional[int] = None
    require_same_optical_config_for_flat: bool = True

class MatchResult(BaseModel):
    is_compatible: bool
    reasons: List[str]
    warnings: List[str]
    score: float = 0.0 # Just for internal sorting

def evaluate_master_dark(
    light_meta: CalibrationMetadata,
    master: MasterFrame,
    policy: MatchPolicy
) -> MatchResult:
    reasons = []
    warnings = []
    
    # 1. Camera check
    if master.camera.model != light_meta.model:
        return MatchResult(is_compatible=False, reasons=["Camera model mismatch"], warnings=[])
        
    # 2. Gain / Offset / Binning
    if policy.require_exact_gain and master.gain != light_meta.gain:
         return MatchResult(is_compatible=False, reasons=[f"Gain mismatch: {master.gain} != {light_meta.gain}"], warnings=[])
    if policy.require_exact_offset and master.offset != light_meta.offset:
         return MatchResult(is_compatible=False, reasons=[f"Offset mismatch: {master.offset} != {light_meta.offset}"], warnings=[])
    if policy.require_exact_binning and (master.binning_x != light_meta.binning_x or master.binning_y != light_meta.binning_y):
         return MatchResult(is_compatible=False, reasons=["Binning mismatch"], warnings=[])
         
    # 3. Exposure
    if policy.require_exact_exposure_for_dark and master.exposure != light_meta.exposure:
         return MatchResult(is_compatible=False, reasons=[f"Exposure mismatch: {master.exposure}s != {light_meta.exposure}s"], warnings=[])
         
    # 4. Temperature
    if light_meta.temperature_actual is not None and master.temperature_actual is not None:
        delta = abs(master.temperature_actual - light_meta.temperature_actual)
        if delta > policy.max_temperature_delta_dark:
            return MatchResult(is_compatible=False, reasons=[f"Temperature delta {delta:.1f}°C exceeds policy limit ({policy.max_temperature_delta_dark}°C)"], warnings=[])
        elif delta > 0:
            warnings.append(f"Temperature difference of {delta:.1f}°C")
    else:
        warnings.append("Missing actual temperature data for strict comparison.")
        
    reasons.append("Exact match on camera, gain, offset, binning, exposure.")
    return MatchResult(is_compatible=True, reasons=reasons, warnings=warnings, score=1.0)


class CompatibilityEngine:
    def __init__(self, policy: MatchPolicy = MatchPolicy()):
        self.policy = policy
        
    def find_compatible_darks(self, light_meta: CalibrationMetadata, candidate_darks: List[MasterFrame]) -> List[tuple[MasterFrame, MatchResult]]:
        results = []
        for dark in candidate_darks:
            result = evaluate_master_dark(light_meta, dark, self.policy)
            if result.is_compatible:
                results.append((dark, result))
        return sorted(results, key=lambda x: x[1].score, reverse=True)
