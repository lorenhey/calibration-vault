"""Modelos ORM SQLAlchemy para cámaras, épocas ópticas y frames raw/master. / SQLAlchemy ORM models for cameras, optical epochs, and raw/master frames."""

import datetime
import enum
from typing import List, Optional

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Table,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class FrameType(enum.Enum):
    BIAS = "bias"
    DARK = "dark"
    FLAT = "flat"
    DARK_FLAT = "dark_flat"
    LIGHT = "light"
    DEFECT_MAP = "defect_map"


class Camera(Base):
    __tablename__ = "cameras"

    id: Mapped[int] = mapped_column(primary_key=True)
    manufacturer: Mapped[Optional[str]]
    model: Mapped[str]
    serial_number: Mapped[Optional[str]]
    sensor: Mapped[Optional[str]]

    # Relationships
    raw_frames: Mapped[List["RawFrame"]] = relationship(back_populates="camera")
    master_frames: Mapped[List["MasterFrame"]] = relationship(back_populates="camera")


class Filter(Base):
    __tablename__ = "filters"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]  # e.g. Ha, OIII, L, R, G, B
    manufacturer: Mapped[Optional[str]]
    model: Mapped[Optional[str]]
    bandwidth: Mapped[Optional[float]]  # in nm
    serial: Mapped[Optional[str]]


class OpticalConfiguration(Base):
    """Representa un montaje físico específico del tren óptico. / Represents a specific physical assembly of the optical train."""

    __tablename__ = "optical_configurations"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    telescope: Mapped[Optional[str]]
    reducer: Mapped[Optional[str]]
    flattener: Mapped[Optional[str]]
    camera_id: Mapped[Optional[int]] = mapped_column(ForeignKey("cameras.id"))
    rotation: Mapped[Optional[float]]
    focus_position: Mapped[Optional[int]]
    notes: Mapped[Optional[str]]


class ConfigurationEpoch(Base):
    """Período en el que una configuración óptica permaneció válida e intacta. / A period of time where an optical configuration was valid and untouched."""

    __tablename__ = "configuration_epochs"

    id: Mapped[int] = mapped_column(primary_key=True)
    config_id: Mapped[int] = mapped_column(ForeignKey("optical_configurations.id"))
    start_date: Mapped[datetime.datetime]
    end_date: Mapped[Optional[datetime.datetime]]
    notes: Mapped[Optional[str]]


# Association table for Master -> Raw frames provenance
master_raw_link = Table(
    "master_raw_link",
    Base.metadata,
    Column("master_id", ForeignKey("master_frames.id"), primary_key=True),
    Column("raw_id", ForeignKey("raw_frames.id"), primary_key=True),
)


class RawFrame(Base):
    __tablename__ = "raw_frames"

    id: Mapped[int] = mapped_column(primary_key=True)
    file_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    original_path: Mapped[str]
    frame_type: Mapped[FrameType]

    camera_id: Mapped[int] = mapped_column(ForeignKey("cameras.id"))
    camera: Mapped["Camera"] = relationship(back_populates="raw_frames")

    epoch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("configuration_epochs.id")
    )
    filter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("filters.id"))

    # Sensor settings
    gain: Mapped[Optional[float]]
    offset: Mapped[Optional[float]]
    binning_x: Mapped[int] = mapped_column(default=1)
    binning_y: Mapped[int] = mapped_column(default=1)
    readout_mode: Mapped[Optional[str]]
    bit_depth: Mapped[Optional[int]]

    # Environment
    temperature_setpoint: Mapped[Optional[float]]
    temperature_actual: Mapped[Optional[float]]
    exposure: Mapped[Optional[float]]  # in seconds
    date_obs: Mapped[Optional[datetime.datetime]]

    # Quality & flags
    median_value: Mapped[Optional[float]]
    is_corrupt: Mapped[bool] = mapped_column(default=False)
    quality_score: Mapped[Optional[float]]

    masters: Mapped[List["MasterFrame"]] = relationship(
        secondary=master_raw_link, back_populates="source_frames"
    )


class MasterFrame(Base):
    __tablename__ = "master_frames"

    id: Mapped[str] = mapped_column(primary_key=True)  # e.g. "MD-001"
    version: Mapped[int] = mapped_column(default=1)
    file_hash: Mapped[str] = mapped_column(String(64), unique=True)
    path: Mapped[str]
    frame_type: Mapped[FrameType]

    camera_id: Mapped[int] = mapped_column(ForeignKey("cameras.id"))
    camera: Mapped["Camera"] = relationship(back_populates="master_frames")

    epoch_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("configuration_epochs.id")
    )
    filter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("filters.id"))

    # Sensor settings
    gain: Mapped[Optional[float]]
    offset: Mapped[Optional[float]]
    binning_x: Mapped[int] = mapped_column(default=1)
    binning_y: Mapped[int] = mapped_column(default=1)
    readout_mode: Mapped[Optional[str]]

    # Environment
    temperature_actual: Mapped[Optional[float]]  # Mean temperature
    exposure: Mapped[Optional[float]]

    # Provenance
    combination_method: Mapped[str]
    rejection_method: Mapped[str]
    num_frames: Mapped[int]
    created_at: Mapped[datetime.datetime]

    source_frames: Mapped[List["RawFrame"]] = relationship(
        secondary=master_raw_link, back_populates="masters"
    )
