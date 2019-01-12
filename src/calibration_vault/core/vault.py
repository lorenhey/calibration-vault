import os
from pathlib import Path
from typing import List, Optional

from calibration_vault.db.database import init_db
from calibration_vault.db.models import Camera, RawFrame, FrameType, MasterFrame
from calibration_vault.ingest.metadata import extract_metadata
from calibration_vault.core.hashing import calculate_file_hash


class Vault:
    """Clase principal para interactuar con calibration-vault."""
    
    def __init__(self, root_dir: str):
        self.root_dir = Path(root_dir)
        self.db_path = self.root_dir / "vault.db"
        self.SessionLocal = None

    @classmethod
    def init(cls, root_dir: str) -> "Vault":
        """Inicializa un vault nuevo."""
        os.makedirs(root_dir, exist_ok=True)
        vault = cls(root_dir)
        vault.SessionLocal = init_db(str(vault.db_path))
        return vault

    @classmethod
    def open(cls, root_dir: str) -> "Vault":
        """Abre un vault existente."""
        vault = cls(root_dir)
        if not vault.db_path.exists():
            raise FileNotFoundError(f"No valid vault found at {root_dir}")
        vault.SessionLocal = init_db(str(vault.db_path))
        return vault

    def ingest_file(self, filepath: str) -> Optional[RawFrame]:
        """Ingiere un archivo al vault si no es un duplicado."""
        file_hash = calculate_file_hash(filepath)
        
        with self.SessionLocal() as session:
            # Check for duplicates
            existing = session.query(RawFrame).filter(RawFrame.file_hash == file_hash).first()
            if existing:
                print(f"File {filepath} is already in the vault as {existing.id}.")
                return None
                
            # Extraer metadata
            try:
                meta = extract_metadata(filepath)
            except Exception as e:
                print(f"Error parsing metadata for {filepath}: {e}")
                return None
                
            # Resolver o crear cámara
            # Simplificado por ahora (idealmente requiere más lógica para resolver)
            camera = session.query(Camera).filter(
                Camera.model == meta.model,
                Camera.manufacturer == meta.manufacturer
            ).first()
            
            if not camera and (meta.model or meta.manufacturer):
                camera = Camera(
                    model=meta.model or "Unknown",
                    manufacturer=meta.manufacturer,
                )
                session.add(camera)
                session.flush()

            frame_type = FrameType(meta.frame_type) if meta.frame_type in [t.value for t in FrameType] else FrameType.LIGHT
            
            # Crear RawFrame
            frame = RawFrame(
                file_hash=file_hash,
                original_path=str(Path(filepath).absolute()),
                frame_type=frame_type,
                camera_id=camera.id if camera else None,
                gain=meta.gain,
                offset=meta.offset,
                binning_x=meta.binning_x,
                binning_y=meta.binning_y,
                readout_mode=meta.readout_mode,
                bit_depth=meta.bit_depth,
                temperature_setpoint=meta.temperature_setpoint,
                temperature_actual=meta.temperature_actual,
                exposure=meta.exposure,
                date_obs=meta.date_obs,
            )
            session.add(frame)
            session.commit()
            return frame.id
