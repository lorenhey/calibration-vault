import streamlit as st
import pandas as pd
from pathlib import Path
from calibration_vault.core.vault import Vault
from calibration_vault.db.models import RawFrame, Camera

st.set_page_config(page_title="Calibration Vault", layout="wide")

st.title("🌌 Calibration Vault")
st.markdown("A reproducible vault for astronomical calibration frames.")

vault_dir = st.sidebar.text_input("Vault Directory", value=".")

try:
    vault = Vault.open(vault_dir)
    st.sidebar.success(f"Connected to vault at {vault_dir}")
except Exception as e:
    st.sidebar.error(f"Could not open vault: {e}")
    st.stop()

tab1, tab2, tab3 = st.tabs(["Dashboard", "Cameras", "Coverage Matrix"])

with tab1:
    st.header("Vault Health")
    with vault.SessionLocal() as session:
        n_raws = session.query(RawFrame).count()
        n_cameras = session.query(Camera).count()
        
        col1, col2 = st.columns(2)
        col1.metric("Raw Frames", n_raws)
        col2.metric("Known Cameras", n_cameras)

with tab2:
    st.header("Cameras")
    with vault.SessionLocal() as session:
        cameras = session.query(Camera).all()
        if cameras:
            data = [{"ID": c.id, "Manufacturer": c.manufacturer, "Model": c.model} for c in cameras]
            st.dataframe(pd.DataFrame(data))
        else:
            st.info("No cameras found.")

with tab3:
    st.header("Dark Coverage Matrix")
    st.markdown("Under construction")
