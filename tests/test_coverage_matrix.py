import pytest
from calibration_vault.core.coverage import CoverageMatrix
from calibration_vault.core.compatibility import MatchPolicy
from calibration_vault.db.models import MasterFrame, Camera, FrameType
from calibration_vault.ingest.metadata import CalibrationMetadata

def test_coverage_matrix_partial_session():
    camera = Camera(model="ASI2600MM Pro")
    master_dark = MasterFrame(
        frame_type=FrameType.DARK,
        exposure=180,
        temperature_actual=-10.0,
        gain=100,
        offset=50,
        camera=camera,
        binning_x=1,
        binning_y=1
    )
    
    matrix = CoverageMatrix(masters=[master_dark])
    
    lights = [
        CalibrationMetadata(
            frame_type="light",
            model="ASI2600MM Pro",
            exposure=180,
            temperature_actual=-10.0,
            gain=100,
            offset=50
        )
        for _ in range(5)
    ]
    # Add 2 lights with 300s exposure missing in vault
    lights.extend([
        CalibrationMetadata(
            frame_type="light",
            model="ASI2600MM Pro",
            exposure=300,
            temperature_actual=-10.0,
            gain=100,
            offset=50
        )
        for _ in range(2)
    ])
    
    dark_policy = MatchPolicy(require_exact_exposure_for_dark=True, max_temperature_delta_dark=1.0)
    flat_policy = MatchPolicy()
    
    analysis = matrix.analyze_session(lights, dark_policy, flat_policy)
    assert analysis["total_lights"] == 7
    assert analysis["fully_covered"] == 5
    assert analysis["missing_calibration"] == 2
    assert len(analysis["missing_plan"]) == 1
    assert "300" in analysis["missing_plan"][0] and "dark" in analysis["missing_plan"][0]
