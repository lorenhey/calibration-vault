import hashlib

def calculate_file_hash(filepath: str, chunk_size: int = 8192) -> str:
    """Calcula el hash SHA-256 de un archivo para detectar duplicados exactos."""
    hasher = hashlib.sha256()
    with open(filepath, 'rb') as f:
        while chunk := f.read(chunk_size):
            hasher.update(chunk)
    return hasher.hexdigest()
