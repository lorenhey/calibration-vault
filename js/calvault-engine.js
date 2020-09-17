/**
 * calvault-engine.js - Astronomical Calibration Vault Engine v2.0.0
 * Pure JavaScript, offline-capable, deterministic astronomical calibration engine.
 * Author: Loren (lorenhey)
 * License: CC0 1.0 Universal (Public Domain)
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CalVaultEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // --- Default Matching Policy ---
  var DEFAULT_POLICY = {
    requireExactCamera: true,
    requireExactGain: true,
    requireExactOffset: true,
    requireExactBinning: true,
    requireExactExposureForDark: true,
    maxTempDeltaDarkC: 1.0,
    requireExactFilterForFlat: true,
    requireSameOpticalEpoch: true,
    maxRotationDeltaFlatDeg: 2.0,
    maxAgeDays: 180
  };

  // --- 1. Evaluator: Master Dark Compatibility ---
  function evaluateMasterDark(light, master, policy) {
    policy = Object.assign({}, DEFAULT_POLICY, policy || {});
    var reasons = [];
    var warnings = [];

    if (!light || !master) {
      return { isCompatible: false, reasons: ['Missing light or master metadata'], warnings: [], score: 0 };
    }

    // Camera Model
    var lightCam = light.cameraModel || light.model || 'Unknown';
    var darkCam = master.cameraModel || master.model || 'Unknown';
    if (policy.requireExactCamera && lightCam !== darkCam) {
      return {
        isCompatible: false,
        reasons: ['Camera model mismatch: Light has ' + lightCam + ', Dark has ' + darkCam],
        warnings: [],
        score: 0
      };
    }

    // Gain
    if (policy.requireExactGain && light.gain !== undefined && master.gain !== undefined) {
      if (Number(light.gain) !== Number(master.gain)) {
        return {
          isCompatible: false,
          reasons: ['Gain mismatch: Light is Gain ' + light.gain + ', Dark is Gain ' + master.gain],
          warnings: [],
          score: 0
        };
      }
    }

    // Offset
    if (policy.requireExactOffset && light.offset !== undefined && master.offset !== undefined) {
      if (Number(light.offset) !== Number(master.offset)) {
        return {
          isCompatible: false,
          reasons: ['Offset mismatch: Light is Offset ' + light.offset + ', Dark is Offset ' + master.offset],
          warnings: [],
          score: 0
        };
      }
    }

    // Binning
    var lBinX = light.binningX || 1, lBinY = light.binningY || 1;
    var dBinX = master.binningX || 1, dBinY = master.binningY || 1;
    if (policy.requireExactBinning && (lBinX !== dBinX || lBinY !== dBinY)) {
      return {
        isCompatible: false,
        reasons: ['Binning mismatch: Light is ' + lBinX + 'x' + lBinY + ', Dark is ' + dBinX + 'x' + dBinY],
        warnings: [],
        score: 0
      };
    }

    // Exposure Time
    if (policy.requireExactExposureForDark) {
      var lExp = Number(light.exposure || 0);
      var dExp = Number(master.exposure || 0);
      if (Math.abs(lExp - dExp) > 0.5) {
        return {
          isCompatible: false,
          reasons: ['Exposure mismatch: Light is ' + lExp + 's, Dark is ' + dExp + 's (Scaling CMOS darks introduces amp glow artifacts)'],
          warnings: [],
          score: 0
        };
      }
    }

    // Sensor Temperature Delta
    var lTemp = light.temperatureActual !== undefined ? Number(light.temperatureActual) : null;
    var dTemp = master.temperatureActual !== undefined ? Number(master.temperatureActual) : null;

    if (lTemp !== null && dTemp !== null) {
      var deltaT = Math.abs(lTemp - dTemp);
      if (deltaT > policy.maxTempDeltaDarkC) {
        return {
          isCompatible: false,
          reasons: ['Temperature delta (' + deltaT.toFixed(1) + '°C) exceeds policy limit of ' + policy.maxTempDeltaDarkC + '°C (Light: ' + lTemp.toFixed(1) + '°C, Dark: ' + dTemp.toFixed(1) + '°C)'],
          warnings: [],
          score: 0
        };
      } else if (deltaT > 0.05) {
        warnings.push('Temperature delta of ' + deltaT.toFixed(1) + '°C exists within allowed threshold.');
      }
    } else {
      warnings.push('Missing actual sensor temperature reading; cannot strictly verify dark thermal equilibrium.');
    }

    reasons.push('Exact match on Camera, Gain, Offset, Binning, Exposure (' + light.exposure + 's) and Temperature (ΔT ≤ ' + policy.maxTempDeltaDarkC + '°C).');
    return {
      isCompatible: true,
      reasons: reasons,
      warnings: warnings,
      score: 1.0 - (lTemp !== null && dTemp !== null ? Math.abs(lTemp - dTemp) * 0.05 : 0.1)
    };
  }

  // --- 2. Evaluator: Master Flat Compatibility ---
  function evaluateMasterFlat(light, master, policy) {
    policy = Object.assign({}, DEFAULT_POLICY, policy || {});
    var reasons = [];
    var warnings = [];

    if (!light || !master) {
      return { isCompatible: false, reasons: ['Missing light or master metadata'], warnings: [], score: 0 };
    }

    // Camera Model
    var lightCam = light.cameraModel || light.model || 'Unknown';
    var flatCam = master.cameraModel || master.model || 'Unknown';
    if (policy.requireExactCamera && lightCam !== flatCam) {
      return { isCompatible: false, reasons: ['Camera mismatch'], warnings: [], score: 0 };
    }

    // Filter
    if (policy.requireExactFilterForFlat) {
      var lFilt = (light.filterName || 'Luminance').toUpperCase();
      var fFilt = (master.filterName || 'Luminance').toUpperCase();
      if (lFilt !== fFilt) {
        return {
          isCompatible: false,
          reasons: ['Filter mismatch: Light uses ' + lFilt + ', Flat uses ' + fFilt + ' (Dust donut geometries and refractive indices differ)'],
          warnings: [],
          score: 0
        };
      }
    }

    // Binning
    var lBinX = light.binningX || 1, lBinY = light.binningY || 1;
    var fBinX = master.binningX || 1, fBinY = master.binningY || 1;
    if (policy.requireExactBinning && (lBinX !== fBinX || lBinY !== fBinY)) {
      return { isCompatible: false, reasons: ['Binning mismatch'], warnings: [], score: 0 };
    }

    // Optical Epoch & Rotator Angle
    if (policy.requireSameOpticalEpoch) {
      var lEpoch = light.opticalEpoch || 1;
      var fEpoch = master.opticalEpoch || 1;
      if (lEpoch !== fEpoch) {
        return {
          isCompatible: false,
          reasons: ['Optical Epoch mismatch: Light taken in Epoch #' + lEpoch + ', Flat from Epoch #' + fEpoch + ' (Optical train disassembled, rotated, or modified)'],
          warnings: [],
          score: 0
        };
      }

      if (light.rotationAngle !== undefined && master.rotationAngle !== undefined) {
        var rotDelta = Math.abs(Number(light.rotationAngle) - Number(master.rotationAngle)) % 360;
        if (rotDelta > 180) rotDelta = 360 - rotDelta;
        if (rotDelta > policy.maxRotationDeltaFlatDeg) {
          return {
            isCompatible: false,
            reasons: ['Field rotator angle shifted by ' + rotDelta.toFixed(1) + '° (Max allowed: ' + policy.maxRotationDeltaFlatDeg + '°). Dust donuts will fail to align.'],
            warnings: [],
            score: 0
          };
        }
      }
    }

    reasons.push('Flat match on Filter (' + (light.filterName || 'L') + '), Binning and Optical Epoch.');
    return {
      isCompatible: true,
      reasons: reasons,
      warnings: warnings,
      score: 1.0
    };
  }

  // --- 3. Evaluator: Master Bias Compatibility ---
  function evaluateMasterBias(light, master, policy) {
    policy = Object.assign({}, DEFAULT_POLICY, policy || {});
    var reasons = [];
    var warnings = [];

    var lightCam = light.cameraModel || light.model || 'Unknown';
    var biasCam = master.cameraModel || master.model || 'Unknown';
    if (policy.requireExactCamera && lightCam !== biasCam) {
      return { isCompatible: false, reasons: ['Camera mismatch'], warnings: [], score: 0 };
    }

    if (policy.requireExactGain && Number(light.gain) !== Number(master.gain)) {
      return { isCompatible: false, reasons: ['Gain mismatch for bias'], warnings: [], score: 0 };
    }

    if (policy.requireExactOffset && Number(light.offset) !== Number(master.offset)) {
      return { isCompatible: false, reasons: ['Offset mismatch for bias'], warnings: [], score: 0 };
    }

    var lBinX = light.binningX || 1, lBinY = light.binningY || 1;
    var bBinX = master.binningX || 1, bBinY = master.binningY || 1;
    if (policy.requireExactBinning && (lBinX !== bBinX || lBinY !== bBinY)) {
      return { isCompatible: false, reasons: ['Binning mismatch for bias'], warnings: [], score: 0 };
    }

    return { isCompatible: true, reasons: ['Bias matches Camera, Gain, Offset, Binning'], warnings: warnings, score: 1.0 };
  }

  // --- 4. Session Coverage & Gap Analysis ---
  function analyzeSessionCoverage(lights, vaultMasters, policy) {
    lights = lights || [];
    vaultMasters = vaultMasters || [];
    policy = policy || DEFAULT_POLICY;

    var darkMasters = vaultMasters.filter(function (m) { return (m.frameType || '').toLowerCase() === 'dark'; });
    var flatMasters = vaultMasters.filter(function (m) { return (m.frameType || '').toLowerCase() === 'flat'; });
    var biasMasters = vaultMasters.filter(function (m) { return (m.frameType || '').toLowerCase() === 'bias'; });

    var totalLights = lights.length;
    var coveredLights = [];
    var missingLights = [];
    var missingRequirementsMap = {};

    var targetStats = {};
    var filterStats = {};

    for (var i = 0; i < lights.length; i++) {
      var light = lights[i];
      var target = light.target || 'Unknown Target';
      var filter = (light.filterName || 'Luminance').toUpperCase();

      if (!targetStats[target]) targetStats[target] = { total: 0, covered: 0 };
      if (!filterStats[filter]) filterStats[filter] = { total: 0, covered: 0 };
      targetStats[target].total++;
      filterStats[filter].total++;

      // Check Dark
      var darkMatches = darkMasters.filter(function (d) {
        return evaluateMasterDark(light, d, policy).isCompatible;
      });

      // Check Flat
      var flatMatches = flatMasters.filter(function (f) {
        return evaluateMasterFlat(light, f, policy).isCompatible;
      });

      // Check Bias
      var biasMatches = biasMasters.filter(function (b) {
        return evaluateMasterBias(light, b, policy).isCompatible;
      });

      var darkCovered = darkMatches.length > 0;
      var flatCovered = flatMatches.length > 0;
      var biasCovered = biasMatches.length > 0;

      var isFullyCovered = darkCovered && flatCovered;

      if (isFullyCovered) {
        coveredLights.push({
          light: light,
          darkMaster: darkMatches[0],
          flatMaster: flatMatches[0],
          biasMaster: biasMatches[0] || null
        });
        targetStats[target].covered++;
        filterStats[filter].covered++;
      } else {
        var missingTypes = [];
        if (!darkCovered) {
          missingTypes.push('Dark');
          var dExpLabel = light.exposure !== undefined ? light.exposure + 's' : 'UNKNOWN';
          var dTempLabel = light.temperatureActual !== undefined ? light.temperatureActual + '°C' : 'UNKNOWN';
          var dGainLabel = light.gain !== undefined ? light.gain : 'UNKNOWN';
          var dKey = 'DARK: ' + dExpLabel + ' / ' + dTempLabel + ' / Gain ' + dGainLabel;
          if (!missingRequirementsMap[dKey]) missingRequirementsMap[dKey] = { type: 'Dark', count: 0, desc: dKey };
          missingRequirementsMap[dKey].count++;
        }
        if (!flatCovered) {
          missingTypes.push('Flat');
          var fKey = 'FLAT: Filter ' + filter + ' / Epoch #' + (light.opticalEpoch || 1);
          if (!missingRequirementsMap[fKey]) missingRequirementsMap[fKey] = { type: 'Flat', count: 0, desc: fKey };
          missingRequirementsMap[fKey].count++;
        }

        missingLights.push({
          light: light,
          missingTypes: missingTypes,
          darkCovered: darkCovered,
          flatCovered: flatCovered,
          biasCovered: biasCovered
        });
      }
    }

    var acquisitionPlan = [];
    for (var k in missingRequirementsMap) {
      var req = missingRequirementsMap[k];
      acquisitionPlan.push({
        requirement: req.desc,
        frameType: req.type,
        affectedFramesCount: req.count,
        urgency: req.type === 'Dark' ? 'HIGH' : 'CRITICAL'
      });
    }

    // Sort plan by affected count desc
    acquisitionPlan.sort(function (a, b) {
      return b.affectedFramesCount - a.affectedFramesCount;
    });

    return {
      valid: true,
      totalLights: totalLights,
      fullyCoveredCount: coveredLights.length,
      missingCount: missingLights.length,
      coveragePercent: totalLights > 0 ? (coveredLights.length / totalLights) * 100 : 0,
      coveredLights: coveredLights,
      missingLights: missingLights,
      acquisitionPlan: acquisitionPlan,
      targetStats: targetStats,
      filterStats: filterStats
    };
  }

  // --- 5. Mathematical Calibration & Residual Noise Simulator ---
  function simulateCalibrationMath(lightParams, darkParams, flatParams, errors) {
    lightParams = lightParams || {};
    darkParams = darkParams || {};
    flatParams = flatParams || {};
    errors = errors || {};

    var expTime = Number(lightParams.exposure || 300);
    var tLight = Number(lightParams.temperature || -10);
    var tDark = Number(darkParams.temperature !== undefined ? darkParams.temperature : tLight);
    var gainMismatch = Boolean(errors.gainMismatch);
    var epochRotationMismatch = Boolean(errors.epochRotationMismatch);

    // Dark current doubling rate: approximately doubles every 6.5 °C
    var darkRateBase = 0.005; // e-/pixel/sec at -10 C
    var lightDarkRate = darkRateBase * Math.pow(2, (tLight - (-10)) / 6.5);
    var masterDarkRate = darkRateBase * Math.pow(2, (tDark - (-10)) / 6.5);

    var trueDarkSignal = lightDarkRate * expTime;
    var subDarkSignal = masterDarkRate * expTime;

    if (gainMismatch) {
      // Gain mismatch creates wrong e-/ADU scaling
      subDarkSignal *= 1.45;
    }

    var darkResidual = trueDarkSignal - subDarkSignal; // Ideal is 0

    // Thermal noise variance
    var readNoise = 1.4; // e- RMS
    var skyBackground = 12.0; // e- from light pollution
    var totalVariance = skyBackground + trueDarkSignal + readNoise * readNoise;
    var snrImprovementFactor = Math.sqrt(expTime / 300.0);

    // Vignetting & Flat correction
    var vignettingCenter = 1.0;
    var vignettingCorner = 0.68; // 32% optical drop at edges
    var flatCorrectionRatio = 1.0;

    if (epochRotationMismatch) {
      // Dust donuts and vignetting rotated by 15 deg -> fails to divide out
      flatCorrectionRatio = 0.74; // Leave 26% residual dust & vignetting ring
    }

    var qualityScore = 100;
    var issues = [];

    if (Math.abs(tLight - tDark) > 1.0) {
      var dResAbs = Math.abs(darkResidual);
      var tempPenalty = Math.min(45, Math.abs(tLight - tDark) * 5 + dResAbs * 15);
      qualityScore -= tempPenalty;
      issues.push('Dark current under/over-subtraction due to ΔT = ' + Math.abs(tLight - tDark).toFixed(1) + '°C (Residual: ' + darkResidual.toFixed(2) + ' e-)');
    }

    if (gainMismatch) {
      qualityScore -= 30;
      issues.push('Gain scaling mismatch corrupts pedestal offset & hot pixel subtraction.');
    }

    if (epochRotationMismatch) {
      qualityScore -= 40;
      issues.push('Dust donut inverted rings & asymmetrical field vignetting remaining after division.');
    }

    qualityScore = Math.max(5, Math.min(100, qualityScore));

    return {
      valid: true,
      expTime: expTime,
      tLight: tLight,
      tDark: tDark,
      lightDarkRate: lightDarkRate,
      masterDarkRate: masterDarkRate,
      trueDarkSignal: trueDarkSignal,
      subDarkSignal: subDarkSignal,
      darkResidualElectrons: darkResidual,
      vignettingCenter: vignettingCenter,
      vignettingCorner: vignettingCorner,
      flatCorrectionRatio: flatCorrectionRatio,
      qualityScore: qualityScore,
      issues: issues
    };
  }

  // --- 6. Mock Sessions & Presets ---
  function getPresetSession(presetKey) {
    if (presetKey === 'm31_partial') {
      // 184 Lights total (M31 Andromeda session): 173 covered, 11 missing 300s @ -10°C / Gain 100 darks
      var lights1 = [];
      // 173 lights with 180s @ -10°C (Covered)
      for (var i = 0; i < 173; i++) {
        lights1.push({
          id: 'LIGHT_M31_' + (i + 1),
          target: 'M31 Andromeda',
          cameraModel: 'ASI2600MM Pro',
          exposure: 180,
          temperatureActual: -10.0,
          gain: 100,
          offset: 50,
          binningX: 1,
          binningY: 1,
          filterName: i % 2 === 0 ? 'L' : 'Ha',
          opticalEpoch: 1,
          rotationAngle: 45.2
        });
      }
      // 11 lights with 300s @ -10°C (Missing dark in vault)
      for (var j = 0; j < 11; j++) {
        lights1.push({
          id: 'LIGHT_M31_LONG_' + (j + 1),
          target: 'M31 Andromeda',
          cameraModel: 'ASI2600MM Pro',
          exposure: 300,
          temperatureActual: -10.0,
          gain: 100,
          offset: 50,
          binningX: 1,
          binningY: 1,
          filterName: 'Ha',
          opticalEpoch: 1,
          rotationAngle: 45.2
        });
      }

      var masters1 = [
        {
          id: 'MDARK_180S_M10C',
          frameType: 'dark',
          cameraModel: 'ASI2600MM Pro',
          exposure: 180,
          temperatureActual: -10.1,
          gain: 100,
          offset: 50,
          binningX: 1,
          binningY: 1
        },
        {
          id: 'MFLAT_L_EP1',
          frameType: 'flat',
          cameraModel: 'ASI2600MM Pro',
          filterName: 'L',
          opticalEpoch: 1,
          rotationAngle: 45.0,
          binningX: 1,
          binningY: 1
        },
        {
          id: 'MFLAT_HA_EP1',
          frameType: 'flat',
          cameraModel: 'ASI2600MM Pro',
          filterName: 'Ha',
          opticalEpoch: 1,
          rotationAngle: 45.0,
          binningX: 1,
          binningY: 1
        },
        {
          id: 'MBIAS_G100',
          frameType: 'bias',
          cameraModel: 'ASI2600MM Pro',
          exposure: 0.000032,
          gain: 100,
          offset: 50,
          binningX: 1,
          binningY: 1
        }
      ];

      return {
        name: 'M31 Deep Field Session (Partial Dark Coverage)',
        lights: lights1,
        vaultMasters: masters1
      };
    } else if (presetKey === 'rosette_epoch_rotator') {
      // 120 lights: Rotator was adjusted midway (Epoch #2)
      var lights2 = [];
      for (var r = 0; r < 60; r++) {
        lights2.push({
          id: 'LIGHT_ROSETTE_E1_' + (r + 1),
          target: 'NGC 2237 Rosette',
          cameraModel: 'ASI2600MM Pro',
          exposure: 300,
          temperatureActual: -10.0,
          gain: 100,
          offset: 50,
          filterName: 'OIII',
          opticalEpoch: 1,
          rotationAngle: 0.0
        });
      }
      for (var r2 = 0; r2 < 60; r2++) {
        lights2.push({
          id: 'LIGHT_ROSETTE_E2_' + (r2 + 1),
          target: 'NGC 2237 Rosette',
          cameraModel: 'ASI2600MM Pro',
          exposure: 300,
          temperatureActual: -10.0,
          gain: 100,
          offset: 50,
          filterName: 'OIII',
          opticalEpoch: 2, // Rotated!
          rotationAngle: 90.0
        });
      }

      var masters2 = [
        {
          id: 'MDARK_300S_M10C',
          frameType: 'dark',
          cameraModel: 'ASI2600MM Pro',
          exposure: 300,
          temperatureActual: -10.0,
          gain: 100,
          offset: 50
        },
        {
          id: 'MFLAT_OIII_EP1',
          frameType: 'flat',
          cameraModel: 'ASI2600MM Pro',
          filterName: 'OIII',
          opticalEpoch: 1,
          rotationAngle: 0.0
        }
      ];

      return {
        name: 'Rosette Nebula (Rotator Adjustment / Optical Epoch Split)',
        lights: lights2,
        vaultMasters: masters2
      };
    } else {
      // 100% Fully Calibrated Baseline
      var lights3 = [];
      for (var c = 0; c < 60; c++) {
        lights3.push({
          id: 'LIGHT_M42_' + (c + 1),
          target: 'M42 Orion Nebula',
          cameraModel: 'ASI2600MM Pro',
          exposure: 120,
          temperatureActual: -10.0,
          gain: 100,
          offset: 50,
          filterName: 'Ha',
          opticalEpoch: 1,
          rotationAngle: 12.0
        });
      }
      var masters3 = [
        {
          id: 'MDARK_120S_M10C',
          frameType: 'dark',
          cameraModel: 'ASI2600MM Pro',
          exposure: 120,
          temperatureActual: -10.0,
          gain: 100,
          offset: 50
        },
        {
          id: 'MFLAT_HA_EP1',
          frameType: 'flat',
          cameraModel: 'ASI2600MM Pro',
          filterName: 'Ha',
          opticalEpoch: 1,
          rotationAngle: 12.0
        }
      ];
      return {
        name: 'M42 Orion (100% Fully Covered)',
        lights: lights3,
        vaultMasters: masters3
      };
    }
  }

  // --- 7. Deterministic Lockfile Generator ---
  function generateSessionLockfile(coverageResult, sessionName) {
    sessionName = sessionName || 'Astrophotography Session';
    var dateIso = new Date().toISOString();

    var yamlLines = [
      '# Calibration Vault Session Lockfile (v2.0.0)',
      '# Generated: ' + dateIso,
      '# Reproducible Astrophotographic Calibration Manifest',
      '',
      'session:',
      '  name: "' + sessionName + '"',
      '  total_lights: ' + coverageResult.totalLights,
      '  fully_covered: ' + coverageResult.fullyCoveredCount,
      '  missing_calibration: ' + coverageResult.missingCount,
      '  coverage_percentage: ' + coverageResult.coveragePercent.toFixed(1) + '%',
      '',
      'masters_applied:'
    ];

    var mastersUsed = {};
    coverageResult.coveredLights.forEach(function (c) {
      if (c.darkMaster) mastersUsed[c.darkMaster.id] = c.darkMaster;
      if (c.flatMaster) mastersUsed[c.flatMaster.id] = c.flatMaster;
      if (c.biasMaster) mastersUsed[c.biasMaster.id] = c.biasMaster;
    });

    for (var mId in mastersUsed) {
      var m = mastersUsed[mId];
      yamlLines.push('  - id: "' + m.id + '"');
      yamlLines.push('    type: ' + m.frameType);
      yamlLines.push('    camera: "' + (m.cameraModel || 'Unknown') + '"');
      if (m.exposure) yamlLines.push('    exposure: ' + m.exposure + 's');
      if (m.temperatureActual !== undefined) yamlLines.push('    temp: ' + m.temperatureActual + 'C');
      if (m.filterName) yamlLines.push('    filter: ' + m.filterName);
      if (m.opticalEpoch) yamlLines.push('    epoch: ' + m.opticalEpoch);
    }

    yamlLines.push('');
    yamlLines.push('missing_acquisition_plan:');
    if (coverageResult.acquisitionPlan.length === 0) {
      yamlLines.push('  [] # All lights fully covered');
    } else {
      coverageResult.acquisitionPlan.forEach(function (plan) {
        yamlLines.push('  - requirement: "' + plan.requirement + '"');
        yamlLines.push('    affected_frames: ' + plan.affectedFramesCount);
        yamlLines.push('    urgency: ' + plan.urgency);
      });
    }

    return yamlLines.join('\n');
  }

  return {
    DEFAULT_POLICY: DEFAULT_POLICY,
    evaluateMasterDark: evaluateMasterDark,
    evaluateMasterFlat: evaluateMasterFlat,
    evaluateMasterBias: evaluateMasterBias,
    analyzeSessionCoverage: analyzeSessionCoverage,
    simulateCalibrationMath: simulateCalibrationMath,
    getPresetSession: getPresetSession,
    generateSessionLockfile: generateSessionLockfile
  };
});
