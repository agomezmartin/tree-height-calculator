import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

import { i18n } from '../js/i18n.js';

test('inventory grid shows every retained measurement field and ID-linked tree assessment', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { url: 'https://example.test/' });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    localStorage: globalThis.localStorage,
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    language: i18n.getLanguage(),
  };
  const measurements = [
    {
      id: 'measurement-oak',
      treeId: 'Inventory oak',
      speciesIfnCode: 1,
      speciesScientificName: 'Quercus robur',
      speciesCommonName: 'English oak',
      measurementType: 'clinometer',
      date: '2026-12-27',
      notes: 'Inventory note',
      method: 'horizontal',
      distance: 18,
      clinometerPercent: 50,
      terrainSlopePercent: 10,
      observerHeight: 1.7,
      horizontalDistance: 18,
      clinometerAngle: 26.57,
      terrainAngle: 5.71,
      terrainElevationDifference: 1.8,
      estimatedHeight: 16.4,
      methodDescription: 'Stored calculation formula',
      latitude: 40.1,
      longitude: -3.2,
      phytosanitaryStatus: 'good',
      treeType: 'broadleaf',
      ontogeneticAge: 'adult',
      trunkDiameters: [42.5],
      trunkIds: ['trunk-oak-1'],
    },
    {
      id: 'measurement-pine',
      treeId: 'Inventory pine',
      species: {
        ifnCode: 2,
        scientificName: 'Pinus pinea',
        commonName: 'Stone pine',
      },
      measurementType: 'manual',
      estimatedHeight: 8,
      trunkDiameters: [],
      trunkIds: [],
    },
  ];
  const workPlans = [
    {
      id: 'oak-plan-1',
      title: 'Oak annual plan',
      date: '2026-12-28',
      tree: {
        inventoryMeasurementId: 'measurement-oak',
        treeId: 'Assessment oak',
        genus: 'Quercus',
        scientificName: 'Quercus robur',
        commonName: 'Oak',
        latitude: '40.11',
        longitude: '-3.21',
      },
      manager: {
        name: 'Lead manager',
        dni: 'DNI-1',
        familyPhone: '555-0101',
        signature: 'Manager signature',
      },
      workers: [{
        name: 'Field worker',
        dni: 'DNI-2',
        familyPhone: '555-0102',
        signature: 'Worker signature',
      }],
      assessment: {
        conditions: {
          crown: { condition: 'good', observations: 'Full crown' },
          baseTrunk: { condition: 'bad', observations: 'Visible crack' },
          rootsEnvironment: { condition: 'good', observations: 'Stable roots' },
        },
        health: 'reduced',
        stability: 'dangerous',
        anomalies: ['cracks', 'canker'],
        observations: 'Reassess after pruning',
      },
      work: {
        tasks: ['pruning'],
        platformReasons: ['areaAccess'],
        risks: ['vehicleTraffic'],
        targets: 'Nearby fence',
        otherRisks: 'Uneven ground',
      },
      equipment: {
        checks: {
          climbing: 'yes',
          pruning: 'no',
          chainsaws: 'yes',
          felling: 'no',
        },
        supplies: ['water', 'ppe'],
      },
      meeting: {
        topics: ['workToPerform', 'emergencyPlan'],
        minimumThreePeople: 'yes',
        point: 'North gate',
      },
      finalSafe: 'yes',
      completionDate: '2026-12-30',
      createdAt: '2026-12-28T08:00:00.000Z',
      updatedAt: '2026-12-28T09:00:00.000Z',
    },
    {
      id: 'oak-plan-2',
      title: 'Oak follow-up',
      date: '2026-12-29',
      tree: {
        inventoryMeasurementId: 'measurement-oak',
        treeId: 'Assessment oak follow-up',
        genus: 'Quercus',
        scientificName: 'Quercus robur',
        commonName: 'Oak',
      },
      assessment: {
        conditions: { crown: { condition: 'bad', observations: '' } },
        health: 'acceptable',
        stability: 'reduced',
        anomalies: [],
        observations: '',
      },
    },
    {
      id: 'pine-plan',
      title: 'Pine plan',
      tree: {
        inventoryMeasurementId: 'measurement-pine',
        treeId: 'Assessment pine',
        genus: 'Pinus',
        scientificName: 'Pinus pinea',
        commonName: 'Stone pine',
      },
      assessment: {
        conditions: {},
        health: 'optimal',
        stability: 'acceptable',
        anomalies: ['fungus'],
        observations: 'Check the trunk',
      },
    },
    {
      id: 'unlinked-plan',
      title: 'Unlinked plan',
      tree: {
        inventoryMeasurementId: null,
        treeId: 'Unlinked tree',
        genus: 'Acer',
        scientificName: 'Acer campestre',
        commonName: 'Field maple',
      },
      assessment: {
        conditions: {},
        anomalies: [],
      },
    },
  ];

  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.localStorage = dom.window.localStorage;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { geolocation: undefined },
  });
  localStorage.setItem('treeMeasurements', JSON.stringify(measurements));
  localStorage.setItem('treeWorkPlans', JSON.stringify(workPlans));
  i18n.setLanguage('es', { persist: false });

  try {
    await import(`../js/app.js?table-assessment=${Date.now()}`);
    const { document } = dom.window;
    const headers = [...document.querySelectorAll('#measurementTableHead [data-column]')];
    const columns = headers.map((header) => header.dataset.column);
    const rows = [...document.querySelectorAll('#measurementTableBody tr')];
    const cell = (row, column) => row.querySelector(`[data-column="${column}"]`).textContent;
    const oakRow = rows.find((row) => cell(row, 'treeId') === 'Inventory oak');
    const pineRow = rows.find((row) => cell(row, 'treeId') === 'Inventory pine');
    const unlinkedRow = rows.find((row) => cell(row, 'assessment-1-treeId') === 'Unlinked tree');

    const retainedMeasurementColumns = [
      'treeId',
      'scientificName',
      'commonName',
      'date',
      'notes',
      'estimatedHeight',
      'latitude',
      'longitude',
      'phytosanitaryStatus',
      'treeType',
      'ontogeneticAge',
      'trunkDiameters',
    ];
    assert.ok(retainedMeasurementColumns.every((column) => columns.includes(column)));
    const excludedFields = [
      'method',
      'distance',
      'clinometerPercent',
      'terrainSlopePercent',
      'observerHeight',
      'measurementType',
      'formula',
      'speciesIfnCode',
      'horizontalDistance',
      'clinometerAngle',
      'terrainAngle',
      'elevationDifference',
      'recordId',
      'trunkIds',
      'assessment-1-workPlanId',
      'assessment-1-inventoryMeasurementId',
    ];
    assert.deepEqual(columns.filter((column) => excludedFields.includes(column)), []);
    assert.ok(columns.includes('assessment-1-treeId'));
    assert.ok(columns.includes('assessment-1-title'));
    assert.ok(columns.includes('assessment-1-managerName'));
    assert.ok(columns.includes('assessment-1-workers'));
    assert.ok(columns.includes('assessment-1-tasks'));
    assert.ok(columns.includes('assessment-1-equipment-climbing'));
    assert.ok(columns.includes('assessment-1-meetingPoint'));
    const retainedPlanColumns = [
      'title',
      'date',
      'treeId',
      'genus',
      'scientificName',
      'commonName',
      'latitude',
      'longitude',
      'managerName',
      'managerDni',
      'managerFamilyPhone',
      'managerSignature',
      'workers',
      'crownCondition',
      'crownObservations',
      'baseTrunkCondition',
      'baseTrunkObservations',
      'rootsEnvironmentCondition',
      'rootsEnvironmentObservations',
      'health',
      'stability',
      ...[
        'cracks',
        'cavities',
        'dryLeaves',
        'fungus',
        'canker',
        'adventitiousRoots',
        'groundHeave',
        'dangerousPests',
        'crownDecline',
      ].map((key) => `anomaly-${key}`),
      'generalObservations',
      'tasks',
      'platformReasons',
      'risks',
      'targets',
      'otherRisks',
      'equipment-climbing',
      'equipment-pruning',
      'equipment-chainsaws',
      'equipment-felling',
      'supplies',
      'meetingTopics',
      'minimumThreePeople',
      'meetingPoint',
      'finalSafe',
      'completionDate',
      'createdAt',
      'updatedAt',
    ];
    assert.ok(retainedPlanColumns.every((column) => (
      columns.includes(`assessment-1-${column}`)
    )));
    assert.equal(rows.length, 3);

    assert.equal(cell(oakRow, 'scientificName'), 'Quercus robur');
    assert.equal(cell(oakRow, 'commonName'), 'English oak');
    assert.equal(oakRow.querySelector('[data-column="measurementType"]'), null);
    assert.equal(cell(oakRow, 'date'), i18n.formatDate('2026-12-27'));
    assert.equal(cell(oakRow, 'notes'), 'Inventory note');
    assert.equal(cell(oakRow, 'estimatedHeight'), '16,40 m');
    assert.equal(oakRow.querySelector('[data-column="formula"]'), null);
    assert.equal(cell(oakRow, 'phytosanitaryStatus'), 'Bueno');
    assert.equal(cell(oakRow, 'treeType'), 'Frondosa');
    assert.equal(cell(oakRow, 'ontogeneticAge'), 'Adulto');
    assert.match(cell(oakRow, 'trunkDiameters'), /42,5 cm/);

    assert.equal(cell(oakRow, 'assessment-1-title'), 'Oak annual plan');
    assert.equal(cell(oakRow, 'assessment-1-treeId'), 'Assessment oak');
    assert.equal(cell(oakRow, 'assessment-1-genus'), 'Quercus');
    assert.equal(cell(oakRow, 'assessment-1-scientificName'), 'Quercus robur');
    assert.equal(cell(oakRow, 'assessment-1-commonName'), 'Oak');
    assert.equal(cell(oakRow, 'assessment-1-latitude'), '40.11');
    assert.equal(cell(oakRow, 'assessment-1-crownCondition'), 'Buen estado');
    assert.equal(cell(oakRow, 'assessment-1-crownObservations'), 'Full crown');
    assert.equal(cell(oakRow, 'assessment-1-baseTrunkCondition'), 'Mal estado');
    assert.equal(cell(oakRow, 'assessment-1-baseTrunkObservations'), 'Visible crack');
    assert.equal(cell(oakRow, 'assessment-1-rootsEnvironmentObservations'), 'Stable roots');
    assert.equal(cell(oakRow, 'assessment-1-health'), 'Reducido');
    assert.equal(cell(oakRow, 'assessment-1-stability'), 'Peligroso');
    assert.equal(cell(oakRow, 'assessment-1-anomaly-cracks'), 'Sí');
    assert.equal(cell(oakRow, 'assessment-1-anomaly-cavities'), 'No');
    assert.equal(cell(oakRow, 'assessment-1-anomaly-canker'), 'Sí');
    assert.equal(cell(oakRow, 'assessment-1-generalObservations'), 'Reassess after pruning');
    assert.equal(cell(oakRow, 'assessment-1-managerName'), 'Lead manager');
    assert.equal(cell(oakRow, 'assessment-1-managerDni'), 'DNI-1');
    assert.equal(cell(oakRow, 'assessment-1-managerFamilyPhone'), '555-0101');
    assert.equal(cell(oakRow, 'assessment-1-managerSignature'), 'Manager signature');
    const workersCell = cell(oakRow, 'assessment-1-workers');
    assert.equal(
      workersCell,
      `${i18n.t('plan.workerNumber', { number: 1 })}: Field worker; ${i18n.t('plan.dni')}: DNI-2; ${i18n.t('plan.familyPhone')}: 555-0102; ${i18n.t('plan.workerSignature')}: Worker signature`,
    );
    assert.doesNotMatch(workersCell, /[\[\]{}"]/);
    assert.equal(cell(oakRow, 'assessment-1-tasks'), 'Poda');
    assert.equal(cell(oakRow, 'assessment-1-platformReasons'), 'Imposibilidad de acceso a la zona de trabajo');
    assert.equal(cell(oakRow, 'assessment-1-risks'), 'Tráfico de vehículos');
    assert.equal(cell(oakRow, 'assessment-1-targets'), 'Nearby fence');
    assert.equal(cell(oakRow, 'assessment-1-otherRisks'), 'Uneven ground');
    assert.equal(cell(oakRow, 'assessment-1-equipment-climbing'), 'Sí');
    assert.equal(cell(oakRow, 'assessment-1-equipment-pruning'), 'No');
    assert.equal(cell(oakRow, 'assessment-1-supplies'), 'Agua; EPIs necesarios');
    assert.equal(cell(oakRow, 'assessment-1-meetingTopics'), 'Trabajo a realizar; Plan de emergencia');
    assert.equal(cell(oakRow, 'assessment-1-minimumThreePeople'), 'Sí');
    assert.equal(cell(oakRow, 'assessment-1-meetingPoint'), 'North gate');
    assert.equal(cell(oakRow, 'assessment-1-finalSafe'), 'Sí');
    assert.equal(cell(oakRow, 'assessment-1-completionDate'), i18n.formatDate('2026-12-30'));
    assert.equal(
      cell(oakRow, 'assessment-1-createdAt'),
      i18n.formatDate('2026-12-28T08:00:00.000Z', { dateStyle: 'medium', timeStyle: 'short' }),
    );
    assert.equal(
      cell(oakRow, 'assessment-1-updatedAt'),
      i18n.formatDate('2026-12-28T09:00:00.000Z', { dateStyle: 'medium', timeStyle: 'short' }),
    );
    assert.equal(oakRow.querySelector('button[data-action="edit"]').dataset.id, 'measurement-oak');

    assert.equal(cell(oakRow, 'assessment-2-treeId'), 'Assessment oak follow-up');
    assert.equal(cell(oakRow, 'assessment-2-crownCondition'), 'Mal estado');
    assert.equal(cell(oakRow, 'assessment-2-crownObservations'), '');
    assert.equal(cell(oakRow, 'assessment-2-anomaly-cracks'), 'No');
    assert.equal(cell(oakRow, 'assessment-2-generalObservations'), '');

    assert.equal(cell(pineRow, 'assessment-1-title'), 'Pine plan');
    assert.equal(cell(pineRow, 'assessment-1-treeId'), 'Assessment pine');
    assert.equal(cell(pineRow, 'assessment-1-anomaly-fungus'), 'Sí');
    assert.equal(cell(pineRow, 'scientificName'), 'Pinus pinea');
    assert.equal(cell(pineRow, 'commonName'), 'Stone pine');
    assert.equal(cell(pineRow, 'assessment-2-treeId'), '');

    assert.equal(cell(unlinkedRow, 'treeId'), '');
    assert.equal(cell(unlinkedRow, 'assessment-1-title'), 'Unlinked plan');
    assert.equal(cell(unlinkedRow, 'assessment-1-treeId'), 'Unlinked tree');
    assert.equal(cell(unlinkedRow, 'assessment-1-anomaly-cracks'), 'No');
  } finally {
    i18n.setLanguage(previous.language, { persist: false });
    if (previous.window === undefined) delete globalThis.window;
    else globalThis.window = previous.window;
    if (previous.document === undefined) delete globalThis.document;
    else globalThis.document = previous.document;
    if (previous.localStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous.localStorage;
    if (previous.navigator) {
      Object.defineProperty(globalThis, 'navigator', previous.navigator);
    } else {
      delete globalThis.navigator;
    }
    dom.window.close();
  }
});
