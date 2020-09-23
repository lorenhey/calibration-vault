"""Extracción y normalización de headers FITS para frames astronómicos. / FITS header extraction and normalization for astronomical frames."""

from datetime import datetime
from typing import Any, Dict, Optional

from astropy.io import fits
from pydantic import BaseModel, Field


class CalibrationMetadata(BaseModel):
    """Metadata normalizada de un frame FITS. / Normalized metadata for a FITS frame."""

    manufacturer: Optional[str] = None
    model: Optional[str] = None
    serial: Optional[str] = None

    frame_type: str
    exposure: float
    temperature_setpoint: Optional[float] = None
    temperature_actual: Optional[float] = None
    gain: Optional[float] = None
    offset: Optional[float] = None
    binning_x: int = 1
    binning_y: int = 1
    readout_mode: Optional[str] = None
    bit_depth: Optional[int] = None
    filter_name: Optional[str] = None
    date_obs: Optional[datetime] = None
    rotation: Optional[float] = None


def extract_metadata(filepath: str) -> CalibrationMetadata:
    """Extrae y normaliza metadata de un archivo FITS. / Extract and normalize metadata from a FITS file."""
    with fits.open(filepath) as hdul:
        # Use the primary header
        header = hdul[0].header

        # Identify frame type
        imagetyp = header.get("IMAGETYP", "").lower()
        frame_type = "light"
        if "dark" in imagetyp and "flat" in imagetyp:
            frame_type = "dark_flat"
        elif "dark" in imagetyp:
            frame_type = "dark"
        elif "flat" in imagetyp:
            frame_type = "flat"
        elif "bias" in imagetyp:
            frame_type = "bias"

        # Parse date
        date_obs_str = header.get("DATE-OBS")
        date_obs = None
        if date_obs_str:
            try:
                date_obs = datetime.fromisoformat(date_obs_str.replace("T", " "))
            except ValueError:
                pass

        # Temperature
        temp_set = header.get("SET-TEMP")
        temp_act = header.get("CCD-TEMP") or header.get("TEMPERAT")

        # Binning
        bin_x = header.get("XBINNING", 1)
        bin_y = header.get("YBINNING", 1)

        # Gain/Offset
        gain = header.get("GAIN")
        offset = header.get("OFFSET") or header.get("BLKLEVEL")

        # Camera info
        manufacturer = header.get("INSTRUME")
        camera_model = header.get("CAM-MOD") or header.get("CAMERAM")

        return CalibrationMetadata(
            manufacturer=manufacturer,
            model=camera_model,
            frame_type=frame_type,
            exposure=header.get("EXPTIME", 0.0),
            temperature_setpoint=temp_set,
            temperature_actual=temp_act,
            gain=gain,
            offset=offset,
            binning_x=bin_x,
            binning_y=bin_y,
            filter_name=header.get("FILTER"),
            date_obs=date_obs,
            rotation=header.get("ROTATION") or header.get("ANGLE"),
        )
