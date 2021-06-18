import typer
from rich.console import Console
from rich.table import Table
from typing import Optional
from pathlib import Path

from calibration_vault.core.vault import Vault
from calibration_vault.core.compatibility import CompatibilityEngine, MatchPolicy
from calibration_vault.ingest.metadata import extract_metadata

app = typer.Typer(help="calibration-vault: A reproducible vault for astronomical calibration frames.")
console = Console()

@app.command()
def init(path: str = "."):
    """Initialize a new calibration vault in the specified directory."""
    vault_path = Path(path).resolve()
    try:
        Vault.init(str(vault_path))
        console.print(f"[green]Successfully initialized calibration vault at {vault_path}[/green]")
    except Exception as e:
        console.print(f"[red]Error initializing vault: {e}[/red]")

@app.command()
def ingest(path: str, vault_dir: str = "."):
    """Ingest calibration frames from a directory or file."""
    try:
        vault = Vault.open(vault_dir)
        target = Path(path)
        
        if target.is_file():
            files = [target]
        else:
            files = list(target.rglob("*.fit")) + list(target.rglob("*.fits"))
            
        count = 0
        with console.status(f"Ingesting {len(files)} files..."):
            for f in files:
                res = vault.ingest_file(str(f))
                if res:
                    count += 1
        console.print(f"[green]Successfully ingested {count} new frames.[/green]")
    except Exception as e:
        console.print(f"[red]Error ingesting files: {e}[/red]")


@app.command()
def match(light_path: str, vault_dir: str = "."):
    """Find compatible masters for a given light frame."""
    try:
        from calibration_vault.db.models import MasterFrame
        from calibration_vault.core.compatibility import CompatibilityEngine, MatchPolicy
        
        vault = Vault.open(vault_dir)
        meta = extract_metadata(light_path)
        
        console.print("[bold cyan]Target Light Frame:[/bold cyan]")
        console.print(f"Camera: {meta.model} (Gain: {meta.gain}, Offset: {meta.offset}, Exp: {meta.exposure}s, Temp: {meta.temperature_actual}°C)")
        
        with vault.SessionLocal() as session:
            candidate_darks = session.query(MasterFrame).filter(MasterFrame.frame_type == 'DARK').all()
            
            engine = CompatibilityEngine(MatchPolicy())
            results = engine.find_compatible_darks(meta, candidate_darks)
            
            if not results:
                 console.print("\n[yellow]No compatible master darks found.[/yellow]")
            else:
                 table = Table(title="Compatible Master Darks")
                 table.add_column("ID")
                 table.add_column("Exposure")
                 table.add_column("Temp")
                 table.add_column("Score")
                 
                 for dark, res in results:
                     table.add_row(dark.id, f"{dark.exposure}s", f"{dark.temperature_actual}°C", f"{res.score}")
                 console.print(table)
                 
    except Exception as e:
         console.print(f"[red]Error: {e}[/red]")


@app.command()
def demo(path: str = "./demo_vault"):
    """Creates a synthetic vault for demonstration purposes."""
    import shutil
    import numpy as np
    from astropy.io import fits
    from calibration_vault.core.vault import Vault
    
    vault_path = Path(path).resolve()
    if vault_path.exists():
        console.print(f"[yellow]Removing existing directory {vault_path}...[/yellow]")
        shutil.rmtree(vault_path)
        
    vault = Vault.init(str(vault_path))
    console.print("[green]Created demo vault.[/green]")
    
    # Generate some synthetic darks
    console.print("Generating synthetic darks...")
    darks_dir = vault_path / "raw" / "darks"
    darks_dir.mkdir(parents=True)
    
    for temp in [-10, -5, 0]:
        for exp in [120, 300]:
            filename = darks_dir / f"dark_{exp}s_{temp}C.fit"
            data = np.random.normal(50, 5, (100, 100)).astype(np.float32)
            hdu = fits.PrimaryHDU(data)
            hdu.header['IMAGETYP'] = 'Dark Frame'
            hdu.header['EXPTIME'] = exp
            hdu.header['SET-TEMP'] = temp
            hdu.header['CCD-TEMP'] = temp + 0.1
            hdu.header['GAIN'] = 100
            hdu.header['OFFSET'] = 50
            hdu.header['INSTRUME'] = 'ZWO'
            hdu.header['CAM-MOD'] = 'ASI2600MM Pro'
            hdu.writeto(filename)
            vault.ingest_file(str(filename))
            
    console.print("[green]Demo vault ready.[/green]")

@app.command()
def build_master(frame_type: str = "dark", vault_dir: str = "."):
    """Build a master frame from all available raw frames of a given type."""
    from calibration_vault.core.master_build import build_master_dark
    from calibration_vault.db.models import RawFrame, MasterFrame, FrameType
    import hashlib
    from datetime import datetime
    import uuid
    
    try:
        vault = Vault.open(vault_dir)
        with vault.SessionLocal() as session:
            # Simple grouping by exposure for demo
            raw_frames = session.query(RawFrame).all() # Just all darks
            if not raw_frames:
                console.print(f"[yellow]No raw frames found.[/yellow]")
                return
                
            paths = [f.original_path for f in raw_frames]
            master_id = f"MD-{uuid.uuid4().hex[:6].upper()}"
            master_path = Path(vault_dir) / "masters" / f"{master_id}.fit"
            master_path.parent.mkdir(parents=True, exist_ok=True)
            
            console.print(f"Building master {master_id} from {len(paths)} frames...")
            build_master_dark(paths, str(master_path))
            
            # create DB entry
            from calibration_vault.core.hashing import calculate_file_hash
            m = MasterFrame(
                id=master_id,
                file_hash=calculate_file_hash(str(master_path)),
                path=str(master_path),
                frame_type='DARK',
                camera_id=raw_frames[0].camera_id,
                exposure=raw_frames[0].exposure,
                temperature_actual=sum([f.temperature_actual for f in raw_frames if f.temperature_actual])/len(raw_frames),
                gain=raw_frames[0].gain,
                offset=raw_frames[0].offset,
                binning_x=1, binning_y=1,
                combination_method="median",
                rejection_method="none",
                num_frames=len(raw_frames),
                created_at=datetime.utcnow()
            )
            session.add(m)
            session.commit()
            console.print(f"[green]Master {master_id} created and registered successfully.[/green]")
    except Exception as e:
         console.print(f"[red]Error: {e}[/red]")

if __name__ == "__main__":
    app()
