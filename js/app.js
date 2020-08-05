/**
 * app.js - Calibration Vault Interactive Controller & FITS Visualizer v2.0.0
 * Pair programming: Loren (lorenhey) & Antigravity
 */

document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  var engine = window.CalVaultEngine;
  if (!engine) {
    console.error('CalVaultEngine not found!');
    return;
  }

  // --- State ---
  var state = {
    activeTab: 'coverage',
    activePresetKey: 'm31_partial',
    session: null,
    policy: Object.assign({}, engine.DEFAULT_POLICY),
    coverage: null,
    simulator: {
      viewMode: 'calibrated', // 'calibrated', 'raw_light', 'master_dark', 'master_flat'
      exposure: 300,
      tLight: -10.0,
      tDark: -10.0,
      gainMismatch: false,
      epochRotationMismatch: false,
      result: null
    }
  };

  // --- Tab Navigation ---
  var tabButtons = document.querySelectorAll('.nav-tab');
  var tabPanes = document.querySelectorAll('.tab-pane');

  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-tab');
      tabButtons.forEach(function (b) { b.classList.remove('active'); });
      tabPanes.forEach(function (p) { p.classList.remove('active'); });

      btn.classList.add('active');
      var pane = document.getElementById('pane-' + target);
      if (pane) pane.classList.add('active');

      state.activeTab = target;
      redrawAllCharts();
    });
  });

  // --- 1. Session & Coverage Matrix ---
  var selectSessionPreset = document.getElementById('select-session-preset');
  var canvasCoverage = document.getElementById('canvas-coverage');

  function loadSessionPreset(key) {
    state.activePresetKey = key;
    state.session = engine.getPresetSession(key);
    updateCoverageMatrix();
  }

  function updateCoverageMatrix() {
    if (!state.session) return;
    state.coverage = engine.analyzeSessionCoverage(
      state.session.lights,
      state.session.vaultMasters,
      state.policy
    );

    var cov = state.coverage;

    // Header & Banner metrics
    document.getElementById('lbl-total-lights').textContent = cov.totalLights;
    document.getElementById('lbl-covered-lights').textContent = cov.fullyCoveredCount;
    document.getElementById('lbl-missing-lights').textContent = cov.missingCount;
    document.getElementById('lbl-coverage-pct').textContent = cov.coveragePercent.toFixed(1) + '%';

    var fillBar = document.getElementById('progress-coverage-fill');
    if (fillBar) fillBar.style.width = cov.coveragePercent + '%';

    var statusBadge = document.getElementById('session-status-badge');
    if (statusBadge) {
      if (cov.missingCount === 0) {
        statusBadge.className = 'status-badge ok';
        statusBadge.textContent = '● 100% Fully Covered';
      } else {
        statusBadge.className = 'status-badge warning';
        statusBadge.textContent = '● Missing Calibrations (' + cov.missingCount + ')';
      }
    }

    // Render Acquisition Plan Table
    var planTbody = document.getElementById('plan-table-body');
    if (planTbody) {
      if (cov.acquisitionPlan.length === 0) {
        planTbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--success); padding:1rem;">✓ No acquisition required. All frames have exact matching master darks and flats.</td></tr>';
      } else {
        planTbody.innerHTML = cov.acquisitionPlan.map(function (p) {
          var badgeClass = p.urgency === 'CRITICAL' ? 'danger' : 'warning';
          return '<tr>' +
            '<td><strong style="color:var(--text-main); font-family:var(--font-mono);">' + p.requirement + '</strong></td>' +
            '<td><span class="status-badge ' + badgeClass + '">' + p.urgency + '</span></td>' +
            '<td><strong style="color:var(--accent-cyan);">' + p.affectedFramesCount + '</strong> lights</td>' +
            '<td style="color:var(--text-muted); font-size:0.8rem;">Shoot unbinned darks at target setpoint before stacking</td>' +
            '</tr>';
        }).join('');
      }
    }

    // Render Vault Masters List
    var mastersTbody = document.getElementById('masters-table-body');
    if (mastersTbody && state.session.vaultMasters) {
      mastersTbody.innerHTML = state.session.vaultMasters.map(function (m) {
        return '<tr>' +
          '<td><code>' + m.id + '</code></td>' +
          '<td><span class="status-badge ok">' + (m.frameType || 'master').toUpperCase() + '</span></td>' +
          '<td>' + (m.cameraModel || 'ASI2600MM') + '</td>' +
          '<td>' + (m.exposure ? m.exposure + 's' : '0s') + '</td>' +
          '<td>' + (m.temperatureActual !== undefined ? m.temperatureActual + '°C' : '--') + '</td>' +
          '<td>' + (m.filterName || 'Broadband') + '</td>' +
          '<td>Epoch #' + (m.opticalEpoch || 1) + '</td>' +
          '</tr>';
      }).join('');
    }

    drawCoverageChart(canvasCoverage, cov.targetStats, cov.filterStats);
    updateLockfileDisplay();
  }

  if (selectSessionPreset) {
    selectSessionPreset.addEventListener('change', function () {
      loadSessionPreset(selectSessionPreset.value);
    });
  }

  // --- 2. Policy Controls ---
  var chkExactGain = document.getElementById('chk-exact-gain');
  var chkExactOffset = document.getElementById('chk-exact-offset');
  var chkExactBinning = document.getElementById('chk-exact-binning');
  var chkExactExp = document.getElementById('chk-exact-exp');
  var chkOpticalEpoch = document.getElementById('chk-optical-epoch');
  var sliderMaxTemp = document.getElementById('slider-max-temp');
  var valMaxTemp = document.getElementById('val-max-temp');

  function updatePolicyFromUI() {
    state.policy.requireExactGain = chkExactGain ? chkExactGain.checked : true;
    state.policy.requireExactOffset = chkExactOffset ? chkExactOffset.checked : true;
    state.policy.requireExactBinning = chkExactBinning ? chkExactBinning.checked : true;
    state.policy.requireExactExposureForDark = chkExactExp ? chkExactExp.checked : true;
    state.policy.requireSameOpticalEpoch = chkOpticalEpoch ? chkOpticalEpoch.checked : true;
    state.policy.maxTempDeltaDarkC = parseFloat(sliderMaxTemp ? sliderMaxTemp.value : 1.0);

    if (valMaxTemp) valMaxTemp.textContent = state.policy.maxTempDeltaDarkC.toFixed(1) + '°C';
    updateCoverageMatrix();
  }

  [chkExactGain, chkExactOffset, chkExactBinning, chkExactExp, chkOpticalEpoch].forEach(function (chk) {
    if (chk) chk.addEventListener('change', updatePolicyFromUI);
  });
  if (sliderMaxTemp) {
    sliderMaxTemp.addEventListener('input', updatePolicyFromUI);
  }

  // --- 3. Calibration Math & FITS 2D Simulator ---
  var canvasFits = document.getElementById('canvas-fits');
  var canvasProfile = document.getElementById('canvas-profile');

  var sliderSimExp = document.getElementById('slider-sim-exp');
  var sliderSimTemp = document.getElementById('slider-sim-temp');
  var sliderDarkTemp = document.getElementById('slider-dark-temp');
  var chkGainMismatch = document.getElementById('chk-sim-gain-mismatch');
  var chkEpochMismatch = document.getElementById('chk-sim-epoch-mismatch');

  var viewModeButtons = document.querySelectorAll('.btn-view-mode');

  viewModeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      viewModeButtons.forEach(function (b) { b.classList.remove('btn-primary'); });
      btn.classList.add('btn-primary');
      state.simulator.viewMode = btn.getAttribute('data-mode');
      updateSimulator();
    });
  });

  function updateSimulator() {
    var exp = parseFloat(sliderSimExp ? sliderSimExp.value : 300);
    var tLight = parseFloat(sliderSimTemp ? sliderSimTemp.value : -10);
    var tDark = parseFloat(sliderDarkTemp ? sliderDarkTemp.value : -10);
    var gainErr = chkGainMismatch ? chkGainMismatch.checked : false;
    var epochErr = chkEpochMismatch ? chkEpochMismatch.checked : false;

    state.simulator.exposure = exp;
    state.simulator.tLight = tLight;
    state.simulator.tDark = tDark;
    state.simulator.gainMismatch = gainErr;
    state.simulator.epochRotationMismatch = epochErr;

    document.getElementById('lbl-sim-exp').textContent = exp + ' s';
    document.getElementById('lbl-sim-temp').textContent = tLight.toFixed(1) + ' °C';
    document.getElementById('lbl-dark-temp').textContent = tDark.toFixed(1) + ' °C';

    var deltaT = Math.abs(tLight - tDark);
    document.getElementById('val-sim-deltat').textContent = deltaT.toFixed(1) + ' °C';

    state.simulator.result = engine.simulateCalibrationMath(
      { exposure: exp, temperature: tLight },
      { temperature: tDark },
      {},
      { gainMismatch: gainErr, epochRotationMismatch: epochErr }
    );

    var res = state.simulator.result;
    document.getElementById('val-sim-score').textContent = res.qualityScore.toFixed(0) + '%';
    document.getElementById('val-sim-residual').textContent = (res.darkResidualElectrons >= 0 ? '+' : '') + res.darkResidualElectrons.toFixed(2) + ' e⁻';

    var simMsg = document.getElementById('sim-status-msg');
    if (simMsg) {
      if (res.issues.length === 0) {
        simMsg.textContent = '✓ Calibration is mathematically optimal. Dark current cleanly cancelled, flat field uniform, zero residual rings.';
        simMsg.style.borderColor = 'var(--success)';
      } else {
        simMsg.innerHTML = res.issues.map(function (iss) { return '• ' + iss; }).join('<br>');
        simMsg.style.borderColor = res.qualityScore < 70 ? 'var(--danger)' : 'var(--warning)';
      }
    }

    drawFITS2D(canvasFits, state.simulator.viewMode, state.simulator);
    drawProfilePlot(canvasProfile, state.simulator);
  }

  [sliderSimExp, sliderSimTemp, sliderDarkTemp].forEach(function (sl) {
    if (sl) sl.addEventListener('input', updateSimulator);
  });
  [chkGainMismatch, chkEpochMismatch].forEach(function (chk) {
    if (chk) chk.addEventListener('change', updateSimulator);
  });

  // --- 4. Plotting & Canvas Renderers ---
  function drawCoverageChart(canvas, targetStats, filterStats) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width = canvas.parentElement.clientWidth;
    var h = canvas.height = 200;

    ctx.fillStyle = '#080c14';
    ctx.fillRect(0, 0, w, h);

    if (!targetStats || !filterStats) return;

    var padL = 120, padR = 20, padT = 25, padB = 25;
    var plotW = w - padL - padR;

    var keys = Object.keys(targetStats);
    var rowH = 26;

    ctx.font = '11px system-ui';
    ctx.fillStyle = '#94a3b8';

    for (var i = 0; i < keys.length; i++) {
      var tName = keys[i];
      var stat = targetStats[tName];
      var y = padT + i * (rowH + 10);

      // Label
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'right';
      ctx.fillText(tName, padL - 10, y + 15);

      // Total bar (background dark slate)
      ctx.fillStyle = '#1e2b45';
      ctx.fillRect(padL, y, plotW, rowH);

      // Covered bar (green/cyan)
      var covW = stat.total > 0 ? (stat.covered / stat.total) * plotW : 0;
      ctx.fillStyle = stat.covered === stat.total ? '#34d399' : '#fbbf24';
      ctx.fillRect(padL, y, covW, rowH);

      // Text inside bar
      ctx.textAlign = 'left';
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(stat.covered + ' / ' + stat.total + ' (' + Math.round((stat.covered / stat.total) * 100) + '%)', padL + 8, y + 16);
    }
  }

  // Pre-generate pseudo-random stars and dust donuts
  var mockStars = [];
  for (var s = 0; s < 70; s++) {
    mockStars.push({
      x: ((s * 37) % 97) / 100,
      y: ((s * 53) % 91) / 100,
      radius: 1.0 + (s % 5) * 0.8,
      intensity: 0.5 + (s % 7) * 0.08
    });
  }

  var mockHotPixels = [];
  for (var hp = 0; hp < 25; hp++) {
    mockHotPixels.push({
      x: ((hp * 43) % 99) / 100,
      y: ((hp * 67) % 93) / 100
    });
  }

  var mockDustDonuts = [
    { x: 0.35, y: 0.40, rOuter: 22, rInner: 16 },
    { x: 0.72, y: 0.65, rOuter: 18, rInner: 13 }
  ];

  function drawFITS2D(canvas, viewMode, sim) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width = canvas.parentElement.clientWidth;
    var h = canvas.height = 260;

    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 0, w, h);

    var cx = w / 2;
    var cy = h / 2;
    var rMax = Math.sqrt(cx * cx + cy * cy);

    var deltaT = sim.tLight - sim.tDark;
    var dRes = sim.result ? sim.result.darkResidualElectrons : 0;

    // 1. Draw Vignetting background gradient
    var grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, rMax);

    if (viewMode === 'master_flat') {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#667799');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (viewMode === 'master_dark') {
      // Dark frame: almost black with thermal noise & amp glow in top-right
      ctx.fillStyle = '#080a10';
      ctx.fillRect(0, 0, w, h);

      // Amp glow in top-right corner
      var ampGrad = ctx.createRadialGradient(w, 0, 0, w, 0, 160);
      ampGrad.addColorStop(0, 'rgba(255, 120, 80, 0.45)');
      ampGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ampGrad;
      ctx.fillRect(0, 0, w, h);
    } else if (viewMode === 'raw_light') {
      // Light: Sky background + vignetting falloff
      grad.addColorStop(0, '#1c2438');
      grad.addColorStop(1, '#0c101a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Amp glow
      var ampGrad2 = ctx.createRadialGradient(w, 0, 0, w, 0, 160);
      ampGrad2.addColorStop(0, 'rgba(255, 120, 80, 0.45)');
      ampGrad2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ampGrad2;
      ctx.fillRect(0, 0, w, h);
    } else {
      // Calibrated: Clean flat sky background unless errors exist
      var bgLevel = '#101726';
      if (sim.epochRotationMismatch) {
        // Residual optical gradient remains
        grad.addColorStop(0, '#162035');
        grad.addColorStop(1, '#0b0f1a');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = bgLevel;
      }
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Draw Dust Donuts
    if (viewMode === 'raw_light' || viewMode === 'master_flat' || (viewMode === 'calibrated' && sim.epochRotationMismatch)) {
      ctx.save();
      mockDustDonuts.forEach(function (d) {
        var dx = d.x * w;
        var dy = d.y * h;

        if (viewMode === 'calibrated' && sim.epochRotationMismatch) {
          // Inverted shadow ring due to angle mismatch!
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(dx + 12, dy - 6, d.rOuter, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
          ctx.beginPath();
          ctx.arc(dx, dy, d.rOuter, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          var donutGrad = ctx.createRadialGradient(dx, dy, d.rInner, dx, dy, d.rOuter);
          donutGrad.addColorStop(0, 'rgba(255,255,255,0.05)');
          donutGrad.addColorStop(0.7, 'rgba(0,0,0,0.3)');
          donutGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = donutGrad;
          ctx.beginPath();
          ctx.arc(dx, dy, d.rOuter, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();
    }

    // 3. Draw Stars (only in raw_light and calibrated)
    if (viewMode === 'raw_light' || viewMode === 'calibrated') {
      mockStars.forEach(function (star) {
        var sx = star.x * w;
        var sy = star.y * h;
        var sGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, star.radius * 2.5);
        sGrad.addColorStop(0, '#ffffff');
        sGrad.addColorStop(0.4, 'rgba(180, 220, 255, ' + star.intensity + ')');
        sGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, star.radius * 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 4. Draw Hot Pixels
    if (viewMode === 'master_dark' || viewMode === 'raw_light') {
      ctx.fillStyle = '#ff4444';
      mockHotPixels.forEach(function (hp) {
        ctx.fillRect(hp.x * w, hp.y * h, 2, 2);
      });
    } else if (viewMode === 'calibrated') {
      if (Math.abs(deltaT) > 1.0 || sim.gainMismatch) {
        // Under-subtraction: hot pixels still visible as red dots
        // Over-subtraction: dark holes (black pixels)
        ctx.fillStyle = dRes > 0 ? '#ff5555' : '#000000';
        mockHotPixels.forEach(function (hp) {
          ctx.fillRect(hp.x * w, hp.y * h, 2, 2);
        });
      }
    }

    // Label overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(10, 10, 160, 24);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px system-ui';
    var modeNames = {
      calibrated: 'CALIBRATED FRAME (L - D)/F',
      raw_light: 'RAW LIGHT FRAME',
      master_dark: 'MASTER DARK (HOT PIXELS/AMP)',
      master_flat: 'MASTER FLAT (VIGNETTING/DUST)'
    };
    ctx.fillText(modeNames[viewMode] || viewMode, 16, 26);
  }

  function drawProfilePlot(canvas, sim) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width = canvas.parentElement.clientWidth;
    var h = canvas.height = 140;

    ctx.fillStyle = '#080c14';
    ctx.fillRect(0, 0, w, h);

    var padL = 40, padR = 20, padT = 15, padB = 25;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    ctx.strokeStyle = '#1e2b45';
    ctx.fillStyle = '#64748b';
    ctx.font = '9px system-ui';

    // Baseline grid
    var midY = padT + plotH / 2;
    ctx.beginPath();
    ctx.moveTo(padL, midY); ctx.lineTo(w - padR, midY);
    ctx.stroke();
    ctx.fillText('1.0 (Flat)', 5, midY + 3);

    var numPts = 60;
    var pts = [];
    for (var i = 0; i < numPts; i++) {
      var xNorm = (i / (numPts - 1)) * 2 - 1; // -1 to +1
      var rSq = xNorm * xNorm;

      var val = 1.0;
      if (sim.viewMode === 'raw_light') {
        val = 1.0 - 0.32 * rSq; // Vignetting drop
      } else if (sim.viewMode === 'master_flat') {
        val = 1.0 - 0.32 * rSq;
      } else if (sim.viewMode === 'calibrated') {
        if (sim.epochRotationMismatch) {
          val = 1.0 - 0.15 * rSq + 0.08 * Math.sin(xNorm * 12);
        } else {
          val = 1.0 + (Math.sin(i * 19) % 0.03); // Flat with minimal shot noise
        }
      } else if (sim.viewMode === 'master_dark') {
        val = 0.2 + (xNorm > 0.6 ? 0.35 * (xNorm - 0.6) : 0); // amp glow edge
      }
      pts.push(val);
    }

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var j = 0; j < pts.length; j++) {
      var px = padL + (j / (pts.length - 1)) * plotW;
      var py = padT + plotH - ((pts[j] - 0) / 1.2) * plotH;
      if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Sensor Edge (Left)', padL, h - 8);
    ctx.fillText('Optical Axis (Center)', padL + plotW / 2 - 40, h - 8);
    ctx.fillText('Sensor Edge (Right)', w - padR - 75, h - 8);
  }

  function redrawAllCharts() {
    if (state.coverage) {
      drawCoverageChart(canvasCoverage, state.coverage.targetStats, state.coverage.filterStats);
    }
    drawFITS2D(canvasFits, state.simulator.viewMode, state.simulator);
    drawProfilePlot(canvasProfile, state.simulator);
  }

  window.addEventListener('resize', redrawAllCharts);

  // --- 5. Lockfile Exporter ---
  var lockfileArea = document.getElementById('lockfile-text-area');
  var btnCopyLock = document.getElementById('btn-copy-lockfile');
  var btnDownloadLock = document.getElementById('btn-download-lockfile');

  function updateLockfileDisplay() {
    if (lockfileArea && state.coverage && state.session) {
      lockfileArea.value = engine.generateSessionLockfile(state.coverage, state.session.name);
    }
  }

  if (btnCopyLock) {
    btnCopyLock.addEventListener('click', function () {
      updateLockfileDisplay();
      navigator.clipboard.writeText(lockfileArea.value).then(function () {
        var orig = btnCopyLock.textContent;
        btnCopyLock.textContent = '✓ Copied!';
        setTimeout(function () { btnCopyLock.textContent = orig; }, 1800);
      });
    });
  }

  if (btnDownloadLock) {
    btnDownloadLock.addEventListener('click', function () {
      updateLockfileDisplay();
      var blob = new Blob([lockfileArea.value], { type: 'text/yaml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'calibration.lock.yaml';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  // --- Initial Activation ---
  loadSessionPreset('m31_partial');
  updateSimulator();
});
