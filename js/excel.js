import { i18n } from './i18n.js';
import { getPhytosanitaryStatusLabel } from './phytosanitary.js';
import { getTreeTypeLabel } from './tree-types.js';
import { getOntogeneticAgeLabel } from './ontogenetic-age.js';
import { validateStoredTrunkDiameter } from './diameters.js';
import {
  ANOMALIES,
  CONDITION_CHOICES,
  EQUIPMENT,
  HEALTH_CHOICES,
  STABILITY_CHOICES,
} from './work-plan.js';
import { groupWorkPlansByMeasurementId } from './work-plan-links.js';

const MIN_COLUMN_WIDTH = 12;
const MAX_COLUMN_WIDTH = 60;
const HEADER_PADDING = 2;
const TABLE_NAME = 'TablaMedicionesArbolado';
const CONDITION_FIELDS = [
  ['crown', 'plan.crown'],
  ['baseTrunk', 'plan.baseTrunk'],
  ['rootsEnvironment', 'plan.rootsEnvironment'],
];
const ASSESSMENT_FIELDS = (translate) => [
  translate('export.workPlanId'),
  translate('export.inventoryMeasurementId'),
  translate('plan.date'),
  translate('plan.treeId'),
  translate('plan.genus'),
  translate('plan.scientificName'),
  translate('plan.commonName'),
  translate('gps.latitude'),
  translate('gps.longitude'),
  ...CONDITION_FIELDS.flatMap(([_key, labelKey]) => [
    `${translate(labelKey)} — ${translate('plan.condition')}`,
    `${translate(labelKey)} — ${translate('plan.observations')}`,
  ]),
  translate('plan.health'),
  translate('plan.stability'),
  ...ANOMALIES.map(([_value, labelKey]) => translate(labelKey)),
  translate('plan.generalObservations'),
  translate('plan.recordTitle'),
  translate('plan.managerName'),
  translate('plan.managerDni'),
  translate('plan.managerFamilyPhone'),
  translate('plan.managerSignature'),
  translate('export.workersDataJson'),
  translate('plan.tasks'),
  translate('plan.platformReasons'),
  translate('plan.risks'),
  translate('plan.targets'),
  translate('plan.otherRisks'),
  ...EQUIPMENT.map(([_key, labelKey]) => translate(labelKey)),
  translate('plan.availableSupplies'),
  translate('plan.priorMeeting'),
  translate('plan.minimumThreePeople'),
  translate('plan.meetingPoint'),
  translate('plan.finalSafe'),
  translate('plan.completionDate'),
  translate('operations.createdAt'),
  translate('operations.updatedAt'),
  translate('export.workPlanDataJson'),
];

function getUniqueHeaders(headers) {
  const usedHeaders = new Set();

  return headers.map((header, index) => {
    const baseHeader = String(header).trim() || `Columna ${index + 1}`;
    let uniqueHeader = baseHeader;
    let suffix = 2;

    while (usedHeaders.has(uniqueHeader)) {
      uniqueHeader = `${baseHeader} (${suffix})`;
      suffix += 1;
    }

    usedHeaders.add(uniqueHeader);
    return uniqueHeader;
  });
}

function getColumnWidth(header, values) {
  const headerWidth = header.length + HEADER_PADDING;
  const contentWidth = Math.max(
    MIN_COLUMN_WIDTH,
    ...values.map((value) => String(value ?? '').length + HEADER_PADDING),
  );

  return Math.max(
    MIN_COLUMN_WIDTH,
    headerWidth,
    Math.min(MAX_COLUMN_WIDTH, contentWidth),
  );
}

function downloadWorkbookBuffer(buffer, fileName) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 0);
}

function addTableWorksheet(workbook, worksheetName, tableName, headers, rows) {
  const worksheet = workbook.addWorksheet(worksheetName);
  worksheet.views = [{ state: 'normal', showGridLines: false }];
  worksheet.columns = headers.map((header, columnIndex) => ({
    width: getColumnWidth(header, rows.map((row) => row[columnIndex])),
  }));
  worksheet.addTable({
    name: tableName,
    ref: 'A1',
    headerRow: true,
    totalsRow: false,
    style: { theme: 'TableStyleLight11' },
    columns: headers.map((name) => ({ name, filterButton: true })),
    rows,
  });
  worksheet.eachRow({ includeEmpty: true }, (row) => {
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.alignment = { ...cell.alignment, wrapText: true };
    });
  });
  return worksheet;
}

function getChoiceLabel(value, choices, translate) {
  if (!value) return '';
  return translate(choices.find((choice) => choice.value === value)?.labelKey ?? value);
}

function getAssessmentValues(plan, translate) {
  const assessment = plan.assessment;
  const conditions = CONDITION_FIELDS.flatMap(([key]) => [
    getChoiceLabel(assessment?.conditions?.[key]?.condition, CONDITION_CHOICES, translate),
    assessment?.conditions?.[key]?.observations ?? '',
  ]);
  const anomalies = Array.isArray(assessment?.anomalies)
    ? ANOMALIES.map(([value]) => assessment.anomalies.includes(value))
    : ANOMALIES.map(() => '');

  return [
    plan.id ?? '',
    plan.tree?.inventoryMeasurementId ?? '',
    plan.date ?? '',
    plan.tree?.treeId ?? '',
    plan.tree?.genus ?? '',
    plan.tree?.scientificName ?? '',
    plan.tree?.commonName ?? '',
    plan.tree?.latitude ?? '',
    plan.tree?.longitude ?? '',
    ...conditions,
    getChoiceLabel(assessment?.health, HEALTH_CHOICES, translate),
    getChoiceLabel(assessment?.stability, STABILITY_CHOICES, translate),
    ...anomalies,
    assessment?.observations ?? '',
    plan.title ?? '',
    plan.manager?.name ?? '',
    plan.manager?.dni ?? '',
    plan.manager?.familyPhone ?? '',
    plan.manager?.signature ?? '',
    Array.isArray(plan.workers) ? JSON.stringify(plan.workers) : '',
    Array.isArray(plan.work?.tasks) ? JSON.stringify(plan.work.tasks) : '',
    Array.isArray(plan.work?.platformReasons) ? JSON.stringify(plan.work.platformReasons) : '',
    Array.isArray(plan.work?.risks) ? JSON.stringify(plan.work.risks) : '',
    plan.work?.targets ?? '',
    plan.work?.otherRisks ?? '',
    ...EQUIPMENT.map(([key]) => plan.equipment?.checks?.[key] ?? ''),
    Array.isArray(plan.equipment?.supplies) ? JSON.stringify(plan.equipment.supplies) : '',
    Array.isArray(plan.meeting?.topics) ? JSON.stringify(plan.meeting.topics) : '',
    plan.meeting?.minimumThreePeople ?? '',
    plan.meeting?.point ?? '',
    plan.finalSafe ?? '',
    plan.completionDate ?? '',
    plan.createdAt ?? '',
    plan.updatedAt ?? '',
    JSON.stringify(plan),
  ];
}

export async function exportMeasurementsToXlsx(measurements, workPlans = []) {
  const { t } = i18n;

  if (!window.ExcelJS) {
    const error = new Error(t('export.errorLibrary'));
    error.translationKey = 'export.errorLibrary';
    throw error;
  }

  const trunkCount = measurements.reduce((maximum, entry) => {
    const diameters = Array.isArray(entry.trunkDiameters) ? entry.trunkDiameters : [];
    const ids = Array.isArray(entry.trunkIds) ? entry.trunkIds : [];
    return Math.max(maximum, diameters.length, ids.length);
  }, 0);

  const measurementHeaders = [
    t('export.measurementRecordId'),
    t('export.treeId'),
    t('export.treeType'),
    t('export.speciesIfnCode'),
    t('export.speciesScientificName'),
    t('export.speciesCommonName'),
    t('tree.phytosanitaryStatus'),
    t('export.ontogeneticAge'),
    t('export.measurementType'),
    t('export.date'),
    t('export.notes'),
    t('export.method'),
    t('export.distance'),
    t('export.distanceUnit'),
    t('export.horizontalDistance'),
    t('export.clinometer'),
    t('export.clinometerAngle'),
    t('export.slope'),
    t('export.terrainAngle'),
    t('export.elevationDifference'),
    t('export.observerHeight'),
    t('export.estimatedHeight'),
    t('export.formula'),
    ...Array.from(
      { length: trunkCount },
      (_unused, index) => `${t('export.trunkNumber')} ${index + 1} (${t('export.dap')})`,
    ),
    t('export.trunkIds'),
    t('export.latitude'),
    t('export.longitude'),
    t('export.measurementDataJson'),
  ];
  const { plansByMeasurementId, unlinkedPlans } = groupWorkPlansByMeasurementId(
    measurements,
    workPlans,
  );
  const evaluationGroupCount = Math.max(
    1,
    ...[...plansByMeasurementId.values()].map((plans) => plans.length),
  );
  const assessmentFields = ASSESSMENT_FIELDS(t);
  const evaluationHeaders = Array.from(
    { length: evaluationGroupCount },
    (_unused, index) => {
      const groupLabel = t('export.assessmentNumber', { number: index + 1 });
      return assessmentFields.map((field) => `${groupLabel} — ${field}`);
    },
  ).flat();
  const headers = getUniqueHeaders([...measurementHeaders, ...evaluationHeaders]);
  const measurementRows = measurements.map((entry) => {
    const isManual = entry.measurementType === 'manual';
    const speciesIfnCode = entry.speciesIfnCode ?? entry.species?.ifnCode ?? '';
    const speciesScientificName = entry.speciesScientificName ?? entry.species?.scientificName ?? '';
    const speciesCommonName = entry.speciesCommonName ?? entry.species?.commonName ?? '';
    const diameters = Array.isArray(entry.trunkDiameters) ? entry.trunkDiameters : [];

    return [
      entry.id ?? '',
      entry.treeId || '',
      getTreeTypeLabel(entry.treeType, t),
      speciesIfnCode,
      speciesScientificName,
      speciesCommonName,
      getPhytosanitaryStatusLabel(entry.phytosanitaryStatus, t),
      getOntogeneticAgeLabel(entry.ontogeneticAge, t) ?? '',
      t(isManual ? 'measurement.typeManual' : 'measurement.typeClinometer'),
      entry.date || '',
      entry.notes || '',
      isManual
        ? ''
        : entry.method === 'horizontal'
          ? t('distance.horizontal')
          : entry.method === 'slope' ? t('distance.slope') : t('export.methodUnspecified'),
      isManual ? '' : entry.distance ?? '',
      isManual ? '' : 'm',
      isManual ? '' : entry.horizontalDistance ?? '',
      isManual ? '' : entry.clinometerPercent ?? '',
      isManual ? '' : entry.clinometerAngle ?? '',
      isManual ? '' : entry.terrainSlopePercent ?? '',
      isManual ? '' : entry.terrainAngle ?? '',
      isManual ? '' : entry.terrainElevationDifference ?? '',
      isManual ? '' : entry.observerHeight ?? '',
      entry.estimatedHeight ?? '',
      isManual
        ? ''
        : entry.methodDescription ?? (entry.method === 'horizontal'
          ? t('export.formulaHorizontal')
          : entry.method === 'slope'
            ? t('export.formulaSlope')
            : ''),
      ...Array.from(
        { length: trunkCount },
        (_unused, index) => validateStoredTrunkDiameter(diameters[index]) ?? '',
      ),
      Array.isArray(entry.trunkIds) ? JSON.stringify(entry.trunkIds) : '',
      entry.latitude ?? '',
      entry.longitude ?? '',
      JSON.stringify(entry),
    ];
  });
  const rows = measurementRows.map((row, index) => {
    const entry = measurements[index];
    const associatedPlans = plansByMeasurementId.get(String(entry.id)) ?? [];
    const evaluationCells = associatedPlans.flatMap((plan) => getAssessmentValues(plan, t));
    return [
      ...row,
      ...evaluationCells,
      ...Array(assessmentFields.length * (evaluationGroupCount - associatedPlans.length)).fill(''),
    ];
  });
  const blankMeasurementFields = Array(measurementHeaders.length).fill('');
  for (const plan of unlinkedPlans) {
    rows.push([
      ...blankMeasurementFields,
      ...getAssessmentValues(plan, t),
      ...Array(assessmentFields.length * (evaluationGroupCount - 1)).fill(''),
    ]);
  }

  const workbook = new window.ExcelJS.Workbook();
  addTableWorksheet(workbook, 'Mediciones', TABLE_NAME, headers, rows);

  const fileName = `${t('export.filePrefix')}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  const buffer = await workbook.xlsx.writeBuffer();
  downloadWorkbookBuffer(buffer, fileName);
  return fileName;
}
