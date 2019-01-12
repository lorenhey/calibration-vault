import os
from calibration_vault.core.vault import Vault
from calibration_vault.ingest.metadata import extract_metadata

def test_ingest_dark(synthetic_dark, tmp_path):
    vault_dir = tmp_path / "vault"
    vault = Vault.init(str(vault_dir))
    
    dark_path = synthetic_dark("dark1.fit", exptime=600, temp=-15.0)
    
    meta = extract_metadata(dark_path)
    assert meta.frame_type == "dark"
    assert meta.exposure == 600
    assert meta.temperature_setpoint == -15.0
    
    # Test DB ingest
    frame_id = vault.ingest_file(dark_path)
    assert frame_id is not None
    
    with vault.SessionLocal() as session:
        from calibration_vault.db.models import RawFrame
        frame = session.query(RawFrame).get(frame_id)
        assert frame.exposure == 600
        assert frame.camera.model == "ASI2600MM Pro"
    
    # Test deduplication
    frame2_id = vault.ingest_file(dark_path)
    assert frame2_id is None

def test_compatibility_rejection(synthetic_light, tmp_path):
    # Just testing metadata extraction for now
    light_path = synthetic_light("light1.fit", exptime=300, temp=-10.0, filter_name='OIII')
    meta = extract_metadata(light_path)
    assert meta.frame_type == "light"
    assert meta.filter_name == "OIII"
