import pytest
from datetime import datetime
from calibration_vault.core.compatibility import CompatibilityEngine, MatchPolicy, evaluate_master_dark
from calibration_vault.db.models import MasterFrame, Camera
from calibration_vault.ingest.metadata import CalibrationMetadata

def test_dark_matching_exact():
    policy = MatchPolicy(require_exact_exposure_for_dark=True, max_temperature_delta_dark=1.0)
    
    light = CalibrationMetadata(
        frame_type="light",
        exposure=300,
        temperature_actual=-10.0,
        gain=100,
        offset=50,
        model="ASI2600MM"
    )
    
    camera = Camera(model="ASI2600MM")
    dark = MasterFrame(
        exposure=300,
        temperature_actual=-10.2,
        gain=100,
        offset=50,
        camera=camera,
        binning_x=1,
        binning_y=1
    )
    
    res = evaluate_master_dark(light, dark, policy)
    assert res.is_compatible
    assert len(res.warnings) > 0 # Warning about temp diff 0.2
    
def test_dark_matching_rejected_temp():
    policy = MatchPolicy(require_exact_exposure_for_dark=True, max_temperature_delta_dark=0.5)
    
    light = CalibrationMetadata(
        frame_type="light",
        exposure=300,
        temperature_actual=-10.0,
        gain=100,
        offset=50,
        model="ASI2600MM"
    )
    
    camera = Camera(model="ASI2600MM")
    dark = MasterFrame(
        exposure=300,
        temperature_actual=-12.0, # Diff = 2.0 > 0.5
        gain=100,
        offset=50,
        camera=camera,
        binning_x=1,
        binning_y=1
    )
    
    res = evaluate_master_dark(light, dark, policy)
    assert not res.is_compatible
    assert "Temperature delta 2.0°C exceeds policy limit" in res.reasons[0]
