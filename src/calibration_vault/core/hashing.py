"""Utilidades de hash SHA-256 para deduplicación de archivos FITS. / SHA-256 hashing utilities for FITS file deduplication."""

import hashlib


def calculate_file_hash(filepath: str, chunk_size: int = 8192) -> str:
    """Calcula el hash SHA-256 de un archivo para detectar duplicados exactos. / Calculate the SHA-256 hash of a file to detect exact duplicates."""
    hasher = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(chunk_size):
            hasher.update(chunk)
    return hasher.hexdigest()
