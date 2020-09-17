/**
 * app.js - Calibration Vault Static Interface Controller
 * Author: Loren (lorenhey)
 * License: CC0 1.0 Universal (Public Domain)
 */

document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  var engine = window.CalVaultEngine;
  if (!engine) {
    console.error('CalVaultEngine is not loaded.');
    return;
  }

  var THEME_STORAGE_KEY = 'calvault-theme';

  var state = {
    activeSection: 'coverage',
    activePresetKey: 'm31_partial',
    selectedGroupIndex: 0,
    session: null,
    policy: Object.assign({}, engine.DEFAULT_POLICY),
    coverage: null,
    lightGroups: [],
    model: {
      exposure: 300,
      tLight: -10.0,
      tDark: -10.0,
      gainMismatch: false,
      epochRotationMismatch: false
    }
  };

  // --- Utilities ---
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatExposure(val) {
    if (val === undefined || val === null) return '\u2014';
    var num = Number(val);
    if (num < 0.01) return num.toFixed(6) + ' s';
    if (Number.isInteger(num)) return num + ' s';
    return num.toFixed(1) + ' s';
  }

  function formatTemp(val) {
    if (val === undefined || val === null) return '\u2014';
    return Number(val).toFixed(1) + ' \u00B0C';
  }

  function formatRotation(val) {
    if (val === undefined || val === null) return '\u2014';
    return Number(val).toFixed(1) + '\u00B0';
  }

  function formatBinning(obj) {
    var bx = obj.binningX || 1;
    var by = obj.binningY || 1;
    return bx + '\u00D7' + by;
  }

  // --- Theme Switcher (System / Dark / Light) ---
  var themeButtons = document.querySelectorAll('.theme-btn');

  function getSavedTheme() {
    try {
      var saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light' || saved === 'system') {
        return saved;
      }
    } catch (e) {
      // ignore storage errors
    }
    return 'system';
  }

  function applyTheme(choice, persist) {
    if (choice !== 'dark' && choice !== 'light' && choice !== 'system') {
      choice = 'system';
    }
    document.documentElement.setAttribute('data-theme', choice);

    themeButtons.forEach(function (btn) {
      var isSelected = btn.getAttribute('data-theme-choice') === choice;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, choice);
      } catch (e) {
        // ignore storage errors
      }
    }
  }

  themeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyTheme(btn.getAttribute('data-theme-choice'), true);
    });
  });

  applyTheme(getSavedTheme(), false);

  // --- Section Navigation ---
  var navButtons = document.querySelectorAll('.nav-link');
  var viewPanes = document.querySelectorAll('.view-pane');
  var validSections = ['coverage', 'explanations', 'masters', 'policy', 'tolerance', 'lockfile', 'cli'];

  function activateSection(sectionId, updateHash) {
    if (validSections.indexOf(sectionId) === -1) {
      sectionId = 'coverage';
    }
    state.activeSection = sectionId;

    navButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-section') === sectionId;
      btn.classList.toggle('active', active);
      if (active) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    viewPanes.forEach(function (pane) {
      pane.classList.toggle('active', pane.id === 'pane-' + sectionId);
    });

    if (updateHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', '#' + sectionId);
    }
  }

  navButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activateSection(btn.getAttribute('data-section'), true);
    });
  });

  document.querySelectorAll('[data-jump]').forEach(function (el) {
    el.addEventListener('click', function () {
      activateSection(el.getAttribute('data-jump'), true);
    });
  });

  window.addEventListener('hashchange', function () {
    var hash = window.location.hash.replace('#', '');
    if (validSections.indexOf(hash) !== -1) {
      activateSection(hash, false);
    }
  });

  // --- Group Lights by Physical Acquisition Signature ---
  function groupSessionLights(lights) {
    var map = {};
    var groups = [];

    lights.forEach(function (light) {
      var key = [
        light.target || 'Unknown',
        light.cameraModel || 'Unknown',
        (light.filterName || 'L').toUpperCase(),
        light.exposure !== undefined ? light.exposure : 'UNK',
        light.temperatureActual !== undefined ? light.temperatureActual : 'UNK',
        light.gain !== undefined ? light.gain : 'UNK',
        light.offset !== undefined ? light.offset : 'UNK',
        formatBinning(light),
        light.opticalEpoch || 1,
        light.rotationAngle !== undefined ? light.rotationAngle : 'UNK'
      ].join('|');

      if (!map[key]) {
        map[key] = {
          key: key,
          sample: light,
          count: 0
        };
        groups.push(map[key]);
      }
      map[key].count++;
    });

    return groups;
  }

  function findMatchingMastersForLight(light, vaultMasters, policy) {
    var darks = vaultMasters.filter(function (m) {
      return (m.frameType || '').toLowerCase() === 'dark' &&
        engine.evaluateMasterDark(light, m, policy).isCompatible;
    });
    var flats = vaultMasters.filter(function (m) {
      return (m.frameType || '').toLowerCase() === 'flat' &&
        engine.evaluateMasterFlat(light, m, policy).isCompatible;
    });
    var biases = vaultMasters.filter(function (m) {
      return (m.frameType || '').toLowerCase() === 'bias' &&
        engine.evaluateMasterBias(light, m, policy).isCompatible;
    });

    return {
      dark: darks.length > 0 ? darks[0] : null,
      flat: flats.length > 0 ? flats[0] : null,
      bias: biases.length > 0 ? biases[0] : null
    };
  }

  function buildPolicySummaryText(policy) {
    var parts = [];
    if (policy.requireExactCamera) parts.push('camera');
    if (policy.requireExactGain) parts.push('gain');
    if (policy.requireExactOffset) parts.push('offset');
    if (policy.requireExactBinning) parts.push('binning');
    if (policy.requireExactExposureForDark) parts.push('dark exposure');
    if (policy.requireSameOpticalEpoch) parts.push('optical epoch');

    var exactStr = parts.length > 0 ? 'exact ' + parts.join(', ') : 'no exact constraints';
    return exactStr + '; dark \u0394T \u2264 ' + policy.maxTempDeltaDarkC.toFixed(1) + ' \u00B0C; flat rotation \u2264 ' + policy.maxRotationDeltaFlatDeg.toFixed(1) + '\u00B0.';
  }

  function actionRecommendationForPlan(planItem) {
    var isFlat = planItem.frameType === 'Flat' || (planItem.requirement && planItem.requirement.indexOf('FLAT:') === 0);
    if (isFlat) {
      return 'Acquire flat frames with the active filter and current optical train/rotator orientation; do not reuse flats from earlier epochs.';
    }
    return 'Acquire dark frames matching camera, gain, offset, binning, exposure, and temperature setpoint before stacking.';
  }

  // --- Session & Coverage Rendering ---
  var selectSessionPreset = document.getElementById('select-session-preset');
  var selectLightGroup = document.getElementById('select-light-group');

  function loadSessionPreset(key) {
    state.activePresetKey = key;
    state.session = engine.getPresetSession(key);
    state.lightGroups = groupSessionLights(state.session.lights || []);
    state.selectedGroupIndex = 0;

    var descEl = document.getElementById('lbl-session-desc');
    if (descEl) descEl.textContent = state.session.name;

    populateLightGroupSelector();
    recalculateAll();
  }

  function populateLightGroupSelector() {
    if (!selectLightGroup) return;
    selectLightGroup.innerHTML = state.lightGroups.map(function (grp, idx) {
      var l = grp.sample;
      var label = (l.target || 'Unknown') + ' \u2014 ' +
        formatExposure(l.exposure) + ', ' +
        formatTemp(l.temperatureActual) + ', Gain ' +
        (l.gain !== undefined ? l.gain : 'UNKNOWN') + ', Filter ' +
        (l.filterName || 'L') + ', Epoch #' + (l.opticalEpoch || 1) +
        ' (' + grp.count + ' lights)';
      return '<option value="' + idx + '">' + escapeHtml(label) + '</option>';
    }).join('');
    selectLightGroup.value = String(state.selectedGroupIndex);
  }

  function recalculateAll() {
    if (!state.session) return;

    state.coverage = engine.analyzeSessionCoverage(
      state.session.lights,
      state.session.vaultMasters,
      state.policy
    );

    renderSidebarTally();
    renderCoverageView();
    renderExplanationsView();
    renderMastersTable();
    renderLockfileView();
  }

  function renderSidebarTally() {
    var cov = state.coverage;
    document.getElementById('lbl-total-lights').textContent = cov.totalLights;
    document.getElementById('lbl-covered-lights').textContent = cov.fullyCoveredCount;

    var missingEl = document.getElementById('lbl-missing-lights');
    missingEl.textContent = cov.missingCount;
    missingEl.className = 'mono ' + (cov.missingCount > 0 ? 'status-err' : 'status-ok');

    document.getElementById('lbl-coverage-pct').textContent = cov.coveragePercent.toFixed(1) + '%';
    document.getElementById('lbl-policy-deltat').textContent = state.policy.maxTempDeltaDarkC.toFixed(1) + ' \u00B0C';

    var statusLine = document.getElementById('session-status-line');
    if (cov.missingCount === 0) {
      statusLine.className = 'tally-state status-ok';
      statusLine.textContent = 'STATUS: ALL LIGHTS COVERED';
    } else {
      statusLine.className = 'tally-state status-err';
      statusLine.textContent = 'STATUS: ' + cov.missingCount + ' LIGHTS UNCOVERED';
    }

    var policySummaryText = buildPolicySummaryText(state.policy);
    var summaryEl = document.getElementById('lbl-policy-summary');
    if (summaryEl) summaryEl.textContent = policySummaryText;

    var impactEl = document.getElementById('lbl-policy-impact');
    if (impactEl) {
      impactEl.textContent = 'Current session impact: ' + cov.fullyCoveredCount + ' / ' + cov.totalLights +
        ' lights covered (' + cov.coveragePercent.toFixed(1) + '%), ' + cov.missingCount + ' missing.';
    }
  }

  function renderCoverageView() {
    var groupsBody = document.getElementById('coverage-groups-body');
    if (groupsBody) {
      groupsBody.innerHTML = state.lightGroups.map(function (grp, idx) {
        var l = grp.sample;
        var matched = findMatchingMastersForLight(l, state.session.vaultMasters, state.policy);
        var darkCell = matched.dark
          ? '<span class="mono">' + escapeHtml(matched.dark.id) + '</span>'
          : '<span class="tag-code status-err">MISSING</span>';
        var flatCell = matched.flat
          ? '<span class="mono">' + escapeHtml(matched.flat.id) + '</span>'
          : '<span class="tag-code status-err">MISSING</span>';

        var statusHtml;
        if (matched.dark && matched.flat) {
          statusHtml = '<span class="tag-code status-ok">COVERED</span>';
        } else if (!matched.dark && !matched.flat) {
          statusHtml = '<span class="tag-code status-err">NO DARK / FLAT</span>';
        } else if (!matched.dark) {
          statusHtml = '<span class="tag-code status-err">MISSING DARK</span>';
        } else {
          statusHtml = '<span class="tag-code status-err">MISSING FLAT</span>';
        }

        return '<tr>' +
          '<td>' + escapeHtml(l.target || 'Unknown') + '</td>' +
          '<td class="mono">' + escapeHtml((l.filterName || 'L').toUpperCase()) + '</td>' +
          '<td class="num mono">' + escapeHtml(formatExposure(l.exposure)) + '</td>' +
          '<td class="num mono">' + escapeHtml(formatTemp(l.temperatureActual)) + '</td>' +
          '<td class="num mono">#' + escapeHtml(l.opticalEpoch || 1) + ' / ' + escapeHtml(formatRotation(l.rotationAngle)) + '</td>' +
          '<td class="num mono">' + grp.count + '</td>' +
          '<td class="nowrap">' + darkCell + '</td>' +
          '<td class="nowrap">' + flatCell + '</td>' +
          '<td class="nowrap">' + statusHtml + '</td>' +
          '<td class="nowrap"><button type="button" class="link-btn btn-inspect-group" data-group-index="' + idx + '">Why?</button></td>' +
          '</tr>';
      }).join('');

      groupsBody.querySelectorAll('.btn-inspect-group').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.selectedGroupIndex = parseInt(btn.getAttribute('data-group-index'), 10) || 0;
          if (selectLightGroup) selectLightGroup.value = String(state.selectedGroupIndex);
          renderExplanationsView();
          activateSection('explanations', true);
        });
      });
    }

    var planTbody = document.getElementById('plan-table-body');
    if (planTbody) {
      var plan = state.coverage.acquisitionPlan;
      if (plan.length === 0) {
        planTbody.innerHTML = '<tr><td colspan="5" class="status-ok">No acquisition required. All ' +
          state.coverage.totalLights + ' light frames have compatible Master Dark and Master Flat frames under the active policy.</td></tr>';
      } else {
        planTbody.innerHTML = plan.map(function (p) {
          var fType = p.frameType || (p.requirement.indexOf('FLAT:') === 0 ? 'Flat' : 'Dark');
          var prioClass = p.urgency === 'CRITICAL' ? 'status-err' : 'status-warn';
          return '<tr>' +
            '<td class="mono">' + escapeHtml(p.requirement) + '</td>' +
            '<td class="nowrap">' + escapeHtml(fType) + '</td>' +
            '<td class="nowrap"><span class="tag-code ' + prioClass + '">' + escapeHtml(p.urgency) + '</span></td>' +
            '<td class="num mono">' + p.affectedFramesCount + '</td>' +
            '<td>' + escapeHtml(actionRecommendationForPlan(p)) + '</td>' +
            '</tr>';
        }).join('');
      }
    }
  }

  function renderExplanationsView() {
    var grp = state.lightGroups[state.selectedGroupIndex] || state.lightGroups[0];
    if (!grp) return;
    var light = grp.sample;

    var strip = document.getElementById('light-meta-strip');
    if (strip) {
      var items = [
        ['Camera', light.cameraModel || 'UNKNOWN'],
        ['Gain / Offset', (light.gain !== undefined ? light.gain : 'UNK') + ' / ' + (light.offset !== undefined ? light.offset : 'UNK')],
        ['Binning', formatBinning(light)],
        ['Exposure', formatExposure(light.exposure)],
        ['Actual Temp', formatTemp(light.temperatureActual)],
        ['Filter', (light.filterName || 'L').toUpperCase()],
        ['Optical Epoch', 'Epoch #' + (light.opticalEpoch || 1)],
        ['Rotator Angle', formatRotation(light.rotationAngle)]
      ];
      strip.innerHTML = items.map(function (pair) {
        return '<div><dt>' + escapeHtml(pair[0]) + '</dt><dd>' + escapeHtml(pair[1]) + '</dd></div>';
      }).join('');
    }

    var tbody = document.getElementById('explanations-table-body');
    if (tbody) {
      tbody.innerHTML = state.session.vaultMasters.map(function (m) {
        var fType = (m.frameType || '').toLowerCase();
        var evaluation;
        var paramSummary;

        if (fType === 'dark') {
          evaluation = engine.evaluateMasterDark(light, m, state.policy);
          paramSummary = formatExposure(m.exposure) + ', ' + formatTemp(m.temperatureActual) +
            ', G' + (m.gain !== undefined ? m.gain : '?') + '/O' + (m.offset !== undefined ? m.offset : '?') +
            ', ' + formatBinning(m);
        } else if (fType === 'flat') {
          evaluation = engine.evaluateMasterFlat(light, m, state.policy);
          paramSummary = 'Filter ' + (m.filterName || 'UNKNOWN') + ', Epoch #' + (m.opticalEpoch || 1) +
            ', Rot ' + formatRotation(m.rotationAngle) + ', ' + formatBinning(m);
        } else {
          evaluation = engine.evaluateMasterBias(light, m, state.policy);
          paramSummary = formatExposure(m.exposure) + ', G' + (m.gain !== undefined ? m.gain : '?') +
            '/O' + (m.offset !== undefined ? m.offset : '?') + ', ' + formatBinning(m);
        }

        var decisionHtml = evaluation.isCompatible
          ? '<span class="tag-code status-ok">COMPATIBLE</span>'
          : '<span class="tag-code status-err">REJECTED</span>';

        var reasonText = (evaluation.reasons || []).map(escapeHtml).join(' ');
        var warnHtml = (evaluation.warnings && evaluation.warnings.length > 0)
          ? '<span class="warn-text">Warning: ' + evaluation.warnings.map(escapeHtml).join(' ') + '</span>'
          : '';

        return '<tr>' +
          '<td class="mono nowrap">' + escapeHtml(m.id) + '</td>' +
          '<td class="mono nowrap">' + escapeHtml(fType.toUpperCase()) + '</td>' +
          '<td class="mono">' + escapeHtml(paramSummary) + '</td>' +
          '<td class="nowrap">' + decisionHtml + '</td>' +
          '<td>' + reasonText + warnHtml + '</td>' +
          '</tr>';
      }).join('');
    }
  }

  function renderMastersTable() {
    var mastersTbody = document.getElementById('masters-table-body');
    if (!mastersTbody || !state.session || !state.session.vaultMasters) return;

    mastersTbody.innerHTML = state.session.vaultMasters.map(function (m) {
      var fType = (m.frameType || 'master').toLowerCase();
      var gainOffset = (m.gain !== undefined || m.offset !== undefined)
        ? (m.gain !== undefined ? m.gain : '\u2014') + ' / ' + (m.offset !== undefined ? m.offset : '\u2014')
        : '\u2014';
      var filterCell = fType === 'flat' ? (m.filterName || 'UNKNOWN') : '\u2014';
      var epochCell = m.opticalEpoch !== undefined ? '#' + m.opticalEpoch : '\u2014';

      return '<tr>' +
        '<td class="mono nowrap">' + escapeHtml(m.id) + '</td>' +
        '<td class="mono nowrap">' + escapeHtml(fType.toUpperCase()) + '</td>' +
        '<td class="nowrap">' + escapeHtml(m.cameraModel || 'UNKNOWN') + '</td>' +
        '<td class="num mono">' + escapeHtml(gainOffset) + '</td>' +
        '<td class="num mono">' + escapeHtml(formatBinning(m)) + '</td>' +
        '<td class="num mono">' + escapeHtml(formatExposure(m.exposure)) + '</td>' +
        '<td class="num mono">' + escapeHtml(formatTemp(m.temperatureActual)) + '</td>' +
        '<td class="mono">' + escapeHtml(filterCell) + '</td>' +
        '<td class="num mono">' + escapeHtml(epochCell) + '</td>' +
        '<td class="num mono">' + escapeHtml(formatRotation(m.rotationAngle)) + '</td>' +
        '</tr>';
    }).join('');
  }

  function renderLockfileView() {
    var lockfileArea = document.getElementById('lockfile-text-area');
    if (lockfileArea && state.coverage && state.session) {
      lockfileArea.value = engine.generateSessionLockfile(state.coverage, state.session.name);
    }
  }

  if (selectSessionPreset) {
    selectSessionPreset.addEventListener('change', function () {
      loadSessionPreset(selectSessionPreset.value);
    });
  }

  if (selectLightGroup) {
    selectLightGroup.addEventListener('change', function () {
      state.selectedGroupIndex = parseInt(selectLightGroup.value, 10) || 0;
      renderExplanationsView();
    });
  }

  // --- Policy Controls ---
  var chkExactCamera = document.getElementById('chk-exact-camera');
  var chkExactGain = document.getElementById('chk-exact-gain');
  var chkExactOffset = document.getElementById('chk-exact-offset');
  var chkExactBinning = document.getElementById('chk-exact-binning');
  var chkExactExp = document.getElementById('chk-exact-exp');
  var chkOpticalEpoch = document.getElementById('chk-optical-epoch');
  var sliderMaxTemp = document.getElementById('slider-max-temp');
  var valMaxTemp = document.getElementById('val-max-temp');
  var sliderMaxRot = document.getElementById('slider-max-rot');
  var valMaxRot = document.getElementById('val-max-rot');

  function syncPolicyInputsFromState() {
    if (chkExactCamera) chkExactCamera.checked = Boolean(state.policy.requireExactCamera);
    if (chkExactGain) chkExactGain.checked = Boolean(state.policy.requireExactGain);
    if (chkExactOffset) chkExactOffset.checked = Boolean(state.policy.requireExactOffset);
    if (chkExactBinning) chkExactBinning.checked = Boolean(state.policy.requireExactBinning);
    if (chkExactExp) chkExactExp.checked = Boolean(state.policy.requireExactExposureForDark);
    if (chkOpticalEpoch) chkOpticalEpoch.checked = Boolean(state.policy.requireSameOpticalEpoch);
    if (sliderMaxTemp) sliderMaxTemp.value = String(state.policy.maxTempDeltaDarkC);
    if (valMaxTemp) valMaxTemp.textContent = state.policy.maxTempDeltaDarkC.toFixed(1) + ' \u00B0C';
    if (sliderMaxRot) sliderMaxRot.value = String(state.policy.maxRotationDeltaFlatDeg);
    if (valMaxRot) valMaxRot.textContent = state.policy.maxRotationDeltaFlatDeg.toFixed(1) + '\u00B0';
  }

  function updatePolicyFromUI() {
    state.policy.requireExactCamera = chkExactCamera ? chkExactCamera.checked : true;
    state.policy.requireExactGain = chkExactGain ? chkExactGain.checked : true;
    state.policy.requireExactOffset = chkExactOffset ? chkExactOffset.checked : true;
    state.policy.requireExactBinning = chkExactBinning ? chkExactBinning.checked : true;
    state.policy.requireExactExposureForDark = chkExactExp ? chkExactExp.checked : true;
    state.policy.requireSameOpticalEpoch = chkOpticalEpoch ? chkOpticalEpoch.checked : true;
    state.policy.maxTempDeltaDarkC = parseFloat(sliderMaxTemp ? sliderMaxTemp.value : '1.0');
    state.policy.maxRotationDeltaFlatDeg = parseFloat(sliderMaxRot ? sliderMaxRot.value : '2.0');

    if (valMaxTemp) valMaxTemp.textContent = state.policy.maxTempDeltaDarkC.toFixed(1) + ' \u00B0C';
    if (valMaxRot) valMaxRot.textContent = state.policy.maxRotationDeltaFlatDeg.toFixed(1) + '\u00B0';

    recalculateAll();
  }

  [chkExactCamera, chkExactGain, chkExactOffset, chkExactBinning, chkExactExp, chkOpticalEpoch].forEach(function (chk) {
    if (chk) chk.addEventListener('change', updatePolicyFromUI);
  });
  [sliderMaxTemp, sliderMaxRot].forEach(function (sl) {
    if (sl) sl.addEventListener('input', updatePolicyFromUI);
  });

  var btnStrict = document.getElementById('btn-policy-strict');
  var btnPractical = document.getElementById('btn-policy-practical');
  if (btnStrict) {
    btnStrict.addEventListener('click', function () {
      state.policy = Object.assign({}, engine.DEFAULT_POLICY);
      syncPolicyInputsFromState();
      recalculateAll();
    });
  }
  if (btnPractical) {
    btnPractical.addEventListener('click', function () {
      state.policy = Object.assign({}, engine.DEFAULT_POLICY, {
        maxTempDeltaDarkC: 2.0,
        maxRotationDeltaFlatDeg: 5.0
      });
      syncPolicyInputsFromState();
      recalculateAll();
    });
  }

  // --- Thermal & Optical Mismatch Model ---
  var sliderSimExp = document.getElementById('slider-sim-exp');
  var sliderSimTemp = document.getElementById('slider-sim-temp');
  var sliderDarkTemp = document.getElementById('slider-dark-temp');
  var chkGainMismatch = document.getElementById('chk-sim-gain-mismatch');
  var chkEpochMismatch = document.getElementById('chk-sim-epoch-mismatch');

  function updateToleranceModel() {
    var exp = parseFloat(sliderSimExp ? sliderSimExp.value : '300');
    var tLight = parseFloat(sliderSimTemp ? sliderSimTemp.value : '-10');
    var tDark = parseFloat(sliderDarkTemp ? sliderDarkTemp.value : '-10');
    var gainErr = chkGainMismatch ? chkGainMismatch.checked : false;
    var epochErr = chkEpochMismatch ? chkEpochMismatch.checked : false;

    state.model = {
      exposure: exp,
      tLight: tLight,
      tDark: tDark,
      gainMismatch: gainErr,
      epochRotationMismatch: epochErr
    };

    document.getElementById('lbl-sim-exp').textContent = exp + ' s';
    document.getElementById('lbl-sim-temp').textContent = tLight.toFixed(1) + ' \u00B0C';
    document.getElementById('lbl-dark-temp').textContent = tDark.toFixed(1) + ' \u00B0C';

    var res = engine.simulateCalibrationMath(
      { exposure: exp, temperature: tLight },
      { temperature: tDark },
      {},
      { gainMismatch: gainErr, epochRotationMismatch: epochErr }
    );

    var deltaT = Math.abs(tLight - tDark);
    var deltaEl = document.getElementById('val-sim-deltat');
    deltaEl.textContent = deltaT.toFixed(1) + ' \u00B0C';
    deltaEl.className = 'num mono ' + (deltaT > state.policy.maxTempDeltaDarkC ? 'status-err' : 'status-ok');

    document.getElementById('val-sim-light-rate').textContent = res.lightDarkRate.toFixed(4) + ' e\u207B/px/s';
    document.getElementById('val-sim-light-sig').textContent = res.trueDarkSignal.toFixed(2) + ' e\u207B/px';
    document.getElementById('val-sim-dark-rate').textContent = res.masterDarkRate.toFixed(4) + ' e\u207B/px/s';
    document.getElementById('val-sim-dark-sig').textContent = res.subDarkSignal.toFixed(2) + ' e\u207B/px';

    var resEl = document.getElementById('val-sim-residual');
    var sign = res.darkResidualElectrons > 0 ? '+' : '';
    resEl.textContent = sign + res.darkResidualElectrons.toFixed(2) + ' e\u207B/px';
    resEl.className = 'num mono ' + (Math.abs(res.darkResidualElectrons) > 0.25 ? 'status-err' : 'status-ok');

    var flatEl = document.getElementById('val-sim-flat-ratio');
    flatEl.textContent = res.flatCorrectionRatio.toFixed(2);
    flatEl.className = 'num mono ' + (res.flatCorrectionRatio < 0.99 ? 'status-err' : 'status-ok');

    var listEl = document.getElementById('sim-issues-list');
    if (listEl) {
      if (res.issues.length === 0) {
        listEl.innerHTML = '<li class="status-ok">Nominal: dark current cancels within reference tolerance and flat-field division leaves no geometric residual.</li>';
      } else {
        listEl.innerHTML = res.issues.map(function (iss) {
          return '<li class="status-err">' + escapeHtml(iss) + '</li>';
        }).join('');
      }
    }
  }

  [sliderSimExp, sliderSimTemp, sliderDarkTemp].forEach(function (sl) {
    if (sl) sl.addEventListener('input', updateToleranceModel);
  });
  [chkGainMismatch, chkEpochMismatch].forEach(function (chk) {
    if (chk) chk.addEventListener('change', updateToleranceModel);
  });

  // --- Lockfile Export Actions ---
  var btnCopyLock = document.getElementById('btn-copy-lockfile');
  var btnDownloadLock = document.getElementById('btn-download-lockfile');
  var lockFeedback = document.getElementById('lockfile-feedback');

  function showLockFeedback(msg) {
    if (!lockFeedback) return;
    lockFeedback.textContent = msg;
    setTimeout(function () {
      if (lockFeedback.textContent === msg) lockFeedback.textContent = '';
    }, 2000);
  }

  if (btnCopyLock) {
    btnCopyLock.addEventListener('click', function () {
      renderLockfileView();
      var area = document.getElementById('lockfile-text-area');
      if (!area) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(area.value).then(function () {
          showLockFeedback('Copied to clipboard.');
        }).catch(function () {
          area.select();
          document.execCommand('copy');
          showLockFeedback('Copied to clipboard.');
        });
      } else {
        area.select();
        document.execCommand('copy');
        showLockFeedback('Copied to clipboard.');
      }
    });
  }

  if (btnDownloadLock) {
    btnDownloadLock.addEventListener('click', function () {
      renderLockfileView();
      var area = document.getElementById('lockfile-text-area');
      if (!area) return;
      var blob = new Blob([area.value], { type: 'text/yaml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'calibration.lock.yaml';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showLockFeedback('Downloaded calibration.lock.yaml.');
    });
  }

  // --- Initialize ---
  syncPolicyInputsFromState();
  loadSessionPreset('m31_partial');
  updateToleranceModel();

  var initialHash = window.location.hash.replace('#', '');
  if (validSections.indexOf(initialHash) !== -1) {
    activateSection(initialHash, false);
  } else {
    activateSection('coverage', false);
  }
});
