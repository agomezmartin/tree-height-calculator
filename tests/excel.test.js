import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';

import { exportMeasurementsToXlsx } from '../js/excel.js';
import { i18n } from '../js/i18n.js';

function trunkColumnHeader(number) {
  return `${i18n.t('export.trunkNumber')} ${number} (${i18n.t('export.dap')})`;
}

async function captureExport(measurements, workPlans = []) {
  let downloadedBlob;
  let writtenFile;
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  globalThis.window = {
    ExcelJS,
    URL: {
      createObjectURL(blob) {
        downloadedBlob = blob;
        return 'blob:export';
      },
      revokeObjectURL() {},
    },
    setTimeout(callback) {
      callback();
    },
  };
  globalThis.document = {
    body: { append() {} },
    createElement() {
      return {
        style: {},
        click() {
          writtenFile = this.download;
        },
        remove() {},
      };
    },
  };

  try {
    await exportMeasurementsToXlsx(measurements, workPlans);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await downloadedBlob.arrayBuffer());
    const worksheet = workbook.getWorksheet('Mediciones');
    const headers = worksheet.getRow(1).values.slice(1);
    const rows = Array.from(
      { length: Math.max(0, worksheet.rowCount - 1) },
      (_unused, index) => {
        const row = worksheet.getRow(index + 2);
        return Object.fromEntries(headers.map((header, columnIndex) => [
          header,
          row.getCell(columnIndex + 1).value ?? '',
        ]));
      },
    );

    return {
      rows,
      workbook,
      worksheet,
      headers,
      writtenFile,
    };
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
    if (previousDocument === undefined) {
      delete globalThis.document;
    } else {
      globalThis.document = previousDocument;
    }
  }
}

test('exportMeasurementsToXlsx keeps measurements and assessment fields in one sheet', async () => {
  const { rows, workbook, headers, writtenFile } = await captureExport([
    {
      id: 'tree-a',
      treeId: 'Oak A',
      treeType: 'broadleaf',
      ontogeneticAge: 'young',
      speciesScientificName: 'Quercus robur',
      method: 'horizontal',
      distance: 19.25,
      clinometerPercent: 78,
      terrainSlopePercent: 6,
      observerHeight: 1.65,
      horizontalDistance: 19.25,
      clinometerAngle: 37.95,
      terrainAngle: 3.43,
      terrainElevationDifference: 1.16,
      estimatedHeight: 17.4,
      methodDescription: 'Stored formula data',
      trunkDiameters: [24.5, 18.2],
      trunkIds: ['trunk-a1', 'trunk-a2'],
      latitude: 40.123456789,
      longitude: -3.987654321,
    },
    {
      id: 'tree-b',
      treeId: 'Oak B',
      treeType: 'conifer',
      ontogeneticAge: 'adult',
      trunkDiameters: [35],
      trunkIds: ['trunk-b1'],
    },
    {
      id: 'tree-c',
      treeId: 'Oak C',
      treeType: 'palm',
      ontogeneticAge: 'mature',
      trunkDiameters: [12, 15.5, 9],
      trunkIds: ['trunk-c1', 'trunk-c2', 'trunk-c3'],
    },
    { id: 'legacy', treeId: 'Legacy tree', ontogeneticAge: 'senescent' },
    { id: 'empty', treeId: 'Unmeasured tree', treeType: '', trunkDiameters: [] },
  ]);

  assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ['Mediciones']);
  assert.equal(rows.length, 5);
  assert.equal(i18n.t('export.ontogeneticAge'), 'Edad ontogénica');
  assert.deepEqual(
    rows.map((row) => row[i18n.t('export.ontogeneticAge')]),
    ['Joven', 'Adulto', 'Maduro', 'Senescente', ''],
  );
  assert.deepEqual(
    rows.map((row) => row[i18n.t('export.treeId')]),
    ['Oak A', 'Oak B', 'Oak C', 'Legacy tree', 'Unmeasured tree'],
  );
  assert.deepEqual(
    rows.map((row) => row[i18n.t('export.treeType')]),
    ['Frondosa', 'Conífera', 'Palmera', '', ''],
  );
  assert.equal(rows[0][i18n.t('export.speciesScientificName')], 'Quercus robur');
  assert.equal(rows[0][i18n.t('export.method')], i18n.t('distance.horizontal'));
  assert.equal(rows[0][i18n.t('export.distance')], 19.25);
  assert.equal(rows[0][i18n.t('export.clinometer')], 78);
  assert.equal(rows[0][i18n.t('export.slope')], 6);
  assert.equal(rows[0][i18n.t('export.observerHeight')], 1.65);
  assert.equal(rows[0][i18n.t('export.horizontalDistance')], 19.25);
  assert.equal(rows[0][i18n.t('export.clinometerAngle')], 37.95);
  assert.equal(rows[0][i18n.t('export.terrainAngle')], 3.43);
  assert.equal(rows[0][i18n.t('export.elevationDifference')], 1.16);
  assert.equal(rows[0][i18n.t('export.estimatedHeight')], 17.4);
  assert.equal(rows[0][i18n.t('export.formula')], 'Stored formula data');
  assert.equal(rows[0][i18n.t('export.trunkIds')], JSON.stringify(['trunk-a1', 'trunk-a2']));
  assert.equal(rows[0][i18n.t('export.latitude')], 40.123456789);
  assert.equal(rows[0][i18n.t('export.longitude')], -3.987654321);
  assert.deepEqual(
    rows.map((row) => [
      row[trunkColumnHeader(1)] ?? '',
      row[trunkColumnHeader(2)] ?? '',
      row[trunkColumnHeader(3)] ?? '',
    ]),
    [
      [24.5, 18.2, ''],
      [35, '', ''],
      [12, 15.5, 9],
      ['', '', ''],
      ['', '', ''],
    ],
  );
  const latitudeIndex = headers.indexOf(i18n.t('export.latitude'));
  assert.deepEqual(headers.slice(latitudeIndex - 4, latitudeIndex), [
    trunkColumnHeader(1),
    trunkColumnHeader(2),
    trunkColumnHeader(3),
    i18n.t('export.trunkIds'),
  ]);
  assert.deepEqual(headers.slice(latitudeIndex, latitudeIndex + 2), [
    i18n.t('export.latitude'),
    i18n.t('export.longitude'),
  ]);
  assert.match(writtenFile, /^mediciones-arboles-\d{4}-\d{2}-\d{2}\.xlsx$/);
});

test('xlsx preserves complete measurement and work-plan models for multiple trees', async () => {
  const measurementA = {
    id: 'measurement-a',
    treeId: 'Tree A',
    treeType: 'broadleaf',
    speciesIfnCode: 42,
    speciesScientificName: 'Quercus robur',
    speciesCommonName: 'English oak',
    phytosanitaryStatus: 'good',
    ontogeneticAge: 'adult',
    measurementType: 'clinometer',
    date: '2026-12-01',
    notes: 'North side',
    method: 'slope',
    distance: 12.34,
    clinometerPercent: 55,
    terrainSlopePercent: 8,
    observerHeight: 1.6,
    horizontalDistance: 11.92,
    estimatedHeight: 19.4,
    terrainElevationDifference: 0.95,
    clinometerAngle: 28.81,
    terrainAngle: 4.57,
    methodDescription: 'Stored calculation',
    trunkDiameters: [25.2, 17.4],
    trunkIds: ['a-trunk-1', 'a-trunk-2'],
    latitude: 40.1,
    longitude: -3.2,
  };
  const measurementB = {
    id: 'measurement-b',
    treeId: 'Tree B',
    treeType: 'conifer',
    speciesIfnCode: 77,
    speciesScientificName: 'Pinus pinea',
    speciesCommonName: 'Stone pine',
    phytosanitaryStatus: null,
    ontogeneticAge: null,
    measurementType: 'manual',
    date: '2026-12-02',
    notes: 'Height supplied by owner',
    method: null,
    distance: null,
    clinometerPercent: null,
    terrainSlopePercent: null,
    observerHeight: null,
    horizontalDistance: null,
    estimatedHeight: 8.25,
    terrainElevationDifference: null,
    clinometerAngle: null,
    terrainAngle: null,
    methodDescription: '',
    trunkDiameters: [31],
    trunkIds: ['b-trunk-1'],
    latitude: 39.9,
    longitude: -2.8,
  };
  const planA = {
    id: 'plan-a',
    title: 'Tree A plan',
    date: '2026-12-03',
    tree: {
      inventoryMeasurementId: 'measurement-a',
      treeId: 'Tree A',
      genus: 'Quercus',
      scientificName: 'Quercus robur',
      commonName: 'English oak',
      latitude: '40.1',
      longitude: '-3.2',
    },
    manager: {
      name: 'Manager A',
      dni: 'ID-A',
      familyPhone: '555-1000',
      signature: 'Manager signature',
    },
    workers: [{
      name: 'Worker A',
      dni: 'ID-WA',
      familyPhone: '555-1001',
      signature: 'Worker signature',
    }],
    assessment: {
      conditions: {
        crown: { condition: 'good', observations: 'Full crown' },
        baseTrunk: { condition: 'bad', observations: 'Crack' },
        rootsEnvironment: { condition: 'good', observations: 'Stable' },
      },
      health: 'reduced',
      stability: 'dangerous',
      anomalies: ['cracks', 'dangerousPests'],
      observations: 'Check annually',
    },
    work: {
      tasks: ['pruning', 'inspection'],
      platformReasons: ['areaAccess'],
      risks: ['vehicleTraffic'],
      targets: 'Fence',
      otherRisks: 'Uneven ground',
    },
    equipment: {
      checks: { climbing: 'yes', pruning: 'no', chainsaws: 'yes', felling: 'no' },
      supplies: ['water', 'firstAidKit'],
    },
    meeting: {
      topics: ['workToPerform', 'emergencyPlan'],
      minimumThreePeople: 'yes',
      point: 'North gate',
    },
    finalSafe: 'no',
    completionDate: '2026-12-04',
    createdAt: '2026-12-03T08:00:00.000Z',
    updatedAt: '2026-12-03T09:00:00.000Z',
  };
  const planB = {
    ...planA,
    id: 'plan-b',
    title: 'Tree B plan',
    tree: {
      ...planA.tree,
      inventoryMeasurementId: 'measurement-b',
      treeId: 'Tree B',
      genus: 'Pinus',
      scientificName: 'Pinus pinea',
      commonName: 'Stone pine',
    },
    assessment: {
      ...planA.assessment,
      anomalies: ['fungus'],
      observations: 'Different tree assessment',
    },
  };
  const { rows, headers, workbook } = await captureExport(
    [measurementA, measurementB],
    [planA, planB],
  );
  const assessmentHeader = (key) => (
    `${i18n.t('export.assessmentNumber', { number: 1 })} — ${i18n.t(key)}`
  );

  assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ['Mediciones']);
  assert.equal(rows.length, 2);
  assert.ok(headers.includes(i18n.t('export.measurementDataJson')));
  assert.ok(headers.includes(assessmentHeader('export.workPlanDataJson')));
  assert.deepEqual(JSON.parse(rows[0][i18n.t('export.measurementDataJson')]), measurementA);
  assert.deepEqual(JSON.parse(rows[1][i18n.t('export.measurementDataJson')]), measurementB);
  assert.deepEqual(
    JSON.parse(rows[0][assessmentHeader('export.workPlanDataJson')]),
    planA,
  );
  assert.deepEqual(
    JSON.parse(rows[1][assessmentHeader('export.workPlanDataJson')]),
    planB,
  );
  assert.equal(rows[0][i18n.t('export.measurementRecordId')], measurementA.id);
  assert.equal(rows[0][i18n.t('export.method')], i18n.t('distance.slope'));
  assert.equal(rows[0][i18n.t('export.distance')], measurementA.distance);
  assert.equal(rows[0][i18n.t('export.clinometer')], measurementA.clinometerPercent);
  assert.equal(rows[0][i18n.t('export.slope')], measurementA.terrainSlopePercent);
  assert.equal(rows[0][i18n.t('export.observerHeight')], measurementA.observerHeight);
  assert.equal(rows[0][assessmentHeader('plan.managerName')], planA.manager.name);
  assert.deepEqual(
    JSON.parse(rows[0][assessmentHeader('export.workersDataJson')]),
    planA.workers,
  );
  assert.deepEqual(
    JSON.parse(rows[0][assessmentHeader('plan.tasks')]),
    planA.work.tasks,
  );
  assert.equal(rows[0][assessmentHeader('plan.targets')], planA.work.targets);
  assert.equal(rows[0][assessmentHeader('plan.finalSafe')], planA.finalSafe);
  assert.equal(rows[1][assessmentHeader('plan.treeId')], planB.tree.treeId);
  assert.equal(rows[1][assessmentHeader('plan.generalObservations')], 'Different tree assessment');
});

test('trunk columns are dynamic for one, three, and five trunks', async () => {
  for (const trunkCount of [1, 3, 5]) {
    const measurements = [{
      id: `tree-${trunkCount}`,
      treeId: 'Variable tree',
      trunkDiameters: Array.from({ length: trunkCount }, (_unused, index) => index + 1.25),
      trunkIds: Array.from({ length: trunkCount }, (_unused, index) => `persistent-${index + 1}`),
    }];
    const { rows, headers, workbook } = await captureExport(measurements);
    const trunkColumns = Array.from(
      { length: trunkCount },
      (_unused, index) => trunkColumnHeader(index + 1),
    );

    assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ['Mediciones']);
    assert.ok(trunkColumns.every((column) => headers.includes(column)));
    assert.deepEqual(
      trunkColumns.map((column) => rows[0][column]),
      measurements[0].trunkDiameters,
    );
    assert.deepEqual(measurements[0].trunkIds, Array.from(
      { length: trunkCount },
      (_unused, index) => `persistent-${index + 1}`,
    ));
  }
});

test('tree assessments share the measurement sheet with dynamic groups and preserve tree links', async () => {
  const longObservation = 'Root plate needs review. '.repeat(24);
  const workPlans = [
    {
      id: 'plan-oak',
      date: '2026-12-20',
      tree: {
        inventoryMeasurementId: 'measurement-oak',
        treeId: 'Oak 1',
        genus: 'Quercus',
        scientificName: 'Quercus robur',
        commonName: 'English oak',
        latitude: '40.1234',
        longitude: '-3.9876',
      },
      assessment: {
        conditions: {
          crown: { condition: 'good', observations: longObservation },
          baseTrunk: { condition: 'bad', observations: '' },
          rootsEnvironment: { condition: '', observations: 'Exposed roots' },
        },
        health: 'optimal',
        stability: 'dangerous',
        anomalies: ['cracks', 'dryLeaves'],
        observations: 'Inspect the root plate.',
      },
    },
    {
      id: 'plan-oak-followup',
      date: '2026-12-22',
      tree: {
        inventoryMeasurementId: 'measurement-oak',
        treeId: 'Oak 1',
        genus: 'Quercus',
        scientificName: 'Quercus robur',
        commonName: 'English oak',
      },
      assessment: {
        conditions: {
          crown: { condition: 'bad', observations: 'Crown has declined.' },
        },
        health: 'acceptable',
        stability: 'reduced',
        anomalies: [],
        observations: 'Follow-up assessment.',
      },
    },
    {
      id: 'plan-pine',
      date: '2026-12-21',
      tree: {
        inventoryMeasurementId: 'measurement-pine',
        treeId: 'Pine 2',
        genus: 'Pinus',
        scientificName: 'Pinus pinea',
        commonName: 'Stone pine',
      },
      assessment: {
        conditions: {
          crown: { condition: 'bad', observations: '' },
          baseTrunk: { condition: 'good', observations: 'Forked trunk' },
          rootsEnvironment: { condition: 'good', observations: '' },
        },
        health: 'reduced',
        stability: 'acceptable',
        anomalies: ['cavities', 'fungus'],
        observations: '',
      },
    },
    {
      id: 'plan-legacy',
      tree: { inventoryMeasurementId: null, treeId: 'Legacy tree' },
    },
  ];
  const {
    workbook,
    worksheet,
    headers,
    rows,
  } = await captureExport([
    { id: 'measurement-oak', treeId: 'Inventory Oak record' },
    { id: 'measurement-pine', treeId: 'Pine 2' },
  ], workPlans);
  const oakRow = rows[0];
  const pineRow = rows[1];
  const legacyRow = rows[2];
  const evaluationHeader = (group, key) => (
    `${i18n.t('export.assessmentNumber', { number: group })} — ${i18n.t(key)}`
  );
  const conditionHeader = (group, key) => (
    evaluationHeader(group, `plan.${key}`) + ` — ${i18n.t('plan.condition')}`
  );
  const observationHeader = (group, key) => (
    evaluationHeader(group, `plan.${key}`) + ` — ${i18n.t('plan.observations')}`
  );
  const anomalyHeader = (group, key) => evaluationHeader(group, `plan.anomaly${key}`);
  const anomalyKeys = [
    'Cracks',
    'Cavities',
    'DryLeaves',
    'Fungus',
    'Canker',
    'AdventitiousRoots',
    'GroundHeave',
    'DangerousPests',
    'CrownDecline',
  ];
  const firstGroup = (key) => evaluationHeader(1, key);
  const secondGroup = (key) => evaluationHeader(2, key);
  const selectedOakAnomalies = new Set(['Cracks', 'DryLeaves']);

  assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ['Mediciones']);
  assert.equal(worksheet.rowCount, 4);
  assert.equal(rows.length, 3);
  assert.equal(new Set(headers).size, headers.length);
  assert.equal(oakRow[i18n.t('export.measurementRecordId')], 'measurement-oak');
  assert.equal(oakRow[i18n.t('export.treeId')], 'Inventory Oak record');
  assert.equal(oakRow[firstGroup('export.workPlanId')], 'plan-oak');
  assert.equal(oakRow[firstGroup('plan.treeId')], 'Oak 1');
  assert.equal(oakRow[firstGroup('plan.genus')], 'Quercus');
  assert.equal(oakRow[firstGroup('plan.scientificName')], 'Quercus robur');
  assert.equal(oakRow[firstGroup('plan.commonName')], 'English oak');
  assert.equal(oakRow[firstGroup('gps.latitude')], '40.1234');
  assert.equal(oakRow[firstGroup('gps.longitude')], '-3.9876');
  assert.equal(oakRow[conditionHeader(1, 'crown')], i18n.t('plan.conditionGood'));
  assert.equal(oakRow[observationHeader(1, 'crown')], longObservation);
  assert.equal(oakRow[conditionHeader(1, 'baseTrunk')], i18n.t('plan.conditionBad'));
  assert.equal(oakRow[observationHeader(1, 'baseTrunk')], '');
  assert.equal(oakRow[conditionHeader(1, 'rootsEnvironment')], '');
  assert.equal(oakRow[observationHeader(1, 'rootsEnvironment')], 'Exposed roots');
  assert.equal(oakRow[firstGroup('plan.health')], i18n.t('plan.healthOptimal'));
  assert.equal(oakRow[firstGroup('plan.stability')], i18n.t('plan.stabilityDangerous'));
  assert.deepEqual(
    anomalyKeys.map((key) => oakRow[anomalyHeader(1, key)]),
    anomalyKeys.map((key) => selectedOakAnomalies.has(key)),
  );
  assert.equal(oakRow[firstGroup('plan.generalObservations')], 'Inspect the root plate.');
  assert.equal(oakRow[secondGroup('export.workPlanId')], 'plan-oak-followup');
  assert.equal(oakRow[conditionHeader(2, 'crown')], i18n.t('plan.conditionBad'));
  assert.equal(oakRow[observationHeader(2, 'crown')], 'Crown has declined.');
  assert.equal(oakRow[secondGroup('plan.health')], i18n.t('plan.healthAcceptable'));
  assert.equal(oakRow[secondGroup('plan.stability')], i18n.t('plan.healthReduced'));
  assert.equal(oakRow[secondGroup('plan.generalObservations')], 'Follow-up assessment.');
  assert.deepEqual(
    anomalyKeys.map((key) => oakRow[anomalyHeader(2, key)]),
    anomalyKeys.map(() => false),
  );

  assert.equal(pineRow[i18n.t('export.measurementRecordId')], 'measurement-pine');
  assert.equal(pineRow[i18n.t('export.treeId')], 'Pine 2');
  assert.equal(pineRow[firstGroup('export.workPlanId')], 'plan-pine');
  assert.equal(pineRow[firstGroup('export.inventoryMeasurementId')], 'measurement-pine');
  assert.equal(pineRow[firstGroup('plan.treeId')], 'Pine 2');
  assert.equal(pineRow[firstGroup('plan.scientificName')], 'Pinus pinea');
  assert.equal(pineRow[firstGroup('plan.commonName')], 'Stone pine');
  assert.equal(pineRow[conditionHeader(1, 'crown')], i18n.t('plan.conditionBad'));
  assert.equal(pineRow[conditionHeader(1, 'baseTrunk')], i18n.t('plan.conditionGood'));
  assert.equal(pineRow[firstGroup('plan.health')], i18n.t('plan.healthReduced'));
  assert.equal(pineRow[firstGroup('plan.stability')], i18n.t('plan.healthAcceptable'));
  assert.equal(pineRow[anomalyHeader(1, 'Cracks')], false);
  assert.equal(pineRow[anomalyHeader(1, 'Cavities')], true);
  assert.equal(pineRow[anomalyHeader(1, 'Fungus')], true);
  assert.equal(pineRow[anomalyHeader(1, 'DryLeaves')], false);
  assert.equal(pineRow[firstGroup('plan.generalObservations')], '');
  assert.equal(pineRow[secondGroup('export.workPlanId')], '');

  assert.equal(legacyRow[i18n.t('export.measurementRecordId')], '');
  assert.equal(legacyRow[i18n.t('export.treeId')], '');
  assert.equal(legacyRow[firstGroup('export.workPlanId')], 'plan-legacy');
  assert.equal(legacyRow[firstGroup('plan.treeId')], 'Legacy tree');
  assert.equal(legacyRow[firstGroup('plan.health')], '');
  assert.equal(legacyRow[anomalyHeader(1, 'Cracks')], '');
  const table = worksheet.getTable('TablaMedicionesArbolado').table;
  assert.equal(table.autoFilterRef, table.tableRef);
  assert.ok(table.columns.every((column) => column.filterButton));
  assert.equal(
    worksheet.getCell(2, headers.indexOf(observationHeader(1, 'crown')) + 1).alignment.wrapText,
    true,
  );
  assert.ok(worksheet.getColumn(headers.indexOf(observationHeader(1, 'crown')) + 1).width <= 60);
});

test('exportMeasurementsToXlsx preserves one measurement row per tree', async () => {
  const { rows, workbook, headers, writtenFile } = await captureExport([
    {
      id: 'tree-a',
      treeId: 'Oak A',
      treeType: 'broadleaf',
      speciesScientificName: 'Quercus robur',
      trunkDiameters: [24.5, 18.2],
      trunkIds: ['trunk-a1', 'trunk-a2'],
      latitude: 40.123456789,
      longitude: -3.987654321,
    },
    {
      id: 'tree-b',
      treeId: 'Oak B',
      treeType: 'conifer',
      trunkDiameters: [35],
      trunkIds: ['trunk-b1'],
    },
    {
      id: 'tree-c',
      treeId: 'Oak C',
      treeType: 'palm',
      trunkDiameters: [12, 15.5, 9],
      trunkIds: ['trunk-c1', 'trunk-c2', 'trunk-c3'],
    },
    { id: 'legacy', treeId: 'Legacy tree' },
    { id: 'empty', treeId: 'Unmeasured tree', treeType: '', trunkDiameters: [] },
  ]);

  assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ['Mediciones']);
  assert.equal(rows.length, 5);
  assert.deepEqual(
    rows.map((row) => row[i18n.t('export.treeType')]),
    ['Frondosa', 'Conífera', 'Palmera', '', ''],
  );
  assert.equal(rows[0][i18n.t('export.speciesScientificName')], 'Quercus robur');
  assert.equal(rows[0][i18n.t('export.latitude')], 40.123456789);
  assert.equal(rows[0][i18n.t('export.longitude')], -3.987654321);
  assert.deepEqual(
    rows.map((row) => [
      row[trunkColumnHeader(1)] ?? '',
      row[trunkColumnHeader(2)] ?? '',
      row[trunkColumnHeader(3)] ?? '',
    ]),
    [
      [24.5, 18.2, ''],
      [35, '', ''],
      [12, 15.5, 9],
      ['', '', ''],
      ['', '', ''],
    ],
  );
  const latitudeIndex = headers.indexOf(i18n.t('export.latitude'));
  assert.deepEqual(headers.slice(latitudeIndex - 4, latitudeIndex), [
    trunkColumnHeader(1),
    trunkColumnHeader(2),
    trunkColumnHeader(3),
    i18n.t('export.trunkIds'),
  ]);
  assert.deepEqual(headers.slice(latitudeIndex, latitudeIndex + 2), [
    i18n.t('export.latitude'),
    i18n.t('export.longitude'),
  ]);
  assert.match(writtenFile, /^mediciones-arboles-\d{4}-\d{2}-\d{2}\.xlsx$/);
});

test('export keeps the sheet name fixed and localizes fields and trunk columns', async () => {
  i18n.setLanguage('en');
  try {
    const { rows, headers, workbook } = await captureExport([{
      id: 'record-1',
      treeId: 'Oak',
      treeType: 'conifer',
      ontogeneticAge: 'young',
      trunkDiameters: [31, 20],
      method: 'slope',
      measurementType: 'clinometer',
      speciesIfnCode: 31,
      speciesScientificName: 'Abies alba',
      speciesCommonName: 'Pinabete',
      distance: 12,
      latitude: 40.123,
      longitude: -3.456,
    }]);
    assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ['Mediciones']);
    assert.ok(headers.includes('Assessment 1 — Work plan ID'));
    assert.equal(rows.length, 1);
    assert.equal(rows[0]['Species IFN code'], 31);
    assert.equal(rows[0]['Scientific name'], 'Abies alba');
    assert.equal(rows[0]['Common name'], 'Pinabete');
    assert.equal(rows[0]['Tree type'], 'Conifer');
    assert.equal(rows[0]['Ontogenetic age'], 'Young');
    assert.equal(rows[0]['Measurement method'], 'Distance along the ground');
    assert.equal(rows[0]['Height source'], 'Calculate with clinometer');
    assert.match(rows[0]['Formula / method used'], /h_eye/);
    assert.equal(rows[0][i18n.t('export.latitude')], 40.123);
    assert.equal(rows[0][i18n.t('export.longitude')], -3.456);
    assert.equal(rows[0][trunkColumnHeader(1)], 31);
    assert.equal(rows[0][trunkColumnHeader(2)], 20);
  } finally {
    i18n.setLanguage('es');
  }
});

test('export rejects invalid stored diameters rather than exporting them', async () => {
  globalThis.window = {
    ExcelJS,
  };

  try {
    await assert.rejects(
      exportMeasurementsToXlsx([{ id: 'invalid-record', trunkDiameters: ['1e3'] }]),
      (error) => error.translationKey === 'validation.dap',
    );
  } finally {
    delete globalThis.window;
  }
});

test('exportMeasurementsToXlsx reports the Excel library as unavailable', async () => {
  globalThis.window = {};
  try {
    await assert.rejects(
      exportMeasurementsToXlsx([]),
      /librería Excel no está disponible/,
    );
  } finally {
    delete globalThis.window;
  }
});

test('manual height rows export the numeric height and leave clinometer measurements blank', async () => {
  i18n.setLanguage('es');
  const { rows } = await captureExport([{
    treeId: 'Manual tree',
    measurementType: 'manual',
    speciesIfnCode: 21,
    speciesScientificName: 'Pinus sylvestris',
    speciesCommonName: 'Pino silvestre',
    estimatedHeight: 12.5,
    distance: null,
    clinometerPercent: null,
    terrainSlopePercent: null,
    observerHeight: null,
    latitude: 40.1,
    longitude: -3.2,
  }]);

  const [row] = rows;
  assert.equal(row[i18n.t('export.speciesIfnCode')], 21);
  assert.equal(row[i18n.t('export.speciesScientificName')], 'Pinus sylvestris');
  assert.equal(row[i18n.t('export.speciesCommonName')], 'Pino silvestre');
  assert.equal(row[i18n.t('export.measurementType')], i18n.t('measurement.typeManual'));
  assert.equal(row[i18n.t('export.estimatedHeight')], 12.5);
  assert.equal(row[i18n.t('export.distance')], '');
  assert.equal(row[i18n.t('export.clinometer')], '');
  assert.equal(row[i18n.t('export.slope')], '');
  assert.equal(row[i18n.t('export.observerHeight')], '');
  assert.equal(row[i18n.t('export.latitude')], 40.1);
  assert.equal(row[i18n.t('export.longitude')], -3.2);
});

test('the exported workbook has hidden gridlines, readable wrapped cells, and a filtered native table', async () => {
  const { worksheet, headers, rows } = await captureExport([{
    treeId: 'Oak A',
    speciesScientificName: 'Quercus robur',
    estimatedHeight: 18.25,
    trunkDiameters: [24.5, 18.2],
    trunkIds: ['trunk-a1', 'trunk-a2'],
    latitude: 40.123456789,
    longitude: -3.987654321,
  }]);

  assert.equal(worksheet.views[0].showGridLines, false);
  assert.equal(worksheet.rowCount, rows.length + 1);
  assert.equal(worksheet.columnCount, headers.length);
  headers.forEach((header, index) => {
    assert.ok(worksheet.getColumn(index + 1).width >= header.length + 2);
  });
  for (let rowNumber = 1; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    for (let columnNumber = 1; columnNumber <= worksheet.columnCount; columnNumber += 1) {
      assert.equal(worksheet.getRow(rowNumber).getCell(columnNumber).alignment.wrapText, true);
    }
  }

  const table = worksheet.getTable('TablaMedicionesArbolado').table;
  assert.equal(table.headerRow, true);
  assert.equal(table.totalsRow, false);
  assert.equal(table.tableRef, `A1:${worksheet.getColumn(worksheet.columnCount).letter}${worksheet.rowCount}`);
  assert.equal(table.autoFilterRef, table.tableRef);
  assert.equal(table.style.theme, 'TableStyleLight11');
  assert.deepEqual(table.columns.map((column) => column.name), headers);
  assert.ok(table.columns.every((column) => column.filterButton));
  assert.ok(table.columns.some((column) => column.name === trunkColumnHeader(1)));
  assert.ok(table.columns.some((column) => column.name === trunkColumnHeader(2)));
  assert.deepEqual(
    rows.map((row) => [
      row[trunkColumnHeader(1)],
      row[trunkColumnHeader(2)],
      row[i18n.t('export.latitude')],
      row[i18n.t('export.longitude')],
    ]),
    [[24.5, 18.2, 40.123456789, -3.987654321]],
  );
});

test('duplicate translated headers are made unique without dropping their column values', async () => {
  const originalTranslate = i18n.t;
  i18n.t = (key, parameters) => {
    if (key === 'export.treeId' || key === 'export.speciesIfnCode') return 'Campo';
    return originalTranslate(key, parameters);
  };

  try {
    const { rows, headers } = await captureExport([{
      treeId: 'Oak A',
      speciesIfnCode: 31,
    }]);

    assert.deepEqual(headers.slice(0, 5), [
      originalTranslate('export.measurementRecordId'),
      'Campo',
      originalTranslate('export.treeType'),
      'Campo (2)',
      originalTranslate('export.speciesScientificName'),
    ]);
    assert.equal(rows[0].Campo, 'Oak A');
    assert.equal(rows[0]['Campo (2)'], 31);
  } finally {
    i18n.t = originalTranslate;
  }
});
