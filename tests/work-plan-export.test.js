import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { JSDOM } from 'jsdom';

import { exportMeasurementsToXlsx } from '../js/excel.js';
import { i18n } from '../js/i18n.js';
import {
  loadDraft,
  loadWorkPlans,
  loadWorkPlansForExport,
  WORK_PLAN_DRAFT_KEY,
} from '../js/operation-storage.js';
import { initializeWorkPlanFeature } from '../js/work-plan.js';

test('real tree-assessment form draft reaches its matching cells in the generated xlsx', async () => {
  const dom = new JSDOM(`
    <body><section id="workPlanView"></section></body>
  `, { url: 'https://example.test/', pretendToBeVisual: true });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    localStorage: globalThis.localStorage,
    language: i18n.getLanguage(),
  };
  let downloadedBlob;
  const measurements = [{
    id: 'measurement-oak',
    treeId: 'Oak',
    date: '2026-12-27',
    speciesScientificName: 'Quercus robur',
    speciesCommonName: 'English oak',
    latitude: 40.1,
    longitude: -3.2,
  }];
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.localStorage = dom.window.localStorage;
  dom.window.ExcelJS = ExcelJS;
  dom.window.URL.createObjectURL = (blob) => {
    downloadedBlob = blob;
    return 'blob:work-plan-export';
  };
  dom.window.URL.revokeObjectURL = () => {};
  dom.window.HTMLAnchorElement.prototype.click = () => {};
  i18n.setLanguage('es', { persist: false });

  try {
    initializeWorkPlanFeature({ getMeasurements: () => measurements });
    const form = dom.window.document.getElementById('workPlanForm');
    form.querySelector('[name="date"]').value = '2026-12-27';
    form.querySelector('[name="inventoryMeasurementId"]').value = 'measurement-oak';
    form.querySelector('[name="inventoryMeasurementId"]').dispatchEvent(
      new dom.window.Event('change', { bubbles: true }),
    );

    for (const [name, value] of [
      ['crownCondition', 'good'],
      ['baseTrunkCondition', 'bad'],
      ['rootsEnvironmentCondition', 'good'],
      ['treeHealth', 'dead'],
      ['treeStability', 'dangerous'],
    ]) {
      form.querySelector(`[name="${name}"][value="${value}"]`).checked = true;
    }
    for (const [name, value] of [
      ['crownObservations', 'Balanced crown'],
      ['baseTrunkObservations', 'Visible crack'],
      ['rootsEnvironmentObservations', 'Roots are stable'],
      ['generalObservations', 'Reinspect after pruning'],
    ]) {
      form.querySelector(`[name="${name}"]`).value = value;
    }
    const selectedAnomalies = new Set(['cracks', 'fungus', 'crownDecline']);
    for (const checkbox of form.querySelectorAll('[name="anomalies"]')) {
      checkbox.checked = selectedAnomalies.has(checkbox.value);
    }
    form.dispatchEvent(new dom.window.Event('input', { bubbles: true }));

    assert.deepEqual(loadWorkPlans(), []);
    const draft = loadDraft(WORK_PLAN_DRAFT_KEY);
    assert.deepEqual(draft.assessment.conditions, {
      crown: { condition: 'good', observations: 'Balanced crown' },
      baseTrunk: { condition: 'bad', observations: 'Visible crack' },
      rootsEnvironment: { condition: 'good', observations: 'Roots are stable' },
    });
    assert.deepEqual(draft.assessment.anomalies, [...selectedAnomalies]);
    assert.equal(draft.assessment.health, 'dead');
    assert.equal(draft.assessment.stability, 'dangerous');

    const workPlansForExport = loadWorkPlansForExport();
    assert.equal(workPlansForExport.length, 1);
    assert.deepEqual(workPlansForExport[0].assessment, draft.assessment);
    await exportMeasurementsToXlsx(measurements, workPlansForExport);

    assert.ok(downloadedBlob);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await downloadedBlob.arrayBuffer());
    assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ['Mediciones']);
    const worksheet = workbook.getWorksheet('Mediciones');
    const headers = worksheet.getRow(1).values.slice(1);
    const row = worksheet.getRow(2);
    const groupHeader = (key) => (
      `${i18n.t('export.assessmentNumber', { number: 1 })} — ${i18n.t(key)}`
    );
    const conditionHeader = (key) => (
      `${groupHeader(`plan.${key}`)} — ${i18n.t('plan.condition')}`
    );
    const observationHeader = (key) => (
      `${groupHeader(`plan.${key}`)} — ${i18n.t('plan.observations')}`
    );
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
    const valueFor = (header) => row.getCell(headers.indexOf(header) + 1).value ?? '';

    assert.equal(valueFor(groupHeader('export.inventoryMeasurementId')), 'measurement-oak');
    assert.equal(valueFor(groupHeader('plan.date')), '2026-12-27');
    assert.equal(valueFor(i18n.t('export.measurementRecordId')), 'measurement-oak');
    assert.equal(valueFor(i18n.t('export.treeId')), 'Oak');
    assert.equal(valueFor(groupHeader('plan.treeId')), 'Oak');
    assert.equal(valueFor(groupHeader('plan.genus')), 'Quercus');
    assert.equal(valueFor(groupHeader('plan.scientificName')), 'Quercus robur');
    assert.equal(valueFor(groupHeader('plan.commonName')), 'English oak');
    assert.equal(valueFor(conditionHeader('crown')), i18n.t('plan.conditionGood'));
    assert.equal(valueFor(observationHeader('crown')), 'Balanced crown');
    assert.equal(valueFor(conditionHeader('baseTrunk')), i18n.t('plan.conditionBad'));
    assert.equal(valueFor(observationHeader('baseTrunk')), 'Visible crack');
    assert.equal(valueFor(conditionHeader('rootsEnvironment')), i18n.t('plan.conditionGood'));
    assert.equal(valueFor(observationHeader('rootsEnvironment')), 'Roots are stable');
    assert.equal(valueFor(groupHeader('plan.health')), i18n.t('plan.healthDead'));
    assert.equal(valueFor(groupHeader('plan.stability')), i18n.t('plan.stabilityDangerous'));
    assert.deepEqual(
      anomalyKeys.map((key) => valueFor(groupHeader(`plan.anomaly${key}`))),
      anomalyKeys.map((key) => selectedAnomalies.has(key[0].toLowerCase() + key.slice(1))),
    );
    assert.equal(valueFor(groupHeader('plan.generalObservations')), 'Reinspect after pruning');
  } finally {
    i18n.setLanguage(previous.language, { persist: false });
    if (previous.window === undefined) delete globalThis.window;
    else globalThis.window = previous.window;
    if (previous.document === undefined) delete globalThis.document;
    else globalThis.document = previous.document;
    if (previous.localStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous.localStorage;
    dom.window.close();
  }
});
