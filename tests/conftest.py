import pytest
import numpy as np
from astropy.io import fits
from pathlib import Path
import os

@pytest.fixture
def synthetic_dark(tmp_path):
    def _create(filename, exptime=300, temp=-10.0, gain=100, offset=50):
        path = tmp_path / filename
        data = np.random.normal(offset, 5, (100, 100)).astype(np.float32)
        
        hdu = fits.PrimaryHDU(data)
        hdu.header['IMAGETYP'] = 'Dark Frame'
        hdu.header['EXPTIME'] = exptime
        hdu.header['SET-TEMP'] = temp
        hdu.header['CCD-TEMP'] = temp + 0.1
        hdu.header['GAIN'] = gain
        hdu.header['OFFSET'] = offset
        hdu.header['XBINNING'] = 1
        hdu.header['YBINNING'] = 1
        hdu.header['INSTRUME'] = 'ZWO'
        hdu.header['CAM-MOD'] = 'ASI2600MM Pro'
        
        hdu.writeto(path)
        return str(path)
    return _create

@pytest.fixture
def synthetic_light(tmp_path):
    def _create(filename, exptime=300, temp=-10.0, gain=100, offset=50, filter_name='Ha'):
        path = tmp_path / filename
        data = np.random.normal(offset + 100, 15, (100, 100)).astype(np.float32)
        
        hdu = fits.PrimaryHDU(data)
        hdu.header['IMAGETYP'] = 'Light Frame'
        hdu.header['EXPTIME'] = exptime
        hdu.header['SET-TEMP'] = temp
        hdu.header['CCD-TEMP'] = temp + 0.2
        hdu.header['GAIN'] = gain
        hdu.header['OFFSET'] = offset
        hdu.header['XBINNING'] = 1
        hdu.header['YBINNING'] = 1
        hdu.header['INSTRUME'] = 'ZWO'
        hdu.header['CAM-MOD'] = 'ASI2600MM Pro'
        hdu.header['FILTER'] = filter_name
        
        hdu.writeto(path)
        return str(path)
    return _create
