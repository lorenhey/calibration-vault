"""Inicialización de motor y sesiones SQLAlchemy sobre SQLite. / SQLAlchemy SQLite engine and session initialization."""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from calibration_vault.db.models import Base


def get_engine(db_path: str):
    """Crea el motor SQLite para la ruta indicada. / Create the SQLite engine for the given path."""
    return create_engine(f"sqlite:///{db_path}")


def init_db(db_path: str):
    """Inicializa la base de datos creando las tablas si no existen. / Initialize the database by creating tables if they do not exist."""
    engine = get_engine(db_path)
    Base.metadata.create_all(engine)
    return sessionmaker(
        autocommit=False, autoflush=False, expire_on_commit=False, bind=engine
    )
