import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { dictionaries, i18n } from '../js/i18n.js';
import {
  EMERGENCY_INFO_DRAFT_KEY,
  EMERGENCY_INFO_STORAGE_KEY,
  WORK_PLAN_DRAFT_KEY,
  WORK_PLAN_STORAGE_KEY,
  clearDraft,
  deleteEmergencySheet,
  deleteWorkPlan,
  loadDraft,
  loadEmergencySheets,
  loadWorkPlans,
  loadWorkPlansForExport,
  saveDraft,
  saveEmergencySheet,
  saveWorkPlan,
  validateEmergencySheet,
  validateWorkPlan,
} from '../js/operation-storage.js';
import { initializeEmergencyInfoFeature } from '../js/emergency-info.js';
import { initializeWorkPlanFeature } from '../js/work-plan.js';

function createWorkPlan(overrides = {}) {
  return {
    date: '2026-12-27',
    manager: { name: 'Responsable' },
    workers: [{ name: 'Trabajador' }],
    finalSafe: 'yes',
    completionDate: '2026-12-27',
    ...overrides,
  };
}

test('work plans and emergency sheets validate required fields and coordinate pairs', () => {
  assert.equal(validateWorkPlan(createWorkPlan()).valid, true);
  assert.deepEqual(validateWorkPlan(createWorkPlan({
    workers: Array.from({ length: 6 }, (_value, index) => ({ name: `Worker ${index}` })),
  })).errors.workers, 'operations.maxWorkers');
  assert.equal(validateWorkPlan(createWorkPlan({ finalSafe: '' })).errors.finalSafe, 'operations.required');

  const validSheet = {
    callerName: 'Operario',
    situation: 'Lesión',
    province: 'Madrid',
    locality: 'Madrid',
    latitude: '40,4168',
    longitude: '-3,7038',
  };
  assert.equal(validateEmergencySheet(validSheet).valid, true);
  assert.equal(validateEmergencySheet({ ...validSheet, longitude: '' }).valid, false);
  assert.equal(validateEmergencySheet({ ...validSheet, latitude: '91' }).valid, false);
});

test('operation records and drafts persist independently and support updates and deletion', () => {
  const dom = new JSDOM('', { url: 'https://example.test/' });
  const { localStorage } = dom.window;
  const plan = saveWorkPlan({ title: 'Plan 1' }, localStorage);
  const updatedPlan = saveWorkPlan({ ...plan, title: 'Plan actualizado' }, localStorage);
  const sheet = saveEmergencySheet({ title: 'Ficha 1' }, localStorage);

  assert.equal(loadWorkPlans(localStorage).length, 1);
  assert.equal(loadWorkPlans(localStorage)[0].title, 'Plan actualizado');
  assert.equal(loadEmergencySheets(localStorage).length, 1);
  saveDraft(WORK_PLAN_DRAFT_KEY, { text: 'plan' }, localStorage);
  saveDraft(EMERGENCY_INFO_DRAFT_KEY, { text: 'emergencia' }, localStorage);
  assert.deepEqual(loadDraft(WORK_PLAN_DRAFT_KEY, localStorage), { text: 'plan' });
  assert.deepEqual(loadDraft(EMERGENCY_INFO_DRAFT_KEY, localStorage), { text: 'emergencia' });
  assert.ok(localStorage.getItem(WORK_PLAN_STORAGE_KEY));
  assert.ok(localStorage.getItem(EMERGENCY_INFO_STORAGE_KEY));

  clearDraft(WORK_PLAN_DRAFT_KEY, localStorage);
  deleteWorkPlan(updatedPlan.id, localStorage);
  deleteEmergencySheet(sheet.id, localStorage);
  assert.equal(loadDraft(WORK_PLAN_DRAFT_KEY, localStorage), null);
  assert.deepEqual(loadWorkPlans(localStorage), []);
  assert.deepEqual(loadEmergencySheets(localStorage), []);
  dom.window.close();
});

test('work-plan export includes the active draft and replaces its saved version without duplication', () => {
  const dom = new JSDOM('', { url: 'https://example.test/' });
  const { localStorage } = dom.window;
  const saved = saveWorkPlan(createWorkPlan({
    id: 'plan-1',
    tree: { inventoryMeasurementId: 'measurement-1', treeId: 'Oak' },
  }), localStorage);
  const editedDraft = {
    ...saved,
    title: 'Edited draft',
    assessment: { health: 'reduced' },
  };
  saveDraft(WORK_PLAN_DRAFT_KEY, editedDraft, localStorage);

  assert.deepEqual(loadWorkPlansForExport(localStorage), [editedDraft]);
  assert.deepEqual(loadWorkPlans(localStorage), [saved]);

  const newDraft = createWorkPlan({
    tree: { inventoryMeasurementId: 'measurement-2', treeId: 'Pine' },
    assessment: { health: 'optimal' },
  });
  saveDraft(WORK_PLAN_DRAFT_KEY, newDraft, localStorage);
  assert.deepEqual(loadWorkPlansForExport(localStorage), [newDraft, saved]);

  clearDraft(WORK_PLAN_DRAFT_KEY, localStorage);
  assert.deepEqual(loadWorkPlansForExport(localStorage), [saved]);
  dom.window.close();
});

test('all operation labels used by the modules exist in every language', async () => {
  for (const file of ['work-plan.js', 'emergency-info.js', 'operation-ui.js', 'operation-storage.js']) {
    const source = await readFile(new URL(`../js/${file}`, import.meta.url), 'utf8');
    const keys = new Set(
      [...source.matchAll(/['"]((?:workspace|operations|plan|emergency)\.[\w.]+)['"]/g)]
        .map((match) => match[1]),
    );
    for (const [language, dictionary] of Object.entries(dictionaries)) {
      for (const key of keys) {
        assert.ok(Object.hasOwn(dictionary, key), `Missing ${language} operation translation: ${key}`);
      }
    }
  }
});

test('emergency call-script translations contain only replaceable user-field tokens', () => {
  const expectedTokens = ['callerName', 'location', 'situation'];
  for (const [language, dictionary] of Object.entries(dictionaries)) {
    const tokens = [...dictionary['emergency.callScriptTemplate'].matchAll(/\[([^\]]+)\]/g)]
      .map(([, token]) => token)
      .sort();
    assert.deepEqual(tokens, expectedTokens, language);
  }
});

test('the forms preserve tree snapshots, allow repeated plans and generate both reports', async () => {
  const dom = new JSDOM(`
    <body>
      <section id="workPlanView"></section>
      <section id="emergencyInfoView"></section>
    </body>
  `, { url: 'https://example.test/', pretendToBeVisual: true });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    localStorage: globalThis.localStorage,
    language: i18n.getLanguage(),
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
  };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.localStorage = dom.window.localStorage;
  let printCalls = 0;
  dom.window.print = () => { printCalls += 1; };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { geolocation: undefined },
  });

  try {
    const measurements = [{
      id: 'measurement-1',
      treeId: 'Árbol 7',
      date: '2026-12-26',
      speciesScientificName: 'Quercus ilex',
      speciesCommonName: 'Encina',
      latitude: 40.4,
      longitude: -3.7,
    }];
    const workPlan = initializeWorkPlanFeature({ getMeasurements: () => measurements });
    const emergency = initializeEmergencyInfoFeature();
    const documentObject = dom.window.document;
    const planForm = documentObject.getElementById('workPlanForm');
    planForm.querySelector('[name="date"]').value = '2026-12-27';
    planForm.querySelector('[name="completionDate"]').value = '2026-12-27';
    planForm.querySelector('[name="inventoryMeasurementId"]').value = 'measurement-1';
    planForm.querySelector('[name="inventoryMeasurementId"]').dispatchEvent(
      new dom.window.Event('change', { bubbles: true }),
    );
    assert.equal(planForm.querySelector('[name="scientificName"]').value, 'Quercus ilex');
    assert.equal(planForm.querySelector('[name="treeLatitude"]').value, '40.4');
    planForm.querySelector('[name="managerName"]').value = 'Responsable';
    planForm.querySelector('[name="workerName"]').value = 'Trabajadora';
    planForm.querySelector('[name="workerDni"]').value = '12345678A';
    planForm.querySelector('[name="workerSignature"]').value = 'Firma';
    planForm.querySelector('[name="crownCondition"][value="good"]').checked = true;
    planForm.querySelector('[name="crownObservations"]').value = 'Copa equilibrada';
    planForm.querySelector('[name="baseTrunkCondition"][value="bad"]').checked = true;
    planForm.querySelector('[name="baseTrunkObservations"]').value = 'Fisura visible';
    planForm.querySelector('[name="rootsEnvironmentCondition"][value="good"]').checked = true;
    planForm.querySelector('[name="rootsEnvironmentObservations"]').value = 'Raíces estables';
    planForm.querySelector('[name="treeHealth"][value="optimal"]').checked = true;
    planForm.querySelector('[name="treeStability"][value="dangerous"]').checked = true;
    planForm.querySelector('[name="anomalies"][value="cracks"]').checked = true;
    planForm.querySelector('[name="anomalies"][value="dryLeaves"]').checked = true;
    planForm.querySelector('[name="generalObservations"]').value = 'Revisar tras la poda';
    planForm.querySelector('[name="finalSafe"][value="yes"]').checked = true;
    planForm.querySelector('[name="tasks"][value="pruning"]').checked = true;
    planForm.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.equal(loadDraft(WORK_PLAN_DRAFT_KEY).tree.commonName, 'Encina');
    planForm.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));

    let plans = loadWorkPlans();
    assert.equal(plans.length, 1);
    assert.equal(plans[0].tree.inventoryMeasurementId, 'measurement-1');
    assert.equal(plans[0].tree.scientificName, 'Quercus ilex');
    assert.equal(plans[0].workers[0].dni, '12345678A');
    assert.deepEqual(plans[0].assessment.conditions, {
      crown: { condition: 'good', observations: 'Copa equilibrada' },
      baseTrunk: { condition: 'bad', observations: 'Fisura visible' },
      rootsEnvironment: { condition: 'good', observations: 'Raíces estables' },
    });
    assert.equal(plans[0].assessment.health, 'optimal');
    assert.equal(plans[0].assessment.stability, 'dangerous');
    assert.deepEqual(plans[0].assessment.anomalies, ['cracks', 'dryLeaves']);
    assert.equal(plans[0].assessment.observations, 'Revisar tras la poda');
    const reportValues = [
      ...documentObject.querySelectorAll('#workPlanView .report-field dd'),
    ].map((field) => field.textContent);
    assert.equal(reportValues.filter((value) => value === '40.4').length, 1);
    assert.equal(reportValues.filter((value) => value === '-3.7').length, 1);
    const previousLanguage = i18n.getLanguage();
    i18n.setLanguage('en', { persist: false });
    workPlan.refresh();
    emergency.refresh();
    const formattedPlanDate = i18n.formatDate('2026-12-27');
    const planDateField = [...documentObject.querySelectorAll('#workPlanView .report-field')]
      .find((field) => field.querySelector('dt').textContent === 'Plan date');
    const completionDateField = [...documentObject.querySelectorAll('#workPlanView .report-field')]
      .find((field) => field.querySelector('dt').textContent === 'Work date');
    assert.equal(planDateField.querySelector('dd').textContent, formattedPlanDate);
    assert.equal(completionDateField.querySelector('dd').textContent, formattedPlanDate);
    assert.ok(documentObject.querySelector('#workPlanView .saved-record span').textContent
      .endsWith(formattedPlanDate));
    const planOption = documentObject.querySelector(
      `#emergencyInfoForm [name="associatedWorkPlanId"] option[value="${plans[0].id}"]`,
    );
    assert.ok(planOption.textContent.endsWith(formattedPlanDate));
    i18n.setLanguage(previousLanguage, { persist: false });
    workPlan.refresh();
    emergency.refresh();
    assert.equal(
      documentObject.querySelector('#workPlanView .report-content').textContent.includes('Poda'),
      true,
    );
    documentObject.querySelector('#workPlanView [data-action="print-plan"]').click();
    assert.equal(dom.window.document.body.dataset.printReport, 'work-plan');
    assert.equal(printCalls, 1);
    delete dom.window.document.body.dataset.printReport;

    documentObject.querySelector('[data-action="edit-plan"]').click();
    planForm.querySelector('[name="managerName"]').value = 'Responsable editado';
    planForm.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    plans = loadWorkPlans();
    assert.equal(plans.length, 1);
    assert.equal(plans[0].manager.name, 'Responsable editado');

    documentObject.querySelector('[data-action="new-plan"]').click();
    planForm.querySelector('[name="inventoryMeasurementId"]').value = 'measurement-1';
    planForm.querySelector('[name="inventoryMeasurementId"]').dispatchEvent(
      new dom.window.Event('change', { bubbles: true }),
    );
    planForm.querySelector('[name="managerName"]').value = 'Otra responsable';
    planForm.querySelector('[name="workerName"]').value = 'Otro trabajador';
    planForm.querySelector('[name="finalSafe"][value="no"]').checked = true;
    planForm.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(loadWorkPlans().length, 2);
    assert.equal(loadWorkPlans()[1].tree.treeId, 'Árbol 7');

    emergency.refresh();
    const emergencyForm = documentObject.getElementById('emergencyInfoForm');
    const associatedPlanId = loadWorkPlans()[0].id;
    emergencyForm.querySelector('[name="associatedWorkPlanId"]').value = associatedPlanId;
    emergencyForm.querySelector('[name="callerName"]').value = 'Ana';
    emergencyForm.querySelector('[name="situation"]').value = 'Lesión en una pierna';
    emergencyForm.querySelector('[name="province"]').value = 'Madrid';
    emergencyForm.querySelector('[name="locality"]').value = 'Madrid';
    emergencyForm.querySelector('[name="latitude"]').value = '40.4168';
    emergencyForm.querySelector('[name="longitude"]').value = '-3.7038';
    emergencyForm.querySelector('[name="address"]').value = 'Camino del Norte';
    emergencyForm.querySelector('[name="accessPoint"]').value = 'Entrada por el camino forestal';
    emergencyForm.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    const callScriptPreview = documentObject.querySelector(
      '#emergencyInfoView .workspace-form .emergency-call-script',
    );
    assert.match(callScriptPreview.textContent, /Me llamo Ana/);
    assert.match(callScriptPreview.textContent, /Camino del Norte, Madrid, Madrid/);
    assert.match(callScriptPreview.textContent, /le pasa Lesión en una pierna/);
    assert.doesNotMatch(callScriptPreview.textContent, /\[(callerName|location|situation)\]/);
    emergencyForm.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));

    const sheets = loadEmergencySheets();
    assert.equal(sheets.length, 1);
    assert.equal(sheets[0].associatedWorkPlanId, associatedPlanId);
    assert.equal(sheets[0].latitude, 40.4168);
    const emergencyReport = documentObject.querySelector('#emergencyInfoView .report-content');
    assert.match(emergencyReport.textContent, /112/);
    assert.match(emergencyReport.textContent, /Me llamo Ana/);
    assert.match(emergencyReport.textContent, /Nunca colgar el teléfono al 112/);
    assert.match(emergencyReport.textContent, /Entrada por el camino forestal/);
    assert.doesNotMatch(emergencyReport.textContent, /\[(callerName|location|situation)\]/);
    assert.ok(emergencyReport.querySelector('#emergencyReportMap'));
    assert.ok(emergencyReport.querySelector('.emergency-report-map-status'));
    i18n.setLanguage('en', { persist: false });
    emergency.refresh();
    assert.match(emergencyReport.textContent, /My name is Ana/);
    assert.match(emergencyReport.textContent, /Camino del Norte, Madrid, Madrid/);
    assert.doesNotMatch(emergencyReport.textContent, /\[(callerName|location|situation)\]/);
    i18n.setLanguage(previousLanguage, { persist: false });
    emergency.refresh();
    documentObject.querySelector('#emergencyInfoView [data-action="print-emergency"]').click();
    assert.equal(dom.window.document.body.dataset.printReport, 'emergency-info');
    assert.equal(printCalls, 2);
  } finally {
    dom.window.close();
    globalThis.window = previous.window;
    globalThis.document = previous.document;
    globalThis.localStorage = previous.localStorage;
    i18n.setLanguage(previous.language, { persist: false });
    if (previous.navigator) {
      Object.defineProperty(globalThis, 'navigator', previous.navigator);
    } else {
      delete globalThis.navigator;
    }
  }
});
