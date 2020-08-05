/**
 * test_calvault_engine.js - Test suite for CalVaultEngine
 */

const assert = require('assert');
const CalVaultEngine = require('../js/calvault-engine.js');

console.log('--- RUNNING CALIBRATION VAULT ENGINE TESTS ---');

// Test 1: Master Dark exact match and temperature rejection
{
  const light = {
    cameraModel: 'ASI2600MM Pro',
    gain: 100,
    offset: 50,
    binningX: 1,
    binningY: 1,
    exposure: 300,
    temperatureActual: -10.0
  };

  const exactDark = {
    cameraModel: 'ASI2600MM Pro',
    gain: 100,
    offset: 50,
    binningX: 1,
    binningY: 1,
    exposure: 300,
    temperatureActual: -10.2
  };

  const matchRes = CalVaultEngine.evaluateMasterDark(light, exactDark, { maxTempDeltaDarkC: 1.0 });
  assert.strictEqual(matchRes.isCompatible, true);
  assert(matchRes.warnings.length > 0);

  const hotDark = Object.assign({}, exactDark, { temperatureActual: -7.5 }); // delta 2.5 > 1.0
  const rejectRes = CalVaultEngine.evaluateMasterDark(light, hotDark, { maxTempDeltaDarkC: 1.0 });
  assert.strictEqual(rejectRes.isCompatible, false);
  assert(rejectRes.reasons[0].includes('Temperature delta'));

  const diffExpDark = Object.assign({}, exactDark, { exposure: 180 });
  const rejectExp = CalVaultEngine.evaluateMasterDark(light, diffExpDark);
  assert.strictEqual(rejectExp.isCompatible, false);

  console.log('✓ Master Dark evaluations passed.');
}

// Test 2: Master Flat filter & optical epoch matching
{
  const light = {
    cameraModel: 'ASI2600MM Pro',
    binningX: 1,
    binningY: 1,
    filterName: 'OIII',
    opticalEpoch: 1,
    rotationAngle: 30.0
  };

  const matchingFlat = {
    cameraModel: 'ASI2600MM Pro',
    binningX: 1,
    binningY: 1,
    filterName: 'OIII',
    opticalEpoch: 1,
    rotationAngle: 30.5
  };

  const res1 = CalVaultEngine.evaluateMasterFlat(light, matchingFlat);
  assert.strictEqual(res1.isCompatible, true);

  const wrongFilter = Object.assign({}, matchingFlat, { filterName: 'Ha' });
  assert.strictEqual(CalVaultEngine.evaluateMasterFlat(light, wrongFilter).isCompatible, false);

  const wrongEpoch = Object.assign({}, matchingFlat, { opticalEpoch: 2 });
  assert.strictEqual(CalVaultEngine.evaluateMasterFlat(light, wrongEpoch).isCompatible, false);

  const rotatedFlat = Object.assign({}, matchingFlat, { rotationAngle: 55.0 }); // 25 deg > 2 deg
  assert.strictEqual(CalVaultEngine.evaluateMasterFlat(light, rotatedFlat).isCompatible, false);

  console.log('✓ Master Flat evaluations passed.');
}

// Test 3: Session Coverage Analysis & Gap Plan
{
  const session = CalVaultEngine.getPresetSession('m31_partial');
  const coverage = CalVaultEngine.analyzeSessionCoverage(session.lights, session.vaultMasters);

  assert.strictEqual(coverage.totalLights, 184);
  assert.strictEqual(coverage.fullyCoveredCount, 173);
  assert.strictEqual(coverage.missingCount, 11);
  assert.strictEqual(coverage.acquisitionPlan.length, 1);
  assert(coverage.acquisitionPlan[0].requirement.includes('300s'));
  assert.strictEqual(coverage.acquisitionPlan[0].affectedFramesCount, 11);

  console.log('✓ Session Coverage & Gap Analysis passed.');
}

// Test 4: Calibration Math & Error Simulator
{
  const simClean = CalVaultEngine.simulateCalibrationMath(
    { exposure: 300, temperature: -10 },
    { temperature: -10 },
    {},
    {}
  );
  assert.strictEqual(simClean.qualityScore, 100);
  assert.strictEqual(simClean.darkResidualElectrons, 0);

  const simTempError = CalVaultEngine.simulateCalibrationMath(
    { exposure: 300, temperature: -10 },
    { temperature: -6.0 }, // 4 deg warm
    {},
    {}
  );
  assert(simTempError.qualityScore < 90);
  assert(simTempError.issues.length > 0);

  const simRotError = CalVaultEngine.simulateCalibrationMath(
    { exposure: 300, temperature: -10 },
    { temperature: -10 },
    {},
    { epochRotationMismatch: true }
  );
  assert(simRotError.qualityScore <= 60);

  console.log('✓ Calibration Math & Error Simulator passed.');
}

// Test 5: Deterministic Lockfile Generator
{
  const session = CalVaultEngine.getPresetSession('m31_partial');
  const coverage = CalVaultEngine.analyzeSessionCoverage(session.lights, session.vaultMasters);
  const lockfile = CalVaultEngine.generateSessionLockfile(coverage, session.name);

  assert(typeof lockfile === 'string');
  assert(lockfile.includes('total_lights: 184'));
  assert(lockfile.includes('fully_covered: 173'));
  assert(lockfile.includes('missing_acquisition_plan:'));
  assert(lockfile.includes('MDARK_180S_M10C'));

  console.log('✓ Lockfile Generator passed.');
}

console.log('\nALL 5 CALIBRATION VAULT ENGINE TESTS PASSED SUCCESSFULLY!');
