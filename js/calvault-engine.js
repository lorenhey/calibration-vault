/**
 * calvault-engine.js - Motor de calibration-vault / Astronomical Calibration Vault Engine v0.6.0
 * Motor determinístico de calibración astronómica en JavaScript puro, 100% offline.
 * Pure JavaScript, offline-capable, deterministic astronomical calibration engine.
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
    var isEs = Boolean(policy && policy.lang === 'es');
    policy = Object.assign({}, DEFAULT_POLICY, policy || {});
    var reasons = [];
    var warnings = [];

    if (!light || !master) {
      return {
        isCompatible: false,
        reasons: [isEs ? 'Falta metadata del frame light o del master' : 'Missing light or master metadata'],
        warnings: [],
        score: 0
      };
    }

    // Camera Model
    var lightCam = light.cameraModel || light.model || (isEs ? 'Desconocida' : 'Unknown');
    var darkCam = master.cameraModel || master.model || (isEs ? 'Desconocida' : 'Unknown');
    if (policy.requireExactCamera && lightCam !== darkCam) {
      return {
        isCompatible: false,
        reasons: [
          isEs
            ? 'Discrepancia de modelo de cámara: el light usa ' + lightCam + ', el dark usa ' + darkCam
            : 'Camera model mismatch: Light has ' + lightCam + ', Dark has ' + darkCam
        ],
        warnings: [],
        score: 0
      };
    }

    // Gain
    if (policy.requireExactGain && light.gain !== undefined && master.gain !== undefined) {
      if (Number(light.gain) !== Number(master.gain)) {
        return {
          isCompatible: false,
          reasons: [
            isEs
              ? 'Discrepancia de ganancia: el light tiene Ganancia ' + light.gain + ', el dark tiene Ganancia ' + master.gain
              : 'Gain mismatch: Light is Gain ' + light.gain + ', Dark is Gain ' + master.gain
          ],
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
          reasons: [
            isEs
              ? 'Discrepancia de offset: el light tiene Offset ' + light.offset + ', el dark tiene Offset ' + master.offset
              : 'Offset mismatch: Light is Offset ' + light.offset + ', Dark is Offset ' + master.offset
          ],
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
        reasons: [
          isEs
            ? 'Discrepancia de binning: el light es ' + lBinX + 'x' + lBinY + ', el dark es ' + dBinX + 'x' + dBinY
            : 'Binning mismatch: Light is ' + lBinX + 'x' + lBinY + ', Dark is ' + dBinX + 'x' + dBinY
        ],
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
          reasons: [
            isEs
              ? 'Discrepancia de exposición: el light es de ' + lExp + 's, el dark es de ' + dExp + 's (escalar darks CMOS introduce artefactos de amp glow)'
              : 'Exposure mismatch: Light is ' + lExp + 's, Dark is ' + dExp + 's (Scaling CMOS darks introduces amp glow artifacts)'
          ],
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
          reasons: [
            isEs
              ? 'La diferencia térmica (' + deltaT.toFixed(1) + '°C) supera el límite de política de ' + policy.maxTempDeltaDarkC + '°C (Light: ' + lTemp.toFixed(1) + '°C, Dark: ' + dTemp.toFixed(1) + '°C)'
              : 'Temperature delta (' + deltaT.toFixed(1) + '°C) exceeds policy limit of ' + policy.maxTempDeltaDarkC + '°C (Light: ' + lTemp.toFixed(1) + '°C, Dark: ' + dTemp.toFixed(1) + '°C)'
          ],
          warnings: [],
          score: 0
        };
      } else if (deltaT > 0.05) {
        warnings.push(
          isEs
            ? 'Existe una diferencia térmica de ' + deltaT.toFixed(1) + '°C dentro del umbral permitido.'
            : 'Temperature delta of ' + deltaT.toFixed(1) + '°C exists within allowed threshold.'
        );
      }
    } else {
      warnings.push(
        isEs
          ? 'Falta la lectura real de temperatura del sensor; no es posible verificar estrictamente el equilibrio térmico del dark.'
          : 'Missing actual sensor temperature reading; cannot strictly verify dark thermal equilibrium.'
      );
    }

    reasons.push(
      isEs
        ? 'Coincidencia exacta en cámara, ganancia, offset, binning, exposición (' + light.exposure + 's) y temperatura (ΔT ≤ ' + policy.maxTempDeltaDarkC + '°C).'
        : 'Exact match on Camera, Gain, Offset, Binning, Exposure (' + light.exposure + 's) and Temperature (ΔT ≤ ' + policy.maxTempDeltaDarkC + '°C).'
    );
    return {
      isCompatible: true,
      reasons: reasons,
      warnings: warnings,
      score: 1.0 - (lTemp !== null && dTemp !== null ? Math.abs(lTemp - dTemp) * 0.05 : 0.1)
    };
  }

  // --- 2. Evaluator: Master Flat Compatibility ---
  function evaluateMasterFlat(light, master, policy) {
    var isEs = Boolean(policy && policy.lang === 'es');
    policy = Object.assign({}, DEFAULT_POLICY, policy || {});
    var reasons = [];
    var warnings = [];

    if (!light || !master) {
      return {
        isCompatible: false,
        reasons: [isEs ? 'Falta metadata del frame light o del master' : 'Missing light or master metadata'],
        warnings: [],
        score: 0
      };
    }

    // Camera Model
    var lightCam = light.cameraModel || light.model || (isEs ? 'Desconocida' : 'Unknown');
    var flatCam = master.cameraModel || master.model || (isEs ? 'Desconocida' : 'Unknown');
    if (policy.requireExactCamera && lightCam !== flatCam) {
      return {
        isCompatible: false,
        reasons: [isEs ? 'Discrepancia de cámara' : 'Camera mismatch'],
        warnings: [],
        score: 0
      };
    }

    // Filter
    if (policy.requireExactFilterForFlat) {
      var lFilt = (light.filterName || 'Luminance').toUpperCase();
      var fFilt = (master.filterName || 'Luminance').toUpperCase();
      if (lFilt !== fFilt) {
        return {
          isCompatible: false,
          reasons: [
            isEs
              ? 'Discrepancia de filtro: el light usa ' + lFilt + ', el flat usa ' + fFilt + ' (difieren las geometrías de polvo y el índice de refracción)'
              : 'Filter mismatch: Light uses ' + lFilt + ', Flat uses ' + fFilt + ' (Dust donut geometries and refractive indices differ)'
          ],
          warnings: [],
          score: 0
        };
      }
    }

    // Binning
    var lBinX = light.binningX || 1, lBinY = light.binningY || 1;
    var fBinX = master.binningX || 1, fBinY = master.binningY || 1;
    if (policy.requireExactBinning && (lBinX !== fBinX || lBinY !== fBinY)) {
      return {
        isCompatible: false,
        reasons: [isEs ? 'Discrepancia de binning' : 'Binning mismatch'],
        warnings: [],
        score: 0
      };
    }

    // Optical Epoch & Rotator Angle
    if (policy.requireSameOpticalEpoch) {
      var lEpoch = light.opticalEpoch || 1;
      var fEpoch = master.opticalEpoch || 1;
      if (lEpoch !== fEpoch) {
        return {
          isCompatible: false,
          reasons: [
            isEs
              ? 'Discrepancia de época óptica: el light se capturó en Época #' + lEpoch + ', el flat corresponde a Época #' + fEpoch + ' (el tren óptico fue desarmado, rotado o modificado)'
              : 'Optical Epoch mismatch: Light taken in Epoch #' + lEpoch + ', Flat from Epoch #' + fEpoch + ' (Optical train disassembled, rotated, or modified)'
          ],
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
            reasons: [
              isEs
                ? 'El ángulo del rotador de campo varió ' + rotDelta.toFixed(1) + '° (máximo permitido: ' + policy.maxRotationDeltaFlatDeg + '°). Las motas de polvo no quedarán alineadas.'
                : 'Field rotator angle shifted by ' + rotDelta.toFixed(1) + '° (Max allowed: ' + policy.maxRotationDeltaFlatDeg + '°). Dust donuts will fail to align.'
            ],
            warnings: [],
            score: 0
          };
        }
      }
    }

    reasons.push(
      isEs
        ? 'Coincidencia de flat en filtro (' + (light.filterName || 'L') + '), binning y época óptica.'
        : 'Flat match on Filter (' + (light.filterName || 'L') + '), Binning and Optical Epoch.'
    );
    return {
      isCompatible: true,
      reasons: reasons,
      warnings: warnings,
      score: 1.0
    };
  }

  // --- 3. Evaluator: Master Bias Compatibility ---
  function evaluateMasterBias(light, master, policy) {
    var isEs = Boolean(policy && policy.lang === 'es');
    policy = Object.assign({}, DEFAULT_POLICY, policy || {});
    var warnings = [];

    var lightCam = light.cameraModel || light.model || (isEs ? 'Desconocida' : 'Unknown');
    var biasCam = master.cameraModel || master.model || (isEs ? 'Desconocida' : 'Unknown');
    if (policy.requireExactCamera && lightCam !== biasCam) {
      return {
        isCompatible: false,
        reasons: [isEs ? 'Discrepancia de cámara' : 'Camera mismatch'],
        warnings: [],
        score: 0
      };
    }

    if (policy.requireExactGain && Number(light.gain) !== Number(master.gain)) {
      return {
        isCompatible: false,
        reasons: [isEs ? 'Discrepancia de ganancia para bias' : 'Gain mismatch for bias'],
        warnings: [],
        score: 0
      };
    }

    if (policy.requireExactOffset && Number(light.offset) !== Number(master.offset)) {
      return {
        isCompatible: false,
        reasons: [isEs ? 'Discrepancia de offset para bias' : 'Offset mismatch for bias'],
        warnings: [],
        score: 0
      };
    }

    var lBinX = light.binningX || 1, lBinY = light.binningY || 1;
    var bBinX = master.binningX || 1, bBinY = master.binningY || 1;
    if (policy.requireExactBinning && (lBinX !== bBinX || lBinY !== bBinY)) {
      return {
        isCompatible: false,
        reasons: [isEs ? 'Discrepancia de binning para bias' : 'Binning mismatch for bias'],
        warnings: [],
        score: 0
      };
    }

    return {
      isCompatible: true,
      reasons: [
        isEs
          ? 'El bias coincide en cámara, ganancia, offset y binning.'
          : 'Bias matches Camera, Gain, Offset, Binning'
      ],
      warnings: warnings,
      score: 1.0
    };
  }

  // --- 4. Session Coverage & Gap Analysis ---
  function analyzeSessionCoverage(lights, vaultMasters, policy) {
    lights = lights || [];
    vaultMasters = vaultMasters || [];
    policy = policy || DEFAULT_POLICY;
    var isEs = Boolean(policy && policy.lang === 'es');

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
      var target = light.target || (isEs ? 'Objeto desconocido' : 'Unknown Target');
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
        var unknownLabel = isEs ? 'DESCONOCIDO' : 'UNKNOWN';
        if (!darkCovered) {
          missingTypes.push('Dark');
          var dExpLabel = light.exposure !== undefined ? light.exposure + 's' : unknownLabel;
          var dTempLabel = light.temperatureActual !== undefined ? light.temperatureActual + '°C' : unknownLabel;
          var dGainLabel = light.gain !== undefined ? light.gain : unknownLabel;
          var dKey = 'DARK: ' + dExpLabel + ' / ' + dTempLabel + ' / ' + (isEs ? 'Ganancia ' : 'Gain ') + dGainLabel;
          if (!missingRequirementsMap[dKey]) missingRequirementsMap[dKey] = { type: 'Dark', count: 0, desc: dKey };
          missingRequirementsMap[dKey].count++;
        }
        if (!flatCovered) {
          missingTypes.push('Flat');
          var fKey = 'FLAT: ' + (isEs ? 'Filtro ' : 'Filter ') + filter + ' / ' + (isEs ? 'Época #' : 'Epoch #') + (light.opticalEpoch || 1);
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
    var isEs = Boolean(errors.lang === 'es');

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
      issues.push(
        isEs
          ? 'Sub- o sobre-sustracción de corriente oscura por ΔT = ' + Math.abs(tLight - tDark).toFixed(1) + '°C (residuo: ' + darkResidual.toFixed(2) + ' e-)'
          : 'Dark current under/over-subtraction due to ΔT = ' + Math.abs(tLight - tDark).toFixed(1) + '°C (Residual: ' + darkResidual.toFixed(2) + ' e-)'
      );
    }

    if (gainMismatch) {
      qualityScore -= 30;
      issues.push(
        isEs
          ? 'La discrepancia de escala de ganancia corrompe el pedestal de offset y la sustracción de píxeles calientes.'
          : 'Gain scaling mismatch corrupts pedestal offset & hot pixel subtraction.'
      );
    }

    if (epochRotationMismatch) {
      qualityScore -= 40;
      issues.push(
        isEs
          ? 'Quedan anillos invertidos de polvo y viñeteado asimétrico de campo tras la división.'
          : 'Dust donut inverted rings & asymmetrical field vignetting remaining after division.'
      );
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
  function getPresetSession(presetKey, lang) {
    var isEs = (lang === 'es');

    if (presetKey === 'm31_partial') {
      // 184 Lights total (M31 Andromeda session): 173 covered, 11 missing 300s @ -10°C / Gain 100 darks
      var target1 = isEs ? 'M31 Andrómeda' : 'M31 Andromeda';
      var lights1 = [];
      for (var i = 0; i < 173; i++) {
        lights1.push({
          id: 'LIGHT_M31_' + (i + 1),
          target: target1,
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
      for (var j = 0; j < 11; j++) {
        lights1.push({
          id: 'LIGHT_M31_LONG_' + (j + 1),
          target: target1,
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
        name: isEs
          ? 'Sesión de campo profundo M31 (cobertura parcial de darks)'
          : 'M31 Deep Field Session (Partial Dark Coverage)',
        lights: lights1,
        vaultMasters: masters1
      };
    } else if (presetKey === 'rosette_epoch_rotator') {
      // 120 lights: Rotator was adjusted midway (Epoch #2)
      var target2 = isEs ? 'NGC 2237 Roseta' : 'NGC 2237 Rosette';
      var lights2 = [];
      for (var r = 0; r < 60; r++) {
        lights2.push({
          id: 'LIGHT_ROSETTE_E1_' + (r + 1),
          target: target2,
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
          target: target2,
          cameraModel: 'ASI2600MM Pro',
          exposure: 300,
          temperatureActual: -10.0,
          gain: 100,
          offset: 50,
          filterName: 'OIII',
          opticalEpoch: 2,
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
        name: isEs
          ? 'Nebulosa Roseta (ajuste de rotador / cambio de época óptica)'
          : 'Rosette Nebula (Rotator Adjustment / Optical Epoch Split)',
        lights: lights2,
        vaultMasters: masters2
      };
    } else {
      // 100% Fully Calibrated Baseline
      var target3 = isEs ? 'M42 Nebulosa de Orión' : 'M42 Orion Nebula';
      var lights3 = [];
      for (var c = 0; c < 60; c++) {
        lights3.push({
          id: 'LIGHT_M42_' + (c + 1),
          target: target3,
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
        name: isEs ? 'M42 Orión (100% cubierta)' : 'M42 Orion (100% Fully Covered)',
        lights: lights3,
        vaultMasters: masters3
      };
    }
  }

  // --- 7. Deterministic Lockfile Generator ---
  function generateSessionLockfile(coverageResult, sessionName, lang) {
    var isEs = (lang === 'es');
    sessionName = sessionName || (isEs ? 'Sesión astrofotográfica' : 'Astrophotography Session');
    var dateIso = new Date().toISOString();

    var yamlLines = [
      isEs ? '# Lockfile de sesión de calibration-vault (v0.6.0)' : '# Calibration Vault Session Lockfile (v0.6.0)',
      (isEs ? '# Generado: ' : '# Generated: ') + dateIso,
      isEs ? '# Manifiesto reproducible de calibración astrofotográfica' : '# Reproducible Astrophotographic Calibration Manifest',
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
      yamlLines.push(isEs ? '  [] # Todos los lights tienen cobertura completa' : '  [] # All lights fully covered');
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
