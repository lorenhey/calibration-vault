"""Exportación de manifiestos reproducibles (lockfiles YAML) de calibración. / Reproducible YAML calibration lockfile export."""

import json
from pathlib import Path
from typing import Dict, List

import yaml

from calibration_vault.db.models import MasterFrame


def create_calibration_lockfile(
    session_dir: str,
    lights: List[str],
    matched_masters: Dict[str, MasterFrame],
    output_path: str,
):
    """Crea un lockfile reproducible que mapea exactamente qué masters se aplicaron a cada light. / Creates a reproducible lockfile mapping exactly which masters were used for which lights."""
    lock_data = {
        "version": "1.0",
        "session": session_dir,
        "calibrations": {},
    }

    for light, master in matched_masters.items():
        if master.frame_type.value not in lock_data["calibrations"]:
            lock_data["calibrations"][master.frame_type.value] = {}

        # Add to lockfile if not present
        if master.id not in lock_data["calibrations"][master.frame_type.value]:
            lock_data["calibrations"][master.frame_type.value][master.id] = {
                "hash": master.file_hash,
                "path": master.path,
                "lights": [],
            }
        lock_data["calibrations"][master.frame_type.value][master.id]["lights"].append(
            light
        )

    with open(output_path, "w") as f:
        yaml.dump(lock_data, f, default_flow_style=False)

    return lock_data
