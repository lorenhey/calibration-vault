/**
 * app.js - Controlador de interfaz estática de calibration-vault / Static Interface Controller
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
  var LANG_STORAGE_KEY = 'calvault-lang';

  var I18N = {
    es: {
      docTitle: 'calibration-vault — Registro de compatibilidad y cobertura de calibración astronómica',
      subtitle: 'Compatibilidad determinística, procedencia por época óptica y análisis de cobertura para frames de calibración astronómica.',
      langGroupAria: 'Idioma',
      langLabel: 'Idioma:',
      themeGroupAria: 'Tema de color',
      themeLabel: 'Tema:',
      themeSystem: 'Sistema',
      themeDark: 'Oscuro',
      themeLight: 'Claro',
      repoLink: 'Repositorio en GitHub',
      sidebarAria: 'Índice de sesión y secciones',
      activeSessionLegend: 'Sesión activa',
      selectSessionSr: 'Seleccionar escenario de sesión',
      presetM31: 'M31 Andrómeda (184)',
      presetRosette: 'Nebulosa Roseta (120)',
      presetM42: 'M42 Orión (60)',
      summaryAria: 'Resumen de cobertura de la sesión',
      sessionTallyHeading: 'Resumen de sesión',
      tallyLights: 'Lights',
      tallyCovered: 'Cubiertos',
      tallyMissing: 'Faltantes',
      tallyCoverage: 'Cobertura',
      tallyDarkLimitHtml: 'Límite &Delta;T dark',
      navAria: 'Secciones',
      navSectionsHeading: 'Secciones',
      navCoverage: '1. Cobertura y plan',
      navExplanations: '2. Explicación de compatibilidad',
      navMasters: '3. Masters en bóveda',
      navPolicy: '4. Política de compatibilidad',
      navTolerance: '5. Modelo térmico y de flats',
      navLockfile: '6. Lockfile de calibración',
      navCli: '7. CLI y arquitectura',
      headingCoverage: '1. Cobertura de sesión y plan de adquisición',
      activePolicyLabel: 'Política activa:',
      editPolicyBtn: 'Editar política',
      coverageBreakdownHeading: 'Desglose de cobertura por grupo de lights',
      coverageBreakdownLead: 'Un frame light queda cubierto únicamente cuando la bóveda cuenta con un Master Dark compatible (misma cámara, ganancia, offset, binning, exposición y temperatura dentro de política) y un Master Flat compatible (misma cámara, filtro, binning, época óptica y alineación de rotador).',
      thTarget: 'Objeto',
      thFilter: 'Filtro',
      thExp: 'Exp.',
      thTemp: 'Temp.',
      thEpochRot: 'Época / Rot.',
      thLights: 'Lights',
      thMasterDark: 'Master Dark',
      thMasterFlat: 'Master Flat',
      thStatus: 'Estado',
      thAudit: 'Auditoría',
      planHeading: 'Plan de adquisición de calibraciones faltantes',
      planLead: 'Frames master faltantes ordenados por cantidad de frames light afectados.',
      thRequiredCal: 'Calibración requerida',
      thType: 'Tipo',
      thPriority: 'Prioridad',
      thAffectedLights: 'Lights afectados',
      thRecommendedAction: 'Acción recomendada',
      headingExplanations: '2. Explicación de compatibilidad (por qué sí / por qué no)',
      explanationsLead: 'Inspeccioná la decisión determinística y el fundamento físico para cada master candidato de la bóveda frente a un grupo específico de lights de la sesión activa.',
      lightGroupLabel: 'Grupo de lights:',
      candidateMastersHeading: 'Evaluación de masters candidatos',
      thMasterId: 'ID del master',
      thParams: 'Parámetros',
      thDecision: 'Decisión',
      thReasonWarnings: 'Motivo y advertencias',
      headingMasters: '3. Inventario de frames master en bóveda',
      mastersLeadHtml: 'Frames master inmutables indexados en el escenario de bóveda activo. Los campos que no aplican a un tipo de frame o están ausentes en los headers FITS se muestran como <code>&mdash;</code> en lugar de inferirse.',
      thCamera: 'Cámara',
      thGainOff: 'Gan. / Off.',
      thBin: 'Bin.',
      thEpoch: 'Época',
      thRot: 'Rot.',
      headingPolicy: '4. Política de compatibilidad',
      policyLead: 'Configurá las reglas de exigencia para emparejamiento de darks, flats y bias. Los cambios recalculan de inmediato la cobertura de sesión, el plan de adquisición, las explicaciones y el lockfile.',
      btnPolicyStrictHtml: 'Valores estrictos (&Delta;T &le; 1.0 &deg;C)',
      btnPolicyPracticalHtml: 'Práctica (&Delta;T &le; 2.0 &deg;C)',
      hardConstraintsLegend: 'Restricciones estrictas de compatibilidad',
      chkExactCameraHtml: '<strong>Exigir cámara exacta:</strong> rechazar masters adquiridos con un modelo de cámara o sensor distinto.',
      chkExactGainHtml: '<strong>Exigir ganancia exacta:</strong> no mezclar distintos ajustes de ganancia (p. ej. Ganancia 0 vs Ganancia 100) en darks o bias.',
      chkExactOffsetHtml: '<strong>Exigir offset exacto:</strong> rechazar masters cuando difiere el pedestal de nivel de negro.',
      chkExactBinningHtml: '<strong>Exigir binning exacto:</strong> impedir emparejar lights 1&times;1 con masters 2&times;2.',
      chkExactExpHtml: '<strong>Exigir exposición exacta en darks:</strong> prohibir el escalado automático de darks, que introduce residuos de amp glow en sensores CMOS.',
      chkOpticalEpochHtml: '<strong>Exigir época óptica y alineación de rotador:</strong> invalidar flats capturados antes de rotar la cámara, desarmar o modificar el tren óptico.',
      numericTolerancesLegend: 'Tolerancias numéricas',
      maxTempLabelHtml: 'Diferencia térmica máxima para darks (&Delta;T<sub>max</sub>)',
      maxTempHelp: 'Referencia conservadora para cámaras refrigeradas reguladas: ≤ 1.0 °C. No es una ley universal; ajustala según la corriente oscura medida de tu sensor.',
      maxRotLabelHtml: 'Diferencia angular máxima de rotador para flats (&Delta;&theta;<sub>max</sub>)',
      maxRotHelp: 'Se evalúa cuando tanto el light como el flat registran ángulo de rotador dentro de la misma época óptica.',
      policyRationaleSummary: 'Fundamento físico de las restricciones por defecto',
      policyRationaleBody: 'Muchos sensores CMOS refrigerados presentan amp glow no lineal y ruido de patrón fijo que no escalan linealmente con el tiempo de exposición. Del mismo modo, un flat tomado el día anterior puede quedar invalidado si se rotó o desmontó la cámara para limpieza, mientras que un flat más antiguo sigue siendo válido si el tren óptico y la geometría del polvo no cambiaron. Por eso el emparejamiento se basa en estado físico y épocas de configuración, no solo en la antigüedad del archivo.',
      headingTolerance: '5. Modelo térmico de corriente oscura y desajuste óptico',
      toleranceLeadHtml: 'Cálculo de referencia que muestra el residuo cuantitativo introducido por diferencia térmica, discrepancia de ganancia/offset o error de rotación de época óptica durante la calibración <code>(L &minus; D) / F</code>. Los parámetros del modelo son indicativos (corriente oscura de referencia 0.005 e<sup>&minus;</sup>/px/s a &minus;10 &deg;C, duplicándose cada 6.5 &deg;C; iluminación de esquina 0.68 respecto del eje óptico) y no reemplazan la caracterización empírica del sensor.',
      inputParamsLegend: 'Parámetros de entrada',
      simExpLabelHtml: 'Exposición del frame light (t<sub>exp</sub>)',
      simTempLabelHtml: 'Temperatura del sensor en light (T<sub>light</sub>)',
      darkTempLabelHtml: 'Temperatura del master dark (T<sub>dark</sub>)',
      simGainCheckHtml: 'Simular discrepancia de ganancia / offset (escalado erróneo de pedestal en e<sup>&minus;</sup>/ADU)',
      simEpochCheck: 'Simular discrepancia de época óptica / rotador (patrón de polvo y viñeteado desplazados)',
      computedResidualsHeading: 'Residuos calculados',
      thQuantity: 'Magnitud',
      thValue: 'Valor',
      thNotes: 'Notas',
      resTempDeltaLabelHtml: 'Diferencia térmica <span class="nowrap">|T<sub>light</sub> &minus; T<sub>dark</sub>|</span>',
      resTempDeltaNoteHtml: 'Comparada con la tolerancia térmica (&le; 1.0 &deg;C de referencia nominal)',
      resLightRateLabel: 'Tasa de corriente oscura del light',
      resLightSigPrefix: 'Señal oscura integrada:',
      resDarkRateLabel: 'Tasa del master dark (aplicada)',
      resDarkSigPrefix: 'Señal sustraída:',
      resDarkResidualLabel: 'Residuo de corriente oscura (light − dark)',
      resDarkResidualNote: 'Positivo: sub-sustracción (quedan píxeles calientes); negativo: sobre-sustracción (recorte de negros)',
      resFlatRatioLabel: 'Relación de uniformidad tras división por flat',
      resFlatRatioNote: '1.00 indica división limpia de flat; < 1.00 indica viñeteado residual / anillos de polvo invertidos',
      diagnosticFindingsHeading: 'Hallazgos diagnósticos',
      headingLockfile: '6. Lockfile determinístico de sesión',
      lockfileLead: 'Manifiesto YAML que fija los IDs exactos de frames master compatibles aplicados a la sesión activa, junto con cualquier requerimiento de calibración pendiente.',
      copyYamlBtn: 'Copiar YAML',
      downloadLockBtn: 'Descargar calibration.lock.yaml',
      lockfileTextareaSr: 'YAML del lockfile de calibración generado',
      headingCli: '7. Paquete Python y referencia CLI',
      cliLeadHtml: 'Esta interfaz web ejecuta <code>js/calvault-engine.js</code> localmente en el navegador sin solicitudes de red ni telemetría. Para archivos FITS reales, deduplicación por SHA-256, catalogación en SQLite y apilado de masters, usá la CLI en Python (alias <code>calvault</code>) de este repositorio.',
      cliInstallHeading: 'Instalación',
      cliCommandsHeading: 'Comandos CLI disponibles',
      thCommand: 'Comando',
      thBehavior: 'Comportamiento',
      cliInitDescHtml: 'Inicializa un directorio de bóveda de calibración y el índice de metadata SQLite (<code>vault.db</code>).',
      cliIngestDesc: 'Escanea recursivamente un archivo o directorio FITS, calcula hashes SHA-256, omite duplicados y normaliza headers FITS sin mover los archivos originales.',
      cliBuildDesc: 'Combina los frames raw indexados en un archivo FITS master inmutable y registra su procedencia.',
      cliMatchDesc: 'Lee la metadata FITS de un frame light y lista los master darks compatibles con motivos y advertencias explícitas.',
      cliDemoDesc: 'Genera frames FITS sintéticos y puebla una bóveda de ejemplo para pruebas locales.',
      footerAuthorPrefix: 'Autor:',
      footerLicensePrefix: 'Dominio público —',
      footerNote: 'El código fuente original, las pruebas, la documentación y los recursos web de este repositorio se dedican al dominio público bajo CC0 1.0 Universal. Las dependencias externas de Python instaladas mediante gestores de paquetes (Astropy, NumPy, SciPy, SQLAlchemy, Pydantic, etc.) conservan sus licencias originales.',
      unknown: 'Desconocido',
      unknownShort: 'DESC',
      unknownUpper: 'DESCONOCIDO',
      policyParts: {
        camera: 'cámara',
        gain: 'ganancia',
        offset: 'offset',
        binning: 'binning',
        darkExposure: 'exposición de dark',
        opticalEpoch: 'época óptica'
      },
      policyExactPrefix: 'coincidencia exacta en ',
      policyNoExact: 'sin restricciones exactas',
      policyDarkDelta: '; ΔT dark ≤ ',
      policyFlatRot: '; rotación de flat ≤ ',
      actionFlat: 'Adquirir frames flat con el filtro activo y la orientación actual del tren óptico/rotador; no reutilizar flats de épocas anteriores.',
      actionDark: 'Adquirir frames dark que coincidan en cámara, ganancia, offset, binning, exposición y setpoint térmico antes de apilar.',
      statusAllCovered: 'ESTADO: TODOS LOS LIGHTS CUBIERTOS',
      statusUncovered: function (n) { return 'ESTADO: ' + n + ' LIGHTS SIN COBERTURA'; },
      policyImpact: function (cov, tot, pct, miss) {
        return 'Impacto en la sesión actual: ' + cov + ' / ' + tot + ' lights cubiertos (' + pct + '%), ' + miss + ' faltantes.';
      },
      tagMissing: 'FALTANTE',
      tagCovered: 'CUBIERTO',
      tagNoDarkFlat: 'SIN DARK / FLAT',
      tagMissingDark: 'FALTA DARK',
      tagMissingFlat: 'FALTA FLAT',
      btnWhy: '¿Por qué?',
      noAcqRequired: function (tot) {
        return 'No se requiere adquisición. Los ' + tot + ' frames light cuentan con Master Dark y Master Flat compatibles bajo la política activa.';
      },
      urgencyCritical: 'CRÍTICA',
      urgencyHigh: 'ALTA',
      metaCamera: 'Cámara',
      metaGainOffset: 'Ganancia / Offset',
      metaBinning: 'Binning',
      metaExposure: 'Exposición',
      metaActualTemp: 'Temp. real',
      metaFilter: 'Filtro',
      metaEpoch: 'Época óptica',
      metaRotator: 'Ángulo de rotador',
      epochPrefix: 'Época #',
      filterPrefix: 'Filtro ',
      gainPrefix: 'Ganancia ',
      lightsSuffix: ' lights',
      decisionCompatible: 'COMPATIBLE',
      decisionRejected: 'RECHAZADO',
      warningPrefix: 'Advertencia: ',
      simNominal: 'Nominal: la corriente oscura se cancela dentro de la tolerancia de referencia y la división de flat no deja residuo geométrico.',
      copiedFeedback: 'Copiado al portapapeles.',
      downloadedFeedback: 'Descargado calibration.lock.yaml.'
    },
    en: {
      docTitle: 'calibration-vault — Astronomical Calibration Compatibility & Coverage Ledger',
      subtitle: 'Deterministic compatibility, optical epoch provenance, and coverage analysis for astronomical calibration frames.',
      langGroupAria: 'Language',
      langLabel: 'Language:',
      themeGroupAria: 'Color theme',
      themeLabel: 'Theme:',
      themeSystem: 'System',
      themeDark: 'Dark',
      themeLight: 'Light',
      repoLink: 'Repository on GitHub',
      sidebarAria: 'Session and section index',
      activeSessionLegend: 'Active Session',
      selectSessionSr: 'Select session scenario',
      presetM31: 'M31 Andromeda (184)',
      presetRosette: 'Rosette Nebula (120)',
      presetM42: 'M42 Orion (60)',
      summaryAria: 'Session coverage summary',
      sessionTallyHeading: 'Session Tally',
      tallyLights: 'Lights',
      tallyCovered: 'Covered',
      tallyMissing: 'Missing',
      tallyCoverage: 'Coverage',
      tallyDarkLimitHtml: 'Dark &Delta;T limit',
      navAria: 'Sections',
      navSectionsHeading: 'Sections',
      navCoverage: '1. Coverage & Plan',
      navExplanations: '2. Match Explanations',
      navMasters: '3. Vault Masters',
      navPolicy: '4. Matching Policy',
      navTolerance: '5. Thermal & Flat Model',
      navLockfile: '6. Calibration Lockfile',
      navCli: '7. CLI & Architecture',
      headingCoverage: '1. Session Coverage & Acquisition Plan',
      activePolicyLabel: 'Active policy:',
      editPolicyBtn: 'Edit policy',
      coverageBreakdownHeading: 'Coverage Breakdown by Light Group',
      coverageBreakdownLead: 'A light frame is covered only when the vault holds both a compatible Master Dark (matching camera, gain, offset, binning, exposure, and temperature within policy) and a compatible Master Flat (matching camera, filter, binning, optical epoch, and rotator alignment).',
      thTarget: 'Target',
      thFilter: 'Filter',
      thExp: 'Exp',
      thTemp: 'Temp',
      thEpochRot: 'Epoch / Rot',
      thLights: 'Lights',
      thMasterDark: 'Master Dark',
      thMasterFlat: 'Master Flat',
      thStatus: 'Status',
      thAudit: 'Audit',
      planHeading: 'Missing Calibration Acquisition Plan',
      planLead: 'Missing master frames ordered by number of affected light frames.',
      thRequiredCal: 'Required Calibration',
      thType: 'Type',
      thPriority: 'Priority',
      thAffectedLights: 'Affected Lights',
      thRecommendedAction: 'Recommended Action',
      headingExplanations: '2. Compatibility Explanations (Why / Why Not)',
      explanationsLead: 'Inspect the deterministic decision and physical rationale for every candidate master in the vault against a specific light frame group from the active session.',
      lightGroupLabel: 'Light frame group:',
      candidateMastersHeading: 'Candidate Masters Evaluation',
      thMasterId: 'Master ID',
      thParams: 'Parameters',
      thDecision: 'Decision',
      thReasonWarnings: 'Reason & Warnings',
      headingMasters: '3. Vault Master Frames Inventory',
      mastersLeadHtml: 'Immutable master frames indexed in the active vault scenario. Fields that do not apply to a given frame type or are absent in FITS headers are shown as <code>&mdash;</code> rather than inferred.',
      thCamera: 'Camera',
      thGainOff: 'Gain / Off',
      thBin: 'Bin',
      thEpoch: 'Epoch',
      thRot: 'Rot',
      headingPolicy: '4. Compatibility Matching Policy',
      policyLead: 'Configure strictness rules for dark, flat, and bias matching. Changes recalculate session coverage, acquisition plan, match explanations, and lockfile output immediately.',
      btnPolicyStrictHtml: 'Strict defaults (&Delta;T &le; 1.0 &deg;C)',
      btnPolicyPracticalHtml: 'Practical (&Delta;T &le; 2.0 &deg;C)',
      hardConstraintsLegend: 'Hard Compatibility Constraints',
      chkExactCameraHtml: '<strong>Require exact camera identity:</strong> reject masters acquired with a different camera model or sensor.',
      chkExactGainHtml: '<strong>Require exact gain:</strong> do not mix different gain settings (e.g. Gain 0 vs Gain 100) for darks or biases.',
      chkExactOffsetHtml: '<strong>Require exact offset:</strong> reject masters when black-level pedestal offset differs.',
      chkExactBinningHtml: '<strong>Require exact binning:</strong> disallow matching 1&times;1 lights with 2&times;2 masters.',
      chkExactExpHtml: '<strong>Require exact dark exposure:</strong> prohibit automatic dark scaling, which introduces amp-glow residuals on CMOS sensors.',
      chkOpticalEpochHtml: '<strong>Enforce optical epoch &amp; rotator alignment:</strong> invalidate flats captured before camera rotation, disassembly, or optical train changes.',
      numericTolerancesLegend: 'Numeric Tolerances',
      maxTempLabelHtml: 'Maximum dark temperature delta (&Delta;T<sub>max</sub>)',
      maxTempHelp: "Conservative baseline for regulated cooled cameras: ≤ 1.0 °C. Not a universal law; adjust to your sensor's measured dark current.",
      maxRotLabelHtml: 'Maximum flat rotator angle delta (&Delta;&theta;<sub>max</sub>)',
      maxRotHelp: 'Evaluated when both light and flat frames record rotator angle within the same optical epoch.',
      policyRationaleSummary: 'Physical rationale behind default constraints',
      policyRationaleBody: 'Many cooled CMOS sensors exhibit non-linear amp glow and fixed-pattern structure that do not scale linearly with exposure duration. Likewise, a flat frame taken one day earlier can be invalid if the camera was rotated or removed for cleaning, whereas an older flat remains valid if the optical train and dust geometry did not change. Matching therefore relies on physical state and configuration epochs rather than file age alone.',
      headingTolerance: '5. Thermal Dark-Current & Optical Mismatch Model',
      toleranceLeadHtml: 'Reference calculation showing the quantitative residual introduced by temperature mismatch, gain/offset scaling mismatch, or optical-epoch rotation error during calibration <code>(L &minus; D) / F</code>. Model parameters are indicative (reference dark current 0.005 e<sup>&minus;</sup>/px/s at &minus;10 &deg;C, doubling every 6.5 &deg;C; corner illumination 0.68 relative to optical axis) and do not replace empirical sensor characterization.',
      inputParamsLegend: 'Input Parameters',
      simExpLabelHtml: 'Light frame exposure (t<sub>exp</sub>)',
      simTempLabelHtml: 'Light sensor temperature (T<sub>light</sub>)',
      darkTempLabelHtml: 'Master dark temperature (T<sub>dark</sub>)',
      simGainCheckHtml: 'Simulate gain / offset conversion mismatch (erroneous e<sup>&minus;</sup>/ADU pedestal scaling)',
      simEpochCheck: 'Simulate optical epoch / rotator mismatch (shifted dust pattern and vignetting)',
      computedResidualsHeading: 'Computed Residuals',
      thQuantity: 'Quantity',
      thValue: 'Value',
      thNotes: 'Notes',
      resTempDeltaLabelHtml: 'Temperature delta <span class="nowrap">|T<sub>light</sub> &minus; T<sub>dark</sub>|</span>',
      resTempDeltaNoteHtml: 'Compared against thermal tolerance (&le; 1.0 &deg;C nominal reference)',
      resLightRateLabel: 'Light dark-current rate',
      resLightSigPrefix: 'Integrated dark signal:',
      resDarkRateLabel: 'Master dark rate (applied)',
      resDarkSigPrefix: 'Subtracted signal:',
      resDarkResidualLabel: 'Dark-current residual (light − dark)',
      resDarkResidualNote: 'Positive: under-subtraction (hot pixels remain); negative: over-subtraction (dark clipping)',
      resFlatRatioLabel: 'Post-division flat uniformity ratio',
      resFlatRatioNote: '1.00 indicates clean flat division; < 1.00 indicates residual vignetting / inverted dust rings',
      diagnosticFindingsHeading: 'Diagnostic Findings',
      headingLockfile: '6. Deterministic Session Lockfile',
      lockfileLead: 'YAML manifest pinning the exact compatible Master Frame IDs applied to the active session, together with any unresolved calibration requirements.',
      copyYamlBtn: 'Copy YAML',
      downloadLockBtn: 'Download calibration.lock.yaml',
      lockfileTextareaSr: 'Generated calibration lockfile YAML',
      headingCli: '7. Python Package & CLI Reference',
      cliLeadHtml: 'This web interface runs <code>js/calvault-engine.js</code> locally in the browser with zero network requests and zero telemetry. For real FITS files, SHA-256 deduplication, SQLite cataloging, and master stacking, use the Python CLI (alias <code>calvault</code>) from this repository.',
      cliInstallHeading: 'Installation',
      cliCommandsHeading: 'Available CLI Commands',
      thCommand: 'Command',
      thBehavior: 'Behavior',
      cliInitDescHtml: 'Initialize a calibration vault directory and SQLite metadata index (<code>vault.db</code>).',
      cliIngestDesc: 'Scan a FITS file or directory recursively, compute SHA-256 hashes, skip duplicates, and normalize FITS headers without moving source files.',
      cliBuildDesc: 'Combine indexed raw frames into an immutable master FITS file and record its provenance.',
      cliMatchDesc: 'Read light frame FITS metadata and list compatible master darks with explicit matching reasons and warnings.',
      cliDemoDesc: 'Generate synthetic FITS frames and populate a sample vault for local testing.',
      footerAuthorPrefix: 'Author:',
      footerLicensePrefix: 'Public Domain —',
      footerNote: 'Original source code, tests, documentation, and web assets in this repository are dedicated to the public domain under CC0 1.0 Universal. External Python dependencies installed via package managers (Astropy, NumPy, SciPy, SQLAlchemy, Pydantic, etc.) retain their original licenses.',
      unknown: 'Unknown',
      unknownShort: 'UNK',
      unknownUpper: 'UNKNOWN',
      policyParts: {
        camera: 'camera',
        gain: 'gain',
        offset: 'offset',
        binning: 'binning',
        darkExposure: 'dark exposure',
        opticalEpoch: 'optical epoch'
      },
      policyExactPrefix: 'exact ',
      policyNoExact: 'no exact constraints',
      policyDarkDelta: '; dark ΔT ≤ ',
      policyFlatRot: '; flat rotation ≤ ',
      actionFlat: 'Acquire flat frames with the active filter and current optical train/rotator orientation; do not reuse flats from earlier epochs.',
      actionDark: 'Acquire dark frames matching camera, gain, offset, binning, exposure, and temperature setpoint before stacking.',
      statusAllCovered: 'STATUS: ALL LIGHTS COVERED',
      statusUncovered: function (n) { return 'STATUS: ' + n + ' LIGHTS UNCOVERED'; },
      policyImpact: function (cov, tot, pct, miss) {
        return 'Current session impact: ' + cov + ' / ' + tot + ' lights covered (' + pct + '%), ' + miss + ' missing.';
      },
      tagMissing: 'MISSING',
      tagCovered: 'COVERED',
      tagNoDarkFlat: 'NO DARK / FLAT',
      tagMissingDark: 'MISSING DARK',
      tagMissingFlat: 'MISSING FLAT',
      btnWhy: 'Why?',
      noAcqRequired: function (tot) {
        return 'No acquisition required. All ' + tot + ' light frames have compatible Master Dark and Master Flat frames under the active policy.';
      },
      urgencyCritical: 'CRITICAL',
      urgencyHigh: 'HIGH',
      metaCamera: 'Camera',
      metaGainOffset: 'Gain / Offset',
      metaBinning: 'Binning',
      metaExposure: 'Exposure',
      metaActualTemp: 'Actual Temp',
      metaFilter: 'Filter',
      metaEpoch: 'Optical Epoch',
      metaRotator: 'Rotator Angle',
      epochPrefix: 'Epoch #',
      filterPrefix: 'Filter ',
      gainPrefix: 'Gain ',
      lightsSuffix: ' lights',
      decisionCompatible: 'COMPATIBLE',
      decisionRejected: 'REJECTED',
      warningPrefix: 'Warning: ',
      simNominal: 'Nominal: dark current cancels within reference tolerance and flat-field division leaves no geometric residual.',
      copiedFeedback: 'Copied to clipboard.',
      downloadedFeedback: 'Downloaded calibration.lock.yaml.'
    }
  };

  var state = {
    lang: 'es',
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

  function tr() {
    return I18N[state.lang] || I18N.es;
  }

  function currentPolicyWithLang() {
    return Object.assign({}, state.policy, { lang: state.lang });
  }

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

  // --- Language Switcher (ES / EN, default ES) ---
  var langButtons = document.querySelectorAll('.lang-btn');

  function getSavedLang() {
    try {
      var saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'es' || saved === 'en') {
        return saved;
      }
    } catch (e) {
      // ignore storage errors
    }
    return 'es';
  }

  function applyStaticI18n() {
    var dict = tr();
    document.documentElement.setAttribute('lang', state.lang);
    document.title = dict.docTitle;

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (dict[key] !== undefined) {
        el.textContent = dict[key];
      }
    });

    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      if (dict[key] !== undefined) {
        el.innerHTML = dict[key];
      }
    });

    document.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-aria-label');
      if (dict[key] !== undefined) {
        el.setAttribute('aria-label', dict[key]);
      }
    });
  }

  function applyLang(choice, persist, rerender) {
    if (choice !== 'es' && choice !== 'en') {
      choice = 'es';
    }
    state.lang = choice;

    langButtons.forEach(function (btn) {
      var isSelected = btn.getAttribute('data-lang-choice') === choice;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    if (persist) {
      try {
        localStorage.setItem(LANG_STORAGE_KEY, choice);
      } catch (e) {
        // ignore storage errors
      }
    }

    applyStaticI18n();

    if (rerender) {
      var prevGroupIdx = state.selectedGroupIndex;
      loadSessionPreset(state.activePresetKey, prevGroupIdx);
      updateToleranceModel();
    }
  }

  langButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyLang(btn.getAttribute('data-lang-choice'), true, true);
    });
  });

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
    var dict = tr();
    var parts = [];
    if (policy.requireExactCamera) parts.push(dict.policyParts.camera);
    if (policy.requireExactGain) parts.push(dict.policyParts.gain);
    if (policy.requireExactOffset) parts.push(dict.policyParts.offset);
    if (policy.requireExactBinning) parts.push(dict.policyParts.binning);
    if (policy.requireExactExposureForDark) parts.push(dict.policyParts.darkExposure);
    if (policy.requireSameOpticalEpoch) parts.push(dict.policyParts.opticalEpoch);

    var exactStr = parts.length > 0 ? dict.policyExactPrefix + parts.join(', ') : dict.policyNoExact;
    return exactStr + dict.policyDarkDelta + policy.maxTempDeltaDarkC.toFixed(1) + ' \u00B0C' +
      dict.policyFlatRot + policy.maxRotationDeltaFlatDeg.toFixed(1) + '\u00B0.';
  }

  function actionRecommendationForPlan(planItem) {
    var dict = tr();
    var isFlat = planItem.frameType === 'Flat' || (planItem.requirement && planItem.requirement.indexOf('FLAT:') === 0);
    return isFlat ? dict.actionFlat : dict.actionDark;
  }

  // --- Session & Coverage Rendering ---
  var selectSessionPreset = document.getElementById('select-session-preset');
  var selectLightGroup = document.getElementById('select-light-group');

  function loadSessionPreset(key, preserveGroupIndex) {
    state.activePresetKey = key;
    state.session = engine.getPresetSession(key, state.lang);
    state.lightGroups = groupSessionLights(state.session.lights || []);
    if (preserveGroupIndex !== undefined && preserveGroupIndex >= 0 && preserveGroupIndex < state.lightGroups.length) {
      state.selectedGroupIndex = preserveGroupIndex;
    } else {
      state.selectedGroupIndex = 0;
    }

    var descEl = document.getElementById('lbl-session-desc');
    if (descEl) descEl.textContent = state.session.name;

    populateLightGroupSelector();
    recalculateAll();
  }

  function populateLightGroupSelector() {
    if (!selectLightGroup) return;
    var dict = tr();
    selectLightGroup.innerHTML = state.lightGroups.map(function (grp, idx) {
      var l = grp.sample;
      var label = (l.target || dict.unknown) + ' \u2014 ' +
        formatExposure(l.exposure) + ', ' +
        formatTemp(l.temperatureActual) + ', ' + dict.gainPrefix +
        (l.gain !== undefined ? l.gain : dict.unknownUpper) + ', ' + dict.filterPrefix +
        (l.filterName || 'L') + ', ' + dict.epochPrefix + (l.opticalEpoch || 1) +
        ' (' + grp.count + dict.lightsSuffix + ')';
      return '<option value="' + idx + '">' + escapeHtml(label) + '</option>';
    }).join('');
    selectLightGroup.value = String(state.selectedGroupIndex);
  }

  function recalculateAll() {
    if (!state.session) return;

    state.coverage = engine.analyzeSessionCoverage(
      state.session.lights,
      state.session.vaultMasters,
      currentPolicyWithLang()
    );

    renderSidebarTally();
    renderCoverageView();
    renderExplanationsView();
    renderMastersTable();
    renderLockfileView();
  }

  function renderSidebarTally() {
    var dict = tr();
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
      statusLine.textContent = dict.statusAllCovered;
    } else {
      statusLine.className = 'tally-state status-err';
      statusLine.textContent = dict.statusUncovered(cov.missingCount);
    }

    var policySummaryText = buildPolicySummaryText(state.policy);
    var summaryEl = document.getElementById('lbl-policy-summary');
    if (summaryEl) summaryEl.textContent = policySummaryText;

    var impactEl = document.getElementById('lbl-policy-impact');
    if (impactEl) {
      impactEl.textContent = dict.policyImpact(
        cov.fullyCoveredCount,
        cov.totalLights,
        cov.coveragePercent.toFixed(1),
        cov.missingCount
      );
    }
  }

  function renderCoverageView() {
    var dict = tr();
    var evalPolicy = currentPolicyWithLang();
    var groupsBody = document.getElementById('coverage-groups-body');
    if (groupsBody) {
      groupsBody.innerHTML = state.lightGroups.map(function (grp, idx) {
        var l = grp.sample;
        var matched = findMatchingMastersForLight(l, state.session.vaultMasters, evalPolicy);
        var darkCell = matched.dark
          ? '<span class="mono">' + escapeHtml(matched.dark.id) + '</span>'
          : '<span class="tag-code status-err">' + escapeHtml(dict.tagMissing) + '</span>';
        var flatCell = matched.flat
          ? '<span class="mono">' + escapeHtml(matched.flat.id) + '</span>'
          : '<span class="tag-code status-err">' + escapeHtml(dict.tagMissing) + '</span>';

        var statusHtml;
        if (matched.dark && matched.flat) {
          statusHtml = '<span class="tag-code status-ok">' + escapeHtml(dict.tagCovered) + '</span>';
        } else if (!matched.dark && !matched.flat) {
          statusHtml = '<span class="tag-code status-err">' + escapeHtml(dict.tagNoDarkFlat) + '</span>';
        } else if (!matched.dark) {
          statusHtml = '<span class="tag-code status-err">' + escapeHtml(dict.tagMissingDark) + '</span>';
        } else {
          statusHtml = '<span class="tag-code status-err">' + escapeHtml(dict.tagMissingFlat) + '</span>';
        }

        return '<tr>' +
          '<td>' + escapeHtml(l.target || dict.unknown) + '</td>' +
          '<td class="mono">' + escapeHtml((l.filterName || 'L').toUpperCase()) + '</td>' +
          '<td class="num mono">' + escapeHtml(formatExposure(l.exposure)) + '</td>' +
          '<td class="num mono">' + escapeHtml(formatTemp(l.temperatureActual)) + '</td>' +
          '<td class="num mono">#' + escapeHtml(l.opticalEpoch || 1) + ' / ' + escapeHtml(formatRotation(l.rotationAngle)) + '</td>' +
          '<td class="num mono">' + grp.count + '</td>' +
          '<td class="nowrap">' + darkCell + '</td>' +
          '<td class="nowrap">' + flatCell + '</td>' +
          '<td class="nowrap">' + statusHtml + '</td>' +
          '<td class="nowrap"><button type="button" class="link-btn btn-inspect-group" data-group-index="' + idx + '">' + escapeHtml(dict.btnWhy) + '</button></td>' +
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
        planTbody.innerHTML = '<tr><td colspan="5" class="status-ok">' +
          escapeHtml(dict.noAcqRequired(state.coverage.totalLights)) + '</td></tr>';
      } else {
        planTbody.innerHTML = plan.map(function (p) {
          var fType = p.frameType || (p.requirement.indexOf('FLAT:') === 0 ? 'Flat' : 'Dark');
          var prioClass = p.urgency === 'CRITICAL' ? 'status-err' : 'status-warn';
          var prioLabel = p.urgency === 'CRITICAL' ? dict.urgencyCritical : dict.urgencyHigh;
          return '<tr>' +
            '<td class="mono">' + escapeHtml(p.requirement) + '</td>' +
            '<td class="nowrap">' + escapeHtml(fType) + '</td>' +
            '<td class="nowrap"><span class="tag-code ' + prioClass + '">' + escapeHtml(prioLabel) + '</span></td>' +
            '<td class="num mono">' + p.affectedFramesCount + '</td>' +
            '<td>' + escapeHtml(actionRecommendationForPlan(p)) + '</td>' +
            '</tr>';
        }).join('');
      }
    }
  }

  function renderExplanationsView() {
    var dict = tr();
    var evalPolicy = currentPolicyWithLang();
    var grp = state.lightGroups[state.selectedGroupIndex] || state.lightGroups[0];
    if (!grp) return;
    var light = grp.sample;

    var strip = document.getElementById('light-meta-strip');
    if (strip) {
      var items = [
        [dict.metaCamera, light.cameraModel || dict.unknownUpper],
        [dict.metaGainOffset, (light.gain !== undefined ? light.gain : dict.unknownShort) + ' / ' + (light.offset !== undefined ? light.offset : dict.unknownShort)],
        [dict.metaBinning, formatBinning(light)],
        [dict.metaExposure, formatExposure(light.exposure)],
        [dict.metaActualTemp, formatTemp(light.temperatureActual)],
        [dict.metaFilter, (light.filterName || 'L').toUpperCase()],
        [dict.metaEpoch, dict.epochPrefix + (light.opticalEpoch || 1)],
        [dict.metaRotator, formatRotation(light.rotationAngle)]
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
          evaluation = engine.evaluateMasterDark(light, m, evalPolicy);
          paramSummary = formatExposure(m.exposure) + ', ' + formatTemp(m.temperatureActual) +
            ', G' + (m.gain !== undefined ? m.gain : '?') + '/O' + (m.offset !== undefined ? m.offset : '?') +
            ', ' + formatBinning(m);
        } else if (fType === 'flat') {
          evaluation = engine.evaluateMasterFlat(light, m, evalPolicy);
          paramSummary = dict.filterPrefix + (m.filterName || dict.unknownUpper) + ', ' + dict.epochPrefix + (m.opticalEpoch || 1) +
            ', Rot ' + formatRotation(m.rotationAngle) + ', ' + formatBinning(m);
        } else {
          evaluation = engine.evaluateMasterBias(light, m, evalPolicy);
          paramSummary = formatExposure(m.exposure) + ', G' + (m.gain !== undefined ? m.gain : '?') +
            '/O' + (m.offset !== undefined ? m.offset : '?') + ', ' + formatBinning(m);
        }

        var decisionHtml = evaluation.isCompatible
          ? '<span class="tag-code status-ok">' + escapeHtml(dict.decisionCompatible) + '</span>'
          : '<span class="tag-code status-err">' + escapeHtml(dict.decisionRejected) + '</span>';

        var reasonText = (evaluation.reasons || []).map(escapeHtml).join(' ');
        var warnHtml = (evaluation.warnings && evaluation.warnings.length > 0)
          ? '<span class="warn-text">' + escapeHtml(dict.warningPrefix) + evaluation.warnings.map(escapeHtml).join(' ') + '</span>'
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
    var dict = tr();
    var mastersTbody = document.getElementById('masters-table-body');
    if (!mastersTbody || !state.session || !state.session.vaultMasters) return;

    mastersTbody.innerHTML = state.session.vaultMasters.map(function (m) {
      var fType = (m.frameType || 'master').toLowerCase();
      var gainOffset = (m.gain !== undefined || m.offset !== undefined)
        ? (m.gain !== undefined ? m.gain : '\u2014') + ' / ' + (m.offset !== undefined ? m.offset : '\u2014')
        : '\u2014';
      var filterCell = fType === 'flat' ? (m.filterName || dict.unknownUpper) : '\u2014';
      var epochCell = m.opticalEpoch !== undefined ? '#' + m.opticalEpoch : '\u2014';

      return '<tr>' +
        '<td class="mono nowrap">' + escapeHtml(m.id) + '</td>' +
        '<td class="mono nowrap">' + escapeHtml(fType.toUpperCase()) + '</td>' +
        '<td class="nowrap">' + escapeHtml(m.cameraModel || dict.unknownUpper) + '</td>' +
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
      lockfileArea.value = engine.generateSessionLockfile(state.coverage, state.session.name, state.lang);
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
    var dict = tr();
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
      { gainMismatch: gainErr, epochRotationMismatch: epochErr, lang: state.lang }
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
        listEl.innerHTML = '<li class="status-ok">' + escapeHtml(dict.simNominal) + '</li>';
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
      var msg = tr().copiedFeedback;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(area.value).then(function () {
          showLockFeedback(msg);
        }).catch(function () {
          area.select();
          document.execCommand('copy');
          showLockFeedback(msg);
        });
      } else {
        area.select();
        document.execCommand('copy');
        showLockFeedback(msg);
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
      showLockFeedback(tr().downloadedFeedback);
    });
  }

  // --- Initialize ---
  syncPolicyInputsFromState();
  applyLang(getSavedLang(), false, false);
  loadSessionPreset('m31_partial');
  updateToleranceModel();

  var initialHash = window.location.hash.replace('#', '');
  if (validSections.indexOf(initialHash) !== -1) {
    activateSection(initialHash, false);
  } else {
    activateSection('coverage', false);
  }
});
