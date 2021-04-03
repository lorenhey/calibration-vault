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
        vault = Vault.open(vault_dir)
        meta = extract_metadata(light_path)
        
        console.print("[bold cyan]Target Light Frame:[/bold cyan]")
        console.print(f"Camera: {meta.model} (Gain: {meta.gain}, Offset: {meta.offset}, Exp: {meta.exposure}s, Temp: {meta.temperature_actual}°C)")
        
        # In a real app we query DB. For now, this is a placeholder.
        console.print("\n[yellow]Querying DB for candidate masters... (Not fully implemented in CLI yet)[/yellow]")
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

if __name__ == "__main__":
    app()
