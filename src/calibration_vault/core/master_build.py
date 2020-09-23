"""Construcción de frames master (dark y flat) por combinación de mediana. / Master frame construction (dark and flat) via median combination."""

from typing import List

import numpy as np
from astropy.io import fits

from calibration_vault.db.models import RawFrame


def build_master_dark(raw_frames: List[str], output_path: str) -> None:
    """Construye un master dark mediante combinación por mediana. / Builds a master dark frame using median combination."""
    if not raw_frames:
        raise ValueError("No se proporcionaron frames raw. / No raw frames provided.")

    data_cube = []
    headers = []

    for path in raw_frames:
        with fits.open(path) as hdul:
            data_cube.append(hdul[0].data)
            headers.append(hdul[0].header)

    # Combine using median to reject hot pixels
    master_data = np.median(data_cube, axis=0)

    # Create new header based on the first frame
    master_header = headers[0].copy()
    master_header["IMAGETYP"] = "Master Dark"
    master_header["HISTORY"] = (
        f"Master dark combined from {len(raw_frames)} frames using median."
    )

    hdu = fits.PrimaryHDU(master_data, header=master_header)
    hdu.writeto(output_path, overwrite=True)


def build_master_flat(
    raw_frames: List[str], output_path: str, master_dark_path: str = None
) -> None:
    """Construye un master flat, calibrándolo opcionalmente con un master dark. / Builds a master flat, optionally calibrating with a master dark."""
    if not raw_frames:
        raise ValueError("No se proporcionaron frames raw. / No raw frames provided.")

    master_dark_data = None
    if master_dark_path:
        with fits.open(master_dark_path) as hdul:
            master_dark_data = hdul[0].data

    data_cube = []
    headers = []

    for path in raw_frames:
        with fits.open(path) as hdul:
            data = hdul[0].data
            if master_dark_data is not None:
                data = data - master_dark_data
            # Normalize flat by its median
            median_val = np.median(data)
            if median_val > 0:
                data = data / median_val
            data_cube.append(data)
            headers.append(hdul[0].header)

    master_data = np.median(data_cube, axis=0)

    master_header = headers[0].copy()
    master_header["IMAGETYP"] = "Master Flat"
    master_header["HISTORY"] = (
        f"Master flat combined from {len(raw_frames)} frames using median."
    )
    if master_dark_path:
        master_header["HISTORY"] += " Calibrated with master dark."

    hdu = fits.PrimaryHDU(master_data, header=master_header)
    hdu.writeto(output_path, overwrite=True)
