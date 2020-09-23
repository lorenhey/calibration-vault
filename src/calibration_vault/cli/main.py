"""Interfaz de línea de comandos de calibration-vault. / Command-line interface for calibration-vault."""

from pathlib import Path
from typing import Optional

import typer
from rich.console import Console
from rich.table import Table

from calibration_vault.core.compatibility import CompatibilityEngine, MatchPolicy
from calibration_vault.core.vault import Vault
from calibration_vault.ingest.metadata import extract_metadata

app = typer.Typer(
    help=(
        "calibration-vault: Bóveda reproducible para frames FITS de calibración astronómica. / "
        "A reproducible vault for astronomical calibration FITS frames."
    )
)
console = Console()


@app.command()
def init(
    path: str = typer.Option(
        ".",
        help="Directorio donde inicializar el vault. / Directory in which to initialize the vault.",
    ),
):
    """Inicializa un nuevo vault de calibración en el directorio indicado. / Initialize a new calibration vault in the specified directory."""
    vault_path = Path(path).resolve()
    try:
        Vault.init(str(vault_path))
        console.print(
            f"[green]Vault de calibración inicializado en {vault_path} / "
            f"Successfully initialized calibration vault at {vault_path}[/green]"
        )
    except Exception as e:
        console.print(
            f"[red]Error al inicializar el vault / Error initializing vault: {e}[/red]"
        )


@app.command()
def ingest(
    path: str = typer.Argument(
        ...,
        help="Archivo o directorio FITS a ingerir. / FITS file or directory to ingest.",
    ),
    vault_dir: str = typer.Option(
        ".",
        help="Directorio del vault de destino. / Target calibration vault directory.",
    ),
):
    """Ingiere frames de calibración desde un archivo o directorio. / Ingest calibration frames from a file or directory."""
    try:
        vault = Vault.open(vault_dir)
        target = Path(path)

        if target.is_file():
            files = [target]
        else:
            files = list(target.rglob("*.fit")) + list(target.rglob("*.fits"))

        count = 0
        with console.status(
            f"Ingiriendo {len(files)} archivos... / Ingesting {len(files)} files..."
        ):
            for f in files:
                res = vault.ingest_file(str(f))
                if res:
                    count += 1
        console.print(
            f"[green]Se ingirieron {count} frames nuevos. / "
            f"Successfully ingested {count} new frames.[/green]"
        )
    except Exception as e:
        console.print(
            f"[red]Error al ingerir archivos / Error ingesting files: {e}[/red]"
        )


@app.command()
def match(
    light_path: str = typer.Argument(
        ...,
        help="Ruta al archivo FITS light a evaluar. / Path to the target light FITS file.",
    ),
    vault_dir: str = typer.Option(
        ".",
        help="Directorio del vault a consultar. / Calibration vault directory to query.",
    ),
):
    """Busca masters compatibles para un frame light dado. / Find compatible masters for a given light frame."""
    try:
        from calibration_vault.core.compatibility import CompatibilityEngine, MatchPolicy
        from calibration_vault.db.models import MasterFrame

        vault = Vault.open(vault_dir)
        meta = extract_metadata(light_path)

        console.print("[bold cyan]Frame light objetivo / Target Light Frame:[/bold cyan]")
        console.print(
            f"Cámara / Camera: {meta.model} "
            f"(Ganancia/Gain: {meta.gain}, Offset: {meta.offset}, "
            f"Exp: {meta.exposure}s, Temp: {meta.temperature_actual}°C)"
        )

        with vault.SessionLocal() as session:
            candidate_darks = (
                session.query(MasterFrame)
                .filter(MasterFrame.frame_type == "DARK")
                .all()
            )

            engine = CompatibilityEngine(MatchPolicy())
            results = engine.find_compatible_darks(meta, candidate_darks)

            if not results:
                console.print(
                    "\n[yellow]No se encontraron master darks compatibles. / "
                    "No compatible master darks found.[/yellow]"
                )
            else:
                table = Table(
                    title="Master Darks compatibles / Compatible Master Darks"
                )
                table.add_column("ID")
                table.add_column("Exposición / Exposure")
                table.add_column("Temp.")
                table.add_column("Puntaje / Score")

                for dark, res in results:
                    table.add_row(
                        dark.id,
                        f"{dark.exposure}s",
                        f"{dark.temperature_actual}°C",
                        f"{res.score}",
                    )
                console.print(table)

    except Exception as e:
        console.print(f"[red]Error: {e}[/red]")


@app.command()
def demo(
    path: str = typer.Option(
        "./demo_vault",
        help="Directorio de destino para el vault de prueba. / Target directory for the demo vault.",
    ),
):
    """Crea un vault sintético de demostración. / Create a synthetic vault for demonstration purposes."""
    import shutil

    import numpy as np
    from astropy.io import fits

    from calibration_vault.core.vault import Vault

    vault_path = Path(path).resolve()
    if vault_path.exists():
        console.print(
            f"[yellow]Eliminando directorio existente {vault_path}... / "
            f"Removing existing directory {vault_path}...[/yellow]"
        )
        shutil.rmtree(vault_path)

    vault = Vault.init(str(vault_path))
    console.print("[green]Vault de demostración creado. / Created demo vault.[/green]")

    # Generate some synthetic darks
    console.print("Generando darks sintéticos... / Generating synthetic darks...")
    darks_dir = vault_path / "raw" / "darks"
    darks_dir.mkdir(parents=True)

    for temp in [-10, -5, 0]:
        for exp in [120, 300]:
            filename = darks_dir / f"dark_{exp}s_{temp}C.fit"
            data = np.random.normal(50, 5, (100, 100)).astype(np.float32)
            hdu = fits.PrimaryHDU(data)
            hdu.header["IMAGETYP"] = "Dark Frame"
            hdu.header["EXPTIME"] = exp
            hdu.header["SET-TEMP"] = temp
            hdu.header["CCD-TEMP"] = temp + 0.1
            hdu.header["GAIN"] = 100
            hdu.header["OFFSET"] = 50
            hdu.header["INSTRUME"] = "ZWO"
            hdu.header["CAM-MOD"] = "ASI2600MM Pro"
            hdu.writeto(filename)
            vault.ingest_file(str(filename))

    console.print("[green]Vault de demostración listo. / Demo vault ready.[/green]")


@app.command()
def build_master(
    frame_type: str = typer.Option(
        "dark",
        help="Tipo de frame master a construir (p. ej. dark). / Frame type to build (e.g. dark).",
    ),
    vault_dir: str = typer.Option(
        ".",
        help="Directorio del vault que contiene los raws. / Vault directory containing indexed raw frames.",
    ),
):
    """Construye un frame master a partir de los frames raw disponibles. / Build a master frame from all available raw frames of a given type."""
    from datetime import datetime
    import hashlib
    import uuid

    from calibration_vault.core.master_build import build_master_dark
    from calibration_vault.db.models import FrameType, MasterFrame, RawFrame

    try:
        vault = Vault.open(vault_dir)
        with vault.SessionLocal() as session:
            # Simple grouping by exposure for demo
            raw_frames = session.query(RawFrame).all()  # Just all darks
            if not raw_frames:
                console.print(
                    "[yellow]No se encontraron frames raw. / No raw frames found.[/yellow]"
                )
                return

            paths = [f.original_path for f in raw_frames]
            master_id = f"MD-{uuid.uuid4().hex[:6].upper()}"
            master_path = Path(vault_dir) / "masters" / f"{master_id}.fit"
            master_path.parent.mkdir(parents=True, exist_ok=True)

            console.print(
                f"Construyendo master {master_id} a partir de {len(paths)} frames... / "
                f"Building master {master_id} from {len(paths)} frames..."
            )
            build_master_dark(paths, str(master_path))

            # create DB entry
            from calibration_vault.core.hashing import calculate_file_hash

            m = MasterFrame(
                id=master_id,
                file_hash=calculate_file_hash(str(master_path)),
                path=str(master_path),
                frame_type="DARK",
                camera_id=raw_frames[0].camera_id,
                exposure=raw_frames[0].exposure,
                temperature_actual=sum(
                    [f.temperature_actual for f in raw_frames if f.temperature_actual]
                )
                / len(raw_frames),
                gain=raw_frames[0].gain,
                offset=raw_frames[0].offset,
                binning_x=1,
                binning_y=1,
                combination_method="median",
                rejection_method="none",
                num_frames=len(raw_frames),
                created_at=datetime.utcnow(),
            )
            session.add(m)
            session.commit()
            console.print(
                f"[green]Master {master_id} creado y registrado correctamente. / "
                f"Master {master_id} created and registered successfully.[/green]"
            )
    except Exception as e:
        console.print(f"[red]Error: {e}[/red]")


if __name__ == "__main__":
    app()
