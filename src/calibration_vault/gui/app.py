"""Interfaz local en Streamlit para calibration-vault (ES / EN). / Local Streamlit UI for calibration-vault (ES / EN)."""

from pathlib import Path

import pandas as pd
import streamlit as st

from calibration_vault.core.vault import Vault
from calibration_vault.db.models import Camera, RawFrame

TEXTS = {
    "ES": {
        "title": "calibration-vault",
        "subtitle": "Bóveda reproducible para frames FITS de calibración astronómica.",
        "vault_dir": "Directorio del vault",
        "connected": "Conectado al vault en {path}",
        "open_error": "No se pudo abrir el vault: {err}",
        "tabs": ["Panel", "Cámaras", "Matriz de cobertura"],
        "health_header": "Estado del vault",
        "raw_frames": "Frames raw",
        "known_cameras": "Cámaras registradas",
        "cameras_header": "Cámaras",
        "col_id": "ID",
        "col_manufacturer": "Fabricante",
        "col_model": "Modelo",
        "no_cameras": "No se encontraron cámaras.",
        "coverage_header": "Matriz de cobertura de darks",
        "under_construction": "En construcción.",
    },
    "EN": {
        "title": "calibration-vault",
        "subtitle": "A reproducible vault for astronomical calibration FITS frames.",
        "vault_dir": "Vault Directory",
        "connected": "Connected to vault at {path}",
        "open_error": "Could not open vault: {err}",
        "tabs": ["Dashboard", "Cameras", "Coverage Matrix"],
        "health_header": "Vault Health",
        "raw_frames": "Raw Frames",
        "known_cameras": "Known Cameras",
        "cameras_header": "Cameras",
        "col_id": "ID",
        "col_manufacturer": "Manufacturer",
        "col_model": "Model",
        "no_cameras": "No cameras found.",
        "coverage_header": "Dark Coverage Matrix",
        "under_construction": "Under construction.",
    },
}

st.set_page_config(
    page_title="calibration-vault — Bóveda de calibración / Calibration Vault",
    layout="wide",
)

lang = st.sidebar.radio("Idioma / Language", ["ES", "EN"], index=0, horizontal=True)
t = TEXTS[lang]

st.title(t["title"])
st.markdown(t["subtitle"])

vault_dir = st.sidebar.text_input(t["vault_dir"], value=".")

try:
    vault = Vault.open(vault_dir)
    st.sidebar.success(t["connected"].format(path=vault_dir))
except Exception as e:
    st.sidebar.error(t["open_error"].format(err=e))
    st.stop()

tab1, tab2, tab3 = st.tabs(t["tabs"])

with tab1:
    st.header(t["health_header"])
    with vault.SessionLocal() as session:
        n_raws = session.query(RawFrame).count()
        n_cameras = session.query(Camera).count()

        col1, col2 = st.columns(2)
        col1.metric(t["raw_frames"], n_raws)
        col2.metric(t["known_cameras"], n_cameras)

with tab2:
    st.header(t["cameras_header"])
    with vault.SessionLocal() as session:
        cameras = session.query(Camera).all()
        if cameras:
            data = [
                {
                    t["col_id"]: c.id,
                    t["col_manufacturer"]: c.manufacturer,
                    t["col_model"]: c.model,
                }
                for c in cameras
            ]
            st.dataframe(pd.DataFrame(data))
        else:
            st.info(t["no_cameras"])

with tab3:
    st.header(t["coverage_header"])
    st.markdown(t["under_construction"])
