import {
  bindGpsCapture,
  createCoordinateMap,
  validateCoordinates,
} from './coordinates.js';
import { i18n, setLocalizedText } from './i18n.js';
import {
  EMERGENCY_INFO_DRAFT_KEY,
  clearDraft,
  deleteEmergencySheet,
  loadDraft,
  loadEmergencySheets,
  loadWorkPlans,
  saveDraft,
  saveEmergencySheet,
  validateEmergencySheet,
} from './operation-storage.js';
import {
  appendReportFields,
  createActionButton,
  createFieldset,
  createOperationField,
  createReport,
  createReportSection,
} from './operation-ui.js';

function appendField(documentObject, parent, options) {
  const field = createOperationField(documentObject, options);
  parent.append(field.label);
  return field.input;
}

function appendSelect(documentObject, parent, name, labelKey, emptyKey) {
  const label = documentObject.createElement('label');
  label.className = 'field';
  const caption = documentObject.createElement('span');
  caption.dataset.i18n = labelKey;
  caption.textContent = i18n.t(labelKey);
  const select = documentObject.createElement('select');
  select.name = name;
  const empty = documentObject.createElement('option');
  empty.value = '';
  empty.dataset.i18n = emptyKey;
  empty.textContent = i18n.t(emptyKey);
  select.append(empty);
  label.append(caption, select);
  parent.append(label);
  return select;
}

function getField(form, name) {
  return form.querySelector(`[name="${name}"]`);
}

function readForm(form) {
  return {
    id: getField(form, 'recordId').value || null,
    title: getField(form, 'locality').value.trim(),
    associatedWorkPlanId: getField(form, 'associatedWorkPlanId').value || null,
    callerName: getField(form, 'callerName').value.trim(),
    situation: getField(form, 'situation').value.trim(),
    province: getField(form, 'province').value.trim(),
    locality: getField(form, 'locality').value.trim(),
    latitude: getField(form, 'latitude').value.trim(),
    longitude: getField(form, 'longitude').value.trim(),
    address: getField(form, 'address').value.trim(),
    hamlet: getField(form, 'hamlet').value.trim(),
    polygon: getField(form, 'polygon').value.trim(),
    accessPoint: getField(form, 'accessPoint').value.trim(),
  };
}

function fillForm(form, sheet) {
  for (const [name, value] of Object.entries({
    recordId: sheet.id,
    associatedWorkPlanId: sheet.associatedWorkPlanId,
    callerName: sheet.callerName,
    situation: sheet.situation,
    province: sheet.province,
    locality: sheet.locality,
    latitude: sheet.latitude,
    longitude: sheet.longitude,
    address: sheet.address,
    hamlet: sheet.hamlet,
    polygon: sheet.polygon,
    accessPoint: sheet.accessPoint,
  })) {
    getField(form, name).value = value ?? '';
  }
}

function fillCallScriptTemplate(sheet) {
  const values = {
    callerName: sheet.callerName || `[${i18n.t('emergency.callerName')}]`,
    location: [
      sheet.address,
      sheet.hamlet,
      sheet.locality,
      sheet.province,
    ].filter(Boolean).join(', ') || `[${i18n.t('emergency.locationSection')}]`,
    situation: sheet.situation || `[${i18n.t('emergency.situation')}]`,
  };
  return i18n.t('emergency.callScriptTemplate')
    .replace(/\[(callerName|location|situation)\]/g, (_placeholder, name) => values[name]);
}

function renderReport(documentObject, container, sheet, mapStatusKey) {
  const report = createReport(documentObject, 'emergency.reportTitle');
  report.classList.add('emergency-report');
  const generated = report.querySelector('[data-report-generated]');
  generated.textContent = `${i18n.t('operations.generatedOn')}: ${i18n.formatDate(new Date().toISOString())}`;

  const emergencyCall = createReportSection(documentObject, report, 'emergency.call112');
  const number = documentObject.createElement('p');
  number.className = 'emergency-number';
  number.textContent = '112';
  emergencyCall.append(number);
  const callScript = documentObject.createElement('p');
  callScript.className = 'emergency-call-script';
  callScript.textContent = fillCallScriptTemplate(sheet);
  emergencyCall.append(callScript);
  const warning = documentObject.createElement('p');
  warning.className = 'emergency-warning';
  warning.dataset.i18n = 'emergency.neverHangUp';
  warning.textContent = i18n.t('emergency.neverHangUp');
  emergencyCall.append(warning);

  const location = createReportSection(documentObject, report, 'emergency.locationSection');
  appendReportFields(documentObject, location, [
    ['emergency.province', sheet.province],
    ['emergency.locality', sheet.locality],
    ['gps.latitude', sheet.latitude],
    ['gps.longitude', sheet.longitude],
    ['emergency.address', sheet.address],
    ['emergency.hamlet', sheet.hamlet],
    ['emergency.polygon', sheet.polygon],
    ['emergency.accessPoint', sheet.accessPoint],
    ['emergency.associatedPlan', sheet.associatedWorkPlanTitle],
  ]);
  const mapSection = createReportSection(documentObject, report, 'emergency.mapSection');
  const map = documentObject.createElement('div');
  map.id = 'emergencyReportMap';
  map.className = 'location-map emergency-report-map';
  map.setAttribute('role', 'img');
  map.dataset.i18nAriaLabel = 'emergency.mapSection';
  map.setAttribute('aria-label', i18n.t('emergency.mapSection'));
  mapSection.append(map);
  const mapStatus = documentObject.createElement('p');
  mapStatus.className = 'location-status emergency-report-map-status';
  setLocalizedText(mapStatus, mapStatusKey);
  mapSection.append(mapStatus);
  container.replaceChildren(report);
}

function createMap(element, latitudeInput, longitudeInput, status, onSelect) {
  try {
    return createCoordinateMap({
      element,
      leaflet: window.L,
      latitudeInput,
      longitudeInput,
      onSelect,
      onMapError: (key) => setLocalizedText(status, key),
    });
  } catch (error) {
    setLocalizedText(status, error.translationKey ?? 'gps.mapUnavailable');
    status.dataset.state = 'error';
    return null;
  }
}

function populatePlanOptions(select, plans) {
  const previous = select.value;
  select.replaceChildren();
  const empty = document.createElement('option');
  empty.value = '';
  empty.dataset.i18n = 'emergency.noAssociatedPlan';
  empty.textContent = i18n.t('emergency.noAssociatedPlan');
  select.append(empty);
  for (const plan of plans) {
    const option = document.createElement('option');
    option.value = plan.id;
    option.textContent = `${plan.tree?.treeId || i18n.t('plan.untitledTree')} — ${i18n.formatDate(plan.date)}`;
    select.append(option);
  }
  select.value = previous;
}

function initializeWorkspace(documentObject, workspace, activateView) {
  const heading = documentObject.createElement('header');
  heading.className = 'operation-heading';
  const title = documentObject.createElement('h2');
  title.dataset.i18n = 'emergency.title';
  title.textContent = i18n.t('emergency.title');
  const intro = documentObject.createElement('p');
  intro.dataset.i18n = 'emergency.intro';
  intro.textContent = i18n.t('emergency.intro');
  heading.append(title, intro);
  workspace.append(heading);

  const layout = documentObject.createElement('div');
  layout.className = 'operation-grid';
  const formPanel = documentObject.createElement('section');
  formPanel.className = 'panel workspace-form';
  const form = documentObject.createElement('form');
  form.id = 'emergencyInfoForm';
  form.noValidate = true;
  const recordId = documentObject.createElement('input');
  recordId.type = 'hidden';
  recordId.name = 'recordId';
  form.append(recordId);

  const contact = createFieldset(documentObject, 'emergency.call112');
  contact.classList.add('operation-fieldset');
  const callout = documentObject.createElement('p');
  callout.className = 'emergency-number';
  callout.textContent = '112';
  contact.append(callout);
  const contactGrid = documentObject.createElement('div');
  contactGrid.className = 'field-grid';
  contactGrid.append(
    createOperationField(documentObject, {
      name: 'callerName', labelKey: 'emergency.callerName', required: true,
    }).label,
    createOperationField(documentObject, {
      name: 'situation', labelKey: 'emergency.situation', type: 'textarea', required: true,
    }).label,
  );
  contact.append(contactGrid);
  const script = documentObject.createElement('p');
  script.className = 'emergency-call-script';
  contact.append(script);
  const warning = documentObject.createElement('p');
  warning.className = 'emergency-warning';
  warning.dataset.i18n = 'emergency.neverHangUp';
  warning.textContent = i18n.t('emergency.neverHangUp');
  contact.append(warning);
  form.append(contact);

  const location = createFieldset(documentObject, 'emergency.locationSection');
  location.classList.add('operation-fieldset');
  const linkField = appendSelect(
    documentObject,
    location,
    'associatedWorkPlanId',
    'emergency.associatedPlan',
    'emergency.noAssociatedPlan',
  );
  const locationGrid = documentObject.createElement('div');
  locationGrid.className = 'field-grid';
  for (const [name, labelKey, required] of [
    ['province', 'emergency.province', true],
    ['locality', 'emergency.locality', true],
    ['latitude', 'gps.latitude', false],
    ['longitude', 'gps.longitude', false],
    ['address', 'emergency.address', false],
    ['hamlet', 'emergency.hamlet', false],
    ['polygon', 'emergency.polygon', false],
    ['accessPoint', 'emergency.accessPoint', false],
  ]) {
    const type = name === 'latitude' || name === 'longitude' ? 'text' : 'text';
    const input = createOperationField(documentObject, {
      name, labelKey, type, required,
      placeholderKey: name === 'latitude' ? 'gps.latitudePlaceholder'
        : name === 'longitude' ? 'gps.longitudePlaceholder'
          : undefined,
    });
    if (name === 'latitude' || name === 'longitude') {
      input.input.inputMode = 'decimal';
      input.input.autocomplete = 'off';
    }
    locationGrid.append(input.label);
  }
  location.append(locationGrid);

  const getLocation = createActionButton(documentObject, 'gps.getLocation', 'get-emergency-location');
  getLocation.classList.add('location-button');
  location.append(getLocation);
  const mapStatus = documentObject.createElement('p');
  mapStatus.className = 'location-status';
  mapStatus.setAttribute('role', 'status');
  mapStatus.setAttribute('aria-live', 'polite');
  mapStatus.dataset.i18n = 'gps.optional';
  mapStatus.textContent = i18n.t('gps.optional');
  location.append(mapStatus);
  const formMap = documentObject.createElement('div');
  formMap.id = 'emergencyLocationMap';
  formMap.className = 'location-map';
  formMap.setAttribute('role', 'region');
  formMap.dataset.i18nAriaLabel = 'emergency.mapSection';
  formMap.setAttribute('aria-label', i18n.t('emergency.mapSection'));
  location.append(formMap);
  const attribution = documentObject.createElement('p');
  attribution.className = 'map-attribution';
  attribution.textContent = `${i18n.t('gps.mapAttribution')} ${i18n.t('gps.osmContributors')}`;
  location.append(attribution);
  form.append(location);

  const actions = documentObject.createElement('div');
  actions.className = 'form-actions';
  const saveButton = createActionButton(
    documentObject, 'operations.savePreview', 'save-emergency', 'primary-button',
  );
  saveButton.type = 'submit';
  actions.append(
    saveButton,
    createActionButton(documentObject, 'operations.newRecord', 'new-emergency'),
  );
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
  listTitle.dataset.i18n = 'emergency.savedSheets';
  listTitle.textContent = i18n.t('emergency.savedSheets');
  const records = documentObject.createElement('div');
  records.className = 'saved-records';
  listPanel.append(listTitle, records);
  layout.append(formPanel, listPanel);
  workspace.append(layout);

  const previewPanel = documentObject.createElement('section');
  previewPanel.className = 'panel report-preview';
  previewPanel.hidden = true;
  const previewActions = documentObject.createElement('div');
  previewActions.className = 'form-actions preview-actions';
  previewActions.append(
    createActionButton(documentObject, 'operations.printPdf', 'print-emergency', 'primary-button'),
  );
  previewPanel.append(previewActions);
  const report = documentObject.createElement('div');
  report.className = 'report-content';
  previewPanel.append(report);
  workspace.append(previewPanel);

  const latitudeInput = getField(form, 'latitude');
  const longitudeInput = getField(form, 'longitude');
  let formMapController = null;
  let reportMapController = null;
  let reportMapElement = null;
  let lastPreview = null;

  function renderCallScriptPreview() {
    script.textContent = fillCallScriptTemplate(readForm(form));
  }

  function readPlanList() {
    return loadWorkPlans();
  }

  function updatePlanOptions() {
    populatePlanOptions(linkField, readPlanList());
  }

  function showError(errors) {
    error.hidden = false;
    error.textContent = [...new Set(Object.values(errors))]
      .map((key) => i18n.t(key))
      .join(' ');
  }

  function getAssociatedPlan(sheet) {
    return readPlanList().find((plan) => plan.id === sheet.associatedWorkPlanId) ?? null;
  }

  function renderSavedRecords() {
    const sheets = loadEmergencySheets();
    records.replaceChildren();
    if (!sheets.length) {
      const empty = documentObject.createElement('p');
      empty.dataset.i18n = 'operations.empty';
      empty.textContent = i18n.t('operations.empty');
      records.append(empty);
      return;
    }
    for (const sheet of sheets) {
      const row = documentObject.createElement('div');
      row.className = 'saved-record';
      const label = documentObject.createElement('span');
      label.textContent = `${sheet.locality || i18n.t('emergency.untitledSheet')} — ${sheet.province || ''}`;
      const edit = createActionButton(documentObject, 'action.edit', 'edit-emergency', 'icon-button');
      edit.dataset.id = sheet.id;
      const remove = createActionButton(documentObject, 'action.delete', 'delete-emergency', 'icon-button');
      remove.dataset.id = sheet.id;
      row.append(label, edit, remove);
      records.append(row);
    }
  }

  function renderPreview(sheet) {
    lastPreview = sheet;
    const associatedPlan = getAssociatedPlan(sheet);
    const reportData = {
      ...sheet,
      associatedWorkPlanTitle: associatedPlan
        ? [associatedPlan.tree?.treeId || i18n.t('plan.untitledTree'), associatedPlan.date]
          .filter(Boolean).join(' — ')
        : '',
    };
    previewPanel.hidden = false;
    const mapMessage = sheet.latitude !== '' && sheet.longitude !== ''
      ? 'emergency.mapReady'
      : 'emergency.mapNotSet';
    renderReport(documentObject, report, reportData, mapMessage);
    const reportMap = documentObject.getElementById('emergencyReportMap');
    if (reportMapElement !== reportMap) {
      reportMapController?.map.remove?.();
      reportMapElement = reportMap;
      reportMapController = createMap(
        reportMap,
        latitudeInput,
        longitudeInput,
        report.querySelector('.emergency-report-map-status'),
        (coordinates) => {
          formMapController?.setCoordinates(coordinates);
          saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
        },
      );
    }
    const coordinates = validateCoordinates({ latitude: sheet.latitude, longitude: sheet.longitude });
    if (reportMapController) {
      reportMapController.setCoordinates(coordinates);
      window.requestAnimationFrame?.(() => reportMapController?.map.invalidateSize());
    }
  }

  function clearForm() {
    form.reset();
    getField(form, 'recordId').value = '';
    renderCallScriptPreview();
    error.hidden = true;
    previewPanel.hidden = true;
    lastPreview = null;
    clearDraft(EMERGENCY_INFO_DRAFT_KEY);
    updatePlanOptions();
    if (formMapController) formMapController.setCoordinates({ latitude: null, longitude: null });
  }

  function restoreSheet(sheet) {
    fillForm(form, sheet);
    renderCallScriptPreview();
    updatePlanOptions();
    previewPanel.hidden = true;
    error.hidden = true;
    lastPreview = null;
    saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
    const coordinates = validateCoordinates({ latitude: sheet.latitude, longitude: sheet.longitude });
    if (formMapController) formMapController.setCoordinates(coordinates);
  }

  function ensureMaps() {
    if (!formMapController) {
      formMapController = createMap(
        formMap,
        latitudeInput,
        longitudeInput,
        mapStatus,
        (coordinates) => {
          reportMapController?.setCoordinates(coordinates);
          saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
        },
      );
      if (formMapController) {
        const coordinates = validateCoordinates({
          latitude: latitudeInput.value,
          longitude: longitudeInput.value,
        });
        formMapController.setCoordinates(coordinates);
      }
    }
    if (formMapController || reportMapController) {
      window.requestAnimationFrame?.(() => {
        formMapController?.map.invalidateSize();
        reportMapController?.map.invalidateSize();
      });
    }
  }

  function refresh() {
    updatePlanOptions();
    renderSavedRecords();
    renderCallScriptPreview();
    if (lastPreview) renderPreview(lastPreview);
    formMapController?.setLanguage();
  }

  linkField.addEventListener('change', () => {
    const selectedPlan = readPlanList().find((plan) => plan.id === linkField.value);
    if (!selectedPlan) {
      saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
      return;
    }
    const tree = selectedPlan.tree;
    if (tree?.latitude !== '' && tree?.latitude != null) {
      if (tree.longitude === '' || tree.longitude == null) {
        saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
        return;
      }
      latitudeInput.value = String(tree.latitude);
      longitudeInput.value = String(tree.longitude ?? '');
      const coordinates = validateCoordinates({
        latitude: latitudeInput.value,
        longitude: longitudeInput.value,
      });
      formMapController?.setCoordinates(coordinates);
      reportMapController?.setCoordinates(coordinates);
    }
    saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
  });

  form.addEventListener('input', () => {
    renderCallScriptPreview();
    saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
  });
  form.addEventListener('change', () => {
    renderCallScriptPreview();
    saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const sheet = readForm(form);
    const validation = validateEmergencySheet(sheet);
    if (!validation.valid) {
      showError(validation.errors);
      return;
    }
    error.hidden = true;
    const coordinates = validateCoordinates({ latitude: sheet.latitude, longitude: sheet.longitude });
    const associatedPlan = getAssociatedPlan(sheet);
    const saved = saveEmergencySheet({
      ...sheet,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      associatedWorkPlanTitle: associatedPlan?.tree?.treeId || null,
    });
    getField(form, 'recordId').value = saved.id;
    getField(form, 'latitude').value = coordinates.latitude ?? '';
    getField(form, 'longitude').value = coordinates.longitude ?? '';
    saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
    renderSavedRecords();
    renderPreview(saved);
  });

  workspace.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    if (button.dataset.action === 'new-emergency') clearForm();
    if (button.dataset.action === 'print-emergency') {
      activateView('emergency-info');
      documentObject.body.dataset.printReport = 'emergency-info';
      window.print();
    }
  });

  records.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const sheet = loadEmergencySheets().find((entry) => entry.id === button.dataset.id);
    if (!sheet) return;
    if (button.dataset.action === 'edit-emergency') {
      restoreSheet(sheet);
      return;
    }
    if (button.dataset.action === 'delete-emergency') {
      const label = sheet.locality || i18n.t('emergency.untitledSheet');
      if (!window.confirm(i18n.t('operations.confirmDelete', { recordName: label }))) return;
      deleteEmergencySheet(sheet.id);
      if (getField(form, 'recordId').value === sheet.id) clearForm();
      renderSavedRecords();
    }
  });

  const getLocationButton = workspace.querySelector('[data-action="get-emergency-location"]');
  bindGpsCapture({
    button: getLocationButton,
    status: mapStatus,
    latitudeInput,
    longitudeInput,
    geolocation: globalThis.navigator?.geolocation,
    onCoordinates: (coordinates) => {
      formMapController?.setCoordinates(coordinates);
      reportMapController?.setCoordinates(coordinates);
      saveDraft(EMERGENCY_INFO_DRAFT_KEY, readForm(form));
    },
  });

  populatePlanOptions(linkField, loadWorkPlans());
  const draft = loadDraft(EMERGENCY_INFO_DRAFT_KEY);
  if (draft) fillForm(form, draft);
  renderCallScriptPreview();
  renderSavedRecords();

  return {
    activate: ensureMaps,
    refresh,
    getEmergencySheets: loadEmergencySheets,
  };
}

export function initializeEmergencyInfoFeature({ activateView = () => {} } = {}) {
  const workspace = document.getElementById('emergencyInfoView');
  if (!workspace) return { activate() {}, refresh() {} };
  return initializeWorkspace(document, workspace, activateView);
}
