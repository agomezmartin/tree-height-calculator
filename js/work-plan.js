import { i18n } from './i18n.js';
import {
  WORK_PLAN_DRAFT_KEY,
  clearDraft,
  deleteWorkPlan,
  loadDraft,
  loadWorkPlans,
  saveDraft,
  saveWorkPlan,
  validateWorkPlan,
} from './operation-storage.js';
import {
  appendReportChecklist,
  appendReportFields,
  appendReportList,
  createActionButton,
  createChoiceGroup,
  createFieldset,
  createOperationField,
  createReport,
  createReportSection,
  selectedCheckboxValues,
  setCheckboxValues,
  setRadioValue,
} from './operation-ui.js';

export const CONDITION_CHOICES = [
  { value: 'good', labelKey: 'plan.conditionGood' },
  { value: 'bad', labelKey: 'plan.conditionBad' },
];
export const HEALTH_CHOICES = [
  { value: 'optimal', labelKey: 'plan.healthOptimal' },
  { value: 'acceptable', labelKey: 'plan.healthAcceptable' },
  { value: 'reduced', labelKey: 'plan.healthReduced' },
  { value: 'dead', labelKey: 'plan.healthDead' },
];
export const STABILITY_CHOICES = [
  { value: 'optimal', labelKey: 'plan.healthOptimal' },
  { value: 'acceptable', labelKey: 'plan.healthAcceptable' },
  { value: 'reduced', labelKey: 'plan.healthReduced' },
  { value: 'dangerous', labelKey: 'plan.stabilityDangerous' },
];
export const ANOMALIES = [
  ['cracks', 'plan.anomalyCracks'],
  ['cavities', 'plan.anomalyCavities'],
  ['dryLeaves', 'plan.anomalyDryLeaves'],
  ['fungus', 'plan.anomalyFungus'],
  ['canker', 'plan.anomalyCanker'],
  ['adventitiousRoots', 'plan.anomalyAdventitiousRoots'],
  ['groundHeave', 'plan.anomalyGroundHeave'],
  ['dangerousPests', 'plan.anomalyDangerousPests'],
  ['crownDecline', 'plan.anomalyCrownDecline'],
];
export const TASKS = [
  ['pruning', 'plan.taskPruning'],
  ['controlledFelling', 'plan.taskControlledFelling'],
  ['felling', 'plan.taskFelling'],
  ['inspection', 'plan.taskInspection'],
  ['support', 'plan.taskSupport'],
  ['endotherapy', 'plan.taskEndotherapy'],
  ['platform', 'plan.taskPlatform'],
  ['climbing', 'plan.taskClimbing'],
  ['groundCompaction', 'plan.taskGroundCompaction'],
  ['treeStructureDamage', 'plan.taskTreeStructureDamage'],
];
export const PLATFORM_REASONS = [
  ['areaAccess', 'plan.platformAreaAccess'],
  ['groupAccess', 'plan.platformGroupAccess'],
];
export const RISKS = [
  ['vehicleTraffic', 'plan.riskVehicleTraffic'],
  ['pedestrianTraffic', 'plan.riskPedestrianTraffic'],
  ['signage', 'plan.riskSignage'],
  ['powerLines', 'plan.riskPowerLines'],
  ['communicationDifficulty', 'plan.riskCommunicationDifficulty'],
  ['favorableWeather', 'plan.riskFavorableWeather'],
];
export const EQUIPMENT = [
  ['climbing', 'plan.equipmentClimbing'],
  ['pruning', 'plan.equipmentPruning'],
  ['chainsaws', 'plan.equipmentChainsaws'],
  ['felling', 'plan.equipmentFelling'],
];
export const SUPPLIES = [
  ['water', 'plan.supplyWater'],
  ['ppe', 'plan.supplyPpe'],
  ['firstAidKit', 'plan.supplyFirstAidKit'],
  ['chargedPhone', 'plan.supplyChargedPhone'],
  ['police', 'plan.supplyPolice'],
  ['emergencyVehicle', 'plan.supplyEmergencyVehicle'],
];
export const MEETING_TOPICS = [
  ['workToPerform', 'plan.meetingWork'],
  ['taskDistribution', 'plan.meetingTaskDistribution'],
  ['emergencyPlan', 'plan.meetingEmergencyPlan'],
  ['communication', 'plan.meetingCommunication'],
  ['meetingPoint', 'plan.meetingPointTopic'],
];
export const YES_NO = [
  { value: 'yes', labelKey: 'operations.yes' },
  { value: 'no', labelKey: 'operations.no' },
];

function appendChoiceSet(documentObject, parent, titleKey, name, choices, type = 'checkbox', required = false) {
  const group = createChoiceGroup(documentObject, { titleKey, name, choices, type, required });
  parent.append(group.fieldset);
  return group;
}

function getField(form, name) {
  return form.querySelector(`[name="${name}"]`);
}

function readForm(form) {
  const workers = [...form.querySelectorAll('[data-worker-row]')].map((row) => ({
    name: row.querySelector('[name="workerName"]').value.trim(),
    dni: row.querySelector('[name="workerDni"]').value.trim(),
    familyPhone: row.querySelector('[name="workerFamilyPhone"]').value.trim(),
    signature: row.querySelector('[name="workerSignature"]').value.trim(),
  }));
  const activeWorkers = workers.filter((worker) => Object.values(worker).some(Boolean));
  const manager = {
    name: getField(form, 'managerName').value.trim(),
    dni: getField(form, 'managerDni').value.trim(),
    familyPhone: getField(form, 'managerFamilyPhone').value.trim(),
    signature: getField(form, 'managerSignature').value.trim(),
  };
  const equipmentChecks = Object.fromEntries(
    EQUIPMENT.map(([key]) => [key, form.querySelector(`[name="equipment-${key}"]:checked`)?.value ?? '']),
  );
  const conditions = Object.fromEntries(
    ['crown', 'baseTrunk', 'rootsEnvironment'].map((key) => [
      key,
      {
        condition: form.querySelector(`[name="${key}Condition"]:checked`)?.value ?? '',
        observations: getField(form, `${key}Observations`).value.trim(),
      },
    ]),
  );
  const tree = {
    inventoryMeasurementId: getField(form, 'inventoryMeasurementId').value || null,
    treeId: getField(form, 'treeId').value.trim(),
    genus: getField(form, 'genus').value.trim(),
    scientificName: getField(form, 'scientificName').value.trim(),
    commonName: getField(form, 'commonName').value.trim(),
    latitude: getField(form, 'treeLatitude').value.trim(),
    longitude: getField(form, 'treeLongitude').value.trim(),
  };

  return {
    id: getField(form, 'recordId').value || null,
    title: tree.treeId || i18n.t('plan.untitledTree'),
    date: getField(form, 'date').value,
    tree,
    manager,
    workers: activeWorkers,
    assessment: {
      conditions,
      health: form.querySelector('[name="treeHealth"]:checked')?.value ?? '',
      stability: form.querySelector('[name="treeStability"]:checked')?.value ?? '',
      anomalies: selectedCheckboxValues(form, 'anomalies'),
      observations: getField(form, 'generalObservations').value.trim(),
    },
    work: {
      tasks: selectedCheckboxValues(form, 'tasks'),
      platformReasons: selectedCheckboxValues(form, 'platformReasons'),
      risks: selectedCheckboxValues(form, 'risks'),
      targets: getField(form, 'targets').value.trim(),
      otherRisks: getField(form, 'otherRisks').value.trim(),
    },
    equipment: {
      checks: equipmentChecks,
      supplies: selectedCheckboxValues(form, 'supplies'),
    },
    meeting: {
      topics: selectedCheckboxValues(form, 'meetingTopics'),
      minimumThreePeople: form.querySelector('[name="minimumThreePeople"]:checked')?.value ?? '',
      point: getField(form, 'meetingPoint').value.trim(),
    },
    finalSafe: form.querySelector('[name="finalSafe"]:checked')?.value ?? '',
    completionDate: getField(form, 'completionDate').value,
  };
}

function setValue(form, name, value) {
  const input = getField(form, name);
  if (input) input.value = value ?? '';
}

function fillForm(form, plan) {
  setValue(form, 'recordId', plan.id);
  setValue(form, 'date', plan.date);
  setValue(form, 'inventoryMeasurementId', plan.tree?.inventoryMeasurementId);
  for (const key of ['treeId', 'genus', 'scientificName', 'commonName', 'latitude', 'longitude']) {
    setValue(form, `tree${key[0].toUpperCase()}${key.slice(1)}`, plan.tree?.[key]);
  }
  for (const key of ['name', 'dni', 'familyPhone', 'signature']) {
    setValue(form, `manager${key[0].toUpperCase()}${key.slice(1)}`, plan.manager?.[key]);
  }
  const rows = [...form.querySelectorAll('[data-worker-row]')];
  rows.forEach((row, index) => {
    const worker = plan.workers?.[index] ?? {};
    for (const [key, field] of [
      ['name', 'workerName'],
      ['dni', 'workerDni'],
      ['familyPhone', 'workerFamilyPhone'],
      ['signature', 'workerSignature'],
    ]) {
      row.querySelector(`[name="${field}"]`).value = worker[key] ?? '';
    }
  });
  for (const key of ['crown', 'baseTrunk', 'rootsEnvironment']) {
    setRadioValue(form, `${key}Condition`, plan.assessment?.conditions?.[key]?.condition ?? '');
    setValue(form, `${key}Observations`, plan.assessment?.conditions?.[key]?.observations);
  }
  setRadioValue(form, 'treeHealth', plan.assessment?.health);
  setRadioValue(form, 'treeStability', plan.assessment?.stability);
  setCheckboxValues(form, 'anomalies', plan.assessment?.anomalies);
  setValue(form, 'generalObservations', plan.assessment?.observations);
  setCheckboxValues(form, 'tasks', plan.work?.tasks);
  setCheckboxValues(form, 'platformReasons', plan.work?.platformReasons);
  setCheckboxValues(form, 'risks', plan.work?.risks);
  setValue(form, 'targets', plan.work?.targets);
  setValue(form, 'otherRisks', plan.work?.otherRisks);
  for (const [key] of EQUIPMENT) setRadioValue(form, `equipment-${key}`, plan.equipment?.checks?.[key]);
  setCheckboxValues(form, 'supplies', plan.equipment?.supplies);
  setCheckboxValues(form, 'meetingTopics', plan.meeting?.topics);
  setRadioValue(form, 'minimumThreePeople', plan.meeting?.minimumThreePeople);
  setValue(form, 'meetingPoint', plan.meeting?.point);
  setRadioValue(form, 'finalSafe', plan.finalSafe);
  setValue(form, 'completionDate', plan.completionDate);
}

function selectedLabel(keyPrefix, value) {
  if (!value) return i18n.t('common.notAvailable');
  if (value === 'yes') return i18n.t('operations.yes');
  if (value === 'no') return i18n.t('operations.no');
  return i18n.t(`${keyPrefix}.${value}`);
}

function choiceLabel(choices, value) {
  const choice = choices.find((item) => item.value === value);
  return choice ? i18n.t(choice.labelKey) : i18n.t('common.notAvailable');
}

function setNumberedTranslation(element, key, number) {
  element.dataset.i18nDynamic = key;
  element.dataset.i18nParameters = JSON.stringify({ number });
  element.textContent = i18n.t(key, { number });
}

function renderPlanReport(documentObject, reportElement, plan) {
  const report = createReport(documentObject, 'plan.reportTitle');
  const generated = report.querySelector('[data-report-generated]');
  generated.textContent = `${i18n.t('operations.generatedOn')}: ${i18n.formatDate(new Date().toISOString())}`;
  const planDate = i18n.formatDate(plan.date);
  const completionDate = i18n.formatDate(plan.completionDate);

  const identity = createReportSection(documentObject, report, 'plan.sectionWorkers');
  appendReportFields(documentObject, identity, [
    ['plan.date', planDate],
    ['plan.linkedTree', plan.tree?.treeId],
    ['plan.genus', plan.tree?.genus],
    ['plan.scientificName', plan.tree?.scientificName],
    ['plan.commonName', plan.tree?.commonName],
    ['gps.latitude', plan.tree?.latitude],
    ['gps.longitude', plan.tree?.longitude],
    ['plan.managerName', plan.manager?.name],
    ['plan.managerDni', plan.manager?.dni],
    ['plan.managerFamilyPhone', plan.manager?.familyPhone],
    ['plan.managerSignature', plan.manager?.signature],
  ]);
  for (const [index, worker] of (plan.workers ?? []).entries()) {
    const workerSection = createReportSection(documentObject, report, 'plan.worker');
    setNumberedTranslation(workerSection.querySelector('h3'), 'plan.workerNumber', index + 1);
    appendReportFields(documentObject, workerSection, [
      ['plan.workerName', worker.name],
      ['plan.dni', worker.dni],
      ['plan.familyPhone', worker.familyPhone],
      ['plan.workerSignature', worker.signature],
    ]);
  }

  const assessment = createReportSection(documentObject, report, 'plan.sectionAssessment');
  for (const [key, titleKey] of [
    ['crown', 'plan.crown'],
    ['baseTrunk', 'plan.baseTrunk'],
    ['rootsEnvironment', 'plan.rootsEnvironment'],
  ]) {
    const group = createReportSection(documentObject, assessment, titleKey);
    appendReportFields(documentObject, group, [
      ['plan.condition', choiceLabel(CONDITION_CHOICES, plan.assessment?.conditions?.[key]?.condition)],
      ['plan.observations', plan.assessment?.conditions?.[key]?.observations],
    ]);
  }
  appendReportFields(documentObject, assessment, [
    ['plan.health', choiceLabel(HEALTH_CHOICES, plan.assessment?.health)],
    ['plan.stability', choiceLabel(STABILITY_CHOICES, plan.assessment?.stability)],
    ['plan.generalObservations', plan.assessment?.observations],
  ]);
  const anomalySection = createReportSection(documentObject, assessment, 'plan.anomalies');
  appendReportChecklist(
    documentObject,
    anomalySection,
    ANOMALIES.map(([value]) => ({ value })),
    plan.assessment?.anomalies ?? [],
    (value) => i18n.t(`plan.anomaly${value[0].toUpperCase()}${value.slice(1)}`),
  );

  const work = createReportSection(documentObject, report, 'plan.sectionWork');
  for (const [titleKey, values, options] of [
    ['plan.tasks', plan.work?.tasks ?? [], TASKS],
    ['plan.platformReasons', plan.work?.platformReasons ?? [], PLATFORM_REASONS],
    ['plan.risks', plan.work?.risks ?? [], RISKS],
  ]) {
    const group = createReportSection(documentObject, work, titleKey);
    const optionLabels = new Map(options);
    appendReportChecklist(
      documentObject,
      group,
      options.map(([value]) => ({ value })),
      values,
      (value) => i18n.t(optionLabels.get(value) ?? 'common.notAvailable'),
    );
  }
  appendReportFields(documentObject, work, [
    ['plan.targets', plan.work?.targets],
    ['plan.otherRisks', plan.work?.otherRisks],
  ]);

  const equipment = createReportSection(documentObject, report, 'plan.sectionEquipment');
  appendReportFields(documentObject, equipment, EQUIPMENT.map(([key, labelKey]) => [
    labelKey,
    selectedLabel('operations', plan.equipment?.checks?.[key]),
  ]));
  const supplies = createReportSection(documentObject, equipment, 'plan.availableSupplies');
  appendReportChecklist(
    documentObject,
    supplies,
    SUPPLIES.map(([value]) => ({ value })),
    plan.equipment?.supplies ?? [],
    (value) => i18n.t(SUPPLIES.find(([item]) => item === value)?.[1] ?? 'common.notAvailable'),
  );

  const meeting = createReportSection(documentObject, report, 'plan.sectionMeeting');
  const meetingTopics = createReportSection(documentObject, meeting, 'plan.priorMeeting');
  appendReportChecklist(
    documentObject,
    meetingTopics,
    MEETING_TOPICS.map(([value]) => ({ value })),
    plan.meeting?.topics ?? [],
    (value) => i18n.t(MEETING_TOPICS.find(([item]) => item === value)?.[1] ?? 'common.notAvailable'),
  );
  appendReportFields(documentObject, meeting, [
    ['plan.minimumThreePeople', selectedLabel('operations', plan.meeting?.minimumThreePeople)],
    ['plan.meetingPoint', plan.meeting?.point],
  ]);

  const validation = createReportSection(documentObject, report, 'plan.sectionFinal');
  appendReportFields(documentObject, validation, [
    ['plan.finalSafe', selectedLabel('operations', plan.finalSafe)],
    ['plan.completionDate', completionDate],
    ['plan.managerSignature', plan.manager?.signature],
  ]);
  const signatures = createReportSection(documentObject, validation, 'plan.workerSignatures');
  appendReportList(documentObject, signatures, plan.workers ?? [], (worker) => (
    [worker.name, worker.signature].filter(Boolean).join(' — ') || i18n.t('common.notAvailable')
  ));

  reportElement.replaceChildren(report);
}

function createWorkerRow(documentObject, index) {
  const row = documentObject.createElement('fieldset');
  row.className = 'worker-row';
  row.dataset.workerRow = String(index);
  const legend = documentObject.createElement('legend');
  setNumberedTranslation(legend, 'plan.workerNumber', index + 1);
  row.append(legend);
  for (const [name, labelKey, type] of [
    ['workerName', 'plan.workerName', 'text'],
    ['workerDni', 'plan.dni', 'text'],
    ['workerFamilyPhone', 'plan.familyPhone', 'tel'],
    ['workerSignature', 'plan.workerSignature', 'text'],
  ]) {
    const field = createOperationField(documentObject, { name, labelKey, type });
    row.append(field.label);
  }
  return row;
}

function createSectionFields(documentObject, form, titleKey, fieldOptions) {
  const section = createFieldset(documentObject, titleKey);
  section.classList.add('operation-fieldset');
  const grid = documentObject.createElement('div');
  grid.className = 'field-grid';
  for (const options of fieldOptions) {
    const field = createOperationField(documentObject, options);
    grid.append(field.label);
  }
  section.append(grid);
  form.append(section);
}

function buildForm(documentObject, workspace, getMeasurements, activateView) {
  const pageHeader = documentObject.createElement('header');
  pageHeader.className = 'operation-heading';
  const title = documentObject.createElement('h2');
  title.dataset.i18n = 'plan.title';
  title.textContent = i18n.t('plan.title');
  const intro = documentObject.createElement('p');
  intro.dataset.i18n = 'plan.intro';
  intro.textContent = i18n.t('plan.intro');
  pageHeader.append(title, intro);
  workspace.append(pageHeader);

  const layout = documentObject.createElement('div');
  layout.className = 'operation-grid';
  const formPanel = documentObject.createElement('section');
  formPanel.className = 'panel workspace-form';
  const form = documentObject.createElement('form');
  form.id = 'workPlanForm';
  form.noValidate = true;
  const recordId = documentObject.createElement('input');
  recordId.type = 'hidden';
  recordId.name = 'recordId';
  form.append(recordId);

  const general = createFieldset(documentObject, 'plan.sectionIdentity');
  general.classList.add('operation-fieldset');
  const generalGrid = documentObject.createElement('div');
  generalGrid.className = 'field-grid';
  const date = createOperationField(documentObject, {
    name: 'date', labelKey: 'plan.date', type: 'date', required: true,
  });
  const treeLabel = documentObject.createElement('label');
  treeLabel.className = 'field';
  const treeCaption = documentObject.createElement('span');
  treeCaption.dataset.i18n = 'plan.linkedTree';
  treeCaption.textContent = i18n.t('plan.linkedTree');
  const treeSelect = documentObject.createElement('select');
  treeSelect.name = 'inventoryMeasurementId';
  const noAssociation = documentObject.createElement('option');
  noAssociation.value = '';
  noAssociation.dataset.i18n = 'operations.noAssociation';
  noAssociation.textContent = i18n.t('operations.noAssociation');
  treeSelect.append(noAssociation);
  treeLabel.append(treeCaption, treeSelect);
  generalGrid.append(date.label, treeLabel);
  general.append(generalGrid);
  form.append(general);

  const workersFieldset = createFieldset(documentObject, 'plan.sectionWorkers');
  workersFieldset.classList.add('operation-fieldset');
  const managerTitle = documentObject.createElement('h3');
  managerTitle.dataset.i18n = 'plan.manager';
  managerTitle.textContent = i18n.t('plan.manager');
  workersFieldset.append(managerTitle);
  const managerGrid = documentObject.createElement('div');
  managerGrid.className = 'field-grid';
  for (const [name, labelKey, type, required] of [
    ['managerName', 'plan.managerName', 'text', true],
    ['managerDni', 'plan.managerDni', 'text', false],
    ['managerFamilyPhone', 'plan.managerFamilyPhone', 'tel', false],
    ['managerSignature', 'plan.managerSignature', 'text', false],
  ]) {
    managerGrid.append(createOperationField(documentObject, { name, labelKey, type, required }).label);
  }
  workersFieldset.append(managerGrid);
  const workerRows = documentObject.createElement('div');
  workerRows.className = 'worker-list';
  for (let index = 0; index < 5; index += 1) workerRows.append(createWorkerRow(documentObject, index));
  workersFieldset.append(workerRows);
  form.append(workersFieldset);

  const treeFields = createFieldset(documentObject, 'plan.sectionAssessment');
  treeFields.classList.add('operation-fieldset');
  const identityGrid = documentObject.createElement('div');
  identityGrid.className = 'field-grid';
  for (const [name, labelKey] of [
    ['treeId', 'plan.treeId'],
    ['genus', 'plan.genus'],
    ['scientificName', 'plan.scientificName'],
    ['commonName', 'plan.commonName'],
    ['treeLatitude', 'gps.latitude'],
    ['treeLongitude', 'gps.longitude'],
  ]) {
    identityGrid.append(createOperationField(documentObject, { name, labelKey }).label);
  }
  treeFields.append(identityGrid);
  form.append(treeFields);

  for (const [name, titleKey] of [
    ['crown', 'plan.crown'],
    ['baseTrunk', 'plan.baseTrunk'],
    ['rootsEnvironment', 'plan.rootsEnvironment'],
  ]) {
    appendChoiceSet(documentObject, treeFields, titleKey, `${name}Condition`, CONDITION_CHOICES, 'radio');
    const observations = createOperationField(documentObject, {
      name: `${name}Observations`,
      labelKey: 'plan.observations',
      type: 'textarea',
    });
    treeFields.append(observations.label);
  }
  appendChoiceSet(documentObject, treeFields, 'plan.health', 'treeHealth', HEALTH_CHOICES, 'radio');
  appendChoiceSet(documentObject, treeFields, 'plan.stability', 'treeStability', STABILITY_CHOICES, 'radio');
  appendChoiceSet(documentObject, treeFields, 'plan.anomalies', 'anomalies', ANOMALIES.map(([value, labelKey]) => ({
    value, labelKey,
  })));
  treeFields.append(createOperationField(documentObject, {
    name: 'generalObservations',
    labelKey: 'plan.generalObservations',
    type: 'textarea',
  }).label);

  appendChoiceSet(documentObject, form, 'plan.sectionWork', 'tasks', TASKS.map(([value, labelKey]) => ({
    value, labelKey,
  })));
  appendChoiceSet(documentObject, form, 'plan.platformReasons', 'platformReasons',
    PLATFORM_REASONS.map(([value, labelKey]) => ({ value, labelKey })));
  appendChoiceSet(documentObject, form, 'plan.risks', 'risks', RISKS.map(([value, labelKey]) => ({
    value, labelKey,
  })));
  createSectionFields(documentObject, form, 'plan.riskDetails', [
    { name: 'targets', labelKey: 'plan.targets', type: 'textarea' },
    { name: 'otherRisks', labelKey: 'plan.otherRisks', type: 'textarea' },
  ]);

  const equipmentSection = createFieldset(documentObject, 'plan.sectionEquipment');
  equipmentSection.classList.add('operation-fieldset');
  for (const [key, labelKey] of EQUIPMENT) {
    appendChoiceSet(documentObject, equipmentSection, labelKey, `equipment-${key}`, YES_NO, 'radio');
  }
  appendChoiceSet(documentObject, equipmentSection, 'plan.availableSupplies', 'supplies', SUPPLIES.map(([value, labelKey]) => ({
    value, labelKey,
  })));
  form.append(equipmentSection);

  const meetingSection = createFieldset(documentObject, 'plan.sectionMeeting');
  meetingSection.classList.add('operation-fieldset');
  appendChoiceSet(documentObject, meetingSection, 'plan.priorMeeting', 'meetingTopics',
    MEETING_TOPICS.map(([value, labelKey]) => ({ value, labelKey })));
  appendChoiceSet(documentObject, meetingSection, 'plan.minimumThreePeople', 'minimumThreePeople', YES_NO, 'radio');
  meetingSection.append(createOperationField(documentObject, {
    name: 'meetingPoint',
    labelKey: 'plan.meetingPoint',
    type: 'textarea',
  }).label);
  form.append(meetingSection);

  const finalSection = createFieldset(documentObject, 'plan.sectionFinal');
  finalSection.classList.add('operation-fieldset');
  appendChoiceSet(documentObject, finalSection, 'plan.finalSafe', 'finalSafe', YES_NO, 'radio', true);
  const completionDate = createOperationField(documentObject, {
    name: 'completionDate', labelKey: 'plan.completionDate', type: 'date', required: true,
  });
  finalSection.append(completionDate.label);
  form.append(finalSection);

  const actions = documentObject.createElement('div');
  actions.className = 'form-actions';
  const saveButton = createActionButton(documentObject, 'operations.savePreview', 'save-plan', 'primary-button');
  saveButton.type = 'submit';
  actions.append(saveButton);
  actions.append(createActionButton(documentObject, 'operations.newRecord', 'new-plan'));
  form.append(actions);
  const error = documentObject.createElement('p');
  error.className = 'message error workspace-error';
  error.hidden = true;
  error.setAttribute('role', 'alert');
  form.append(error);
  formPanel.append(form);

  const listPanel = documentObject.createElement('section');
  listPanel.className = 'panel records-panel';
  const listTitle = documentObject.createElement('h3');
  listTitle.dataset.i18n = 'plan.savedPlans';
  listTitle.textContent = i18n.t('plan.savedPlans');
  listPanel.append(listTitle);
  const records = documentObject.createElement('div');
  records.className = 'saved-records';
  listPanel.append(records);
  layout.append(formPanel, listPanel);
  workspace.append(layout);

  const previewPanel = documentObject.createElement('section');
  previewPanel.className = 'panel report-preview';
  previewPanel.hidden = true;
  const previewActions = documentObject.createElement('div');
  previewActions.className = 'form-actions preview-actions';
  previewActions.append(
    createActionButton(documentObject, 'operations.printPdf', 'print-plan', 'primary-button'),
  );
  previewPanel.append(previewActions);
  const report = documentObject.createElement('div');
  report.className = 'report-content';
  previewPanel.append(report);
  workspace.append(previewPanel);

  function populateTreeOptions(selectedId = '') {
    const measurements = getMeasurements()
      .filter((entry) => entry.treeId?.trim())
      .sort((left, right) => String(right.date ?? '').localeCompare(String(left.date ?? '')));
    const latestByTree = new Map();
    for (const entry of measurements) {
      if (!latestByTree.has(entry.treeId)) latestByTree.set(entry.treeId, entry);
    }
    const options = [...latestByTree.values()];
    const previous = selectedId || treeSelect.value;
    treeSelect.replaceChildren();
    const emptyOption = documentObject.createElement('option');
    emptyOption.value = '';
    emptyOption.dataset.i18n = 'operations.noAssociation';
    emptyOption.textContent = i18n.t('operations.noAssociation');
    treeSelect.append(emptyOption);
    for (const entry of options) {
      const option = documentObject.createElement('option');
      option.value = entry.id;
      option.textContent = [entry.treeId, entry.speciesScientificName].filter(Boolean).join(' — ');
      treeSelect.append(option);
    }
    treeSelect.value = previous;
  }

  function renderRecords() {
    const plans = loadWorkPlans();
    records.replaceChildren();
    if (!plans.length) {
      const empty = documentObject.createElement('p');
      empty.dataset.i18n = 'operations.empty';
      empty.textContent = i18n.t('operations.empty');
      records.append(empty);
      return;
    }
    for (const plan of plans) {
      const row = documentObject.createElement('div');
      row.className = 'saved-record';
      const label = documentObject.createElement('span');
      label.textContent = `${plan.tree?.treeId || i18n.t('plan.untitledTree')} — ${i18n.formatDate(plan.date)}`;
      const edit = createActionButton(documentObject, 'action.edit', 'edit-plan', 'icon-button');
      edit.dataset.id = plan.id;
      const remove = createActionButton(documentObject, 'action.delete', 'delete-plan', 'icon-button');
      remove.dataset.id = plan.id;
      row.append(label, edit, remove);
      records.append(row);
    }
  }

  function showError(errors) {
    const keys = Object.values(errors);
    error.hidden = false;
    error.textContent = [...new Set(keys)].map((key) => i18n.t(key)).join(' ');
  }

  function renderPreview(plan) {
    previewPanel.hidden = false;
    renderPlanReport(documentObject, report, plan);
  }

  function clearForm() {
    form.reset();
    setValue(form, 'recordId', '');
    const today = new Date().toISOString().slice(0, 10);
    setValue(form, 'date', today);
    setValue(form, 'completionDate', today);
    error.hidden = true;
    previewPanel.hidden = true;
    clearDraft(WORK_PLAN_DRAFT_KEY);
    populateTreeOptions();
  }

  function restoreDraft(plan) {
    fillForm(form, plan);
    populateTreeOptions(plan.tree?.inventoryMeasurementId);
    previewPanel.hidden = true;
    error.hidden = true;
    saveDraft(WORK_PLAN_DRAFT_KEY, readForm(form));
  }

  function refresh() {
    populateTreeOptions();
    renderRecords();
    const activeId = getField(form, 'recordId').value;
    const saved = loadWorkPlans().find((plan) => plan.id === activeId);
    if (saved && !previewPanel.hidden) renderPreview(saved);
  }

  treeSelect.addEventListener('change', () => {
    const measurement = getMeasurements().find((entry) => entry.id === treeSelect.value);
    if (!measurement) return;
    const scientificName = measurement.speciesScientificName ?? '';
    setValue(form, 'treeId', measurement.treeId);
    setValue(form, 'scientificName', scientificName);
    setValue(form, 'genus', scientificName.split(/\s+/)[0] ?? '');
    setValue(form, 'commonName', measurement.speciesCommonName);
    setValue(form, 'treeLatitude', measurement.latitude);
    setValue(form, 'treeLongitude', measurement.longitude);
    saveDraft(WORK_PLAN_DRAFT_KEY, readForm(form));
  });

  form.addEventListener('input', () => {
    saveDraft(WORK_PLAN_DRAFT_KEY, readForm(form));
  });
  form.addEventListener('change', () => {
    saveDraft(WORK_PLAN_DRAFT_KEY, readForm(form));
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const plan = readForm(form);
    const validation = validateWorkPlan(plan);
    if (!validation.valid) {
      showError(validation.errors);
      for (const input of form.querySelectorAll('[required]')) {
        input.setAttribute('aria-invalid', String(!input.value));
      }
      return;
    }
    error.hidden = true;
    const saved = saveWorkPlan(plan);
    setValue(form, 'recordId', saved.id);
    saveDraft(WORK_PLAN_DRAFT_KEY, readForm(form));
    renderRecords();
    renderPreview(saved);
  });

  workspace.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    if (button.dataset.action === 'new-plan') clearForm();
    if (button.dataset.action === 'print-plan') {
      activateView('work-plan');
      documentObject.body.dataset.printReport = 'work-plan';
      window.print();
    }
  });

  records.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const plan = loadWorkPlans().find((entry) => entry.id === button.dataset.id);
    if (!plan) return;
    if (button.dataset.action === 'edit-plan') {
      restoreDraft(plan);
      return;
    }
    if (button.dataset.action === 'delete-plan') {
      const label = plan.tree?.treeId || i18n.formatDate(plan.date) || i18n.t('plan.untitledTree');
      if (!window.confirm(i18n.t('operations.confirmDelete', { recordName: label }))) return;
      deleteWorkPlan(plan.id);
      if (getField(form, 'recordId').value === plan.id) clearForm();
      renderRecords();
    }
  });

  populateTreeOptions();
  const draft = loadDraft(WORK_PLAN_DRAFT_KEY);
  if (draft) restoreDraft(draft);
  else {
    const today = new Date().toISOString().slice(0, 10);
    setValue(form, 'date', today);
    setValue(form, 'completionDate', today);
  }
  renderRecords();

  return {
    refresh,
    getWorkPlans: loadWorkPlans,
  };
}

export function initializeWorkPlanFeature({
  getMeasurements = () => [],
  activateView = () => {},
} = {}) {
  const workspace = document.getElementById('workPlanView');
  if (!workspace) return { refresh() {} };
  return buildForm(document, workspace, getMeasurements, activateView);
}
