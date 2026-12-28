import {
  calculateCrownElevation,
  calculateHorizontalDistance,
  calculateTerrainElevationDifference,
  calculateTreeHeight,
  convertPercentToDegrees,
  parseNumericInput,
  validateManualHeight,
  validateMeasurement,
} from './calculator.js';
import { addMeasurement, deleteMeasurementById, getMeasurements, updateMeasurementById } from './storage.js';
import { exportMeasurementsToXlsx } from './excel.js';
import { loadWorkPlansForExport } from './operation-storage.js';
import { groupWorkPlansByMeasurementId } from './work-plan-links.js';
import {
  bindGpsCapture,
  createCoordinateMap,
  locateUserOnLoad,
  validateCoordinates,
} from './coordinates.js';
import { getErrorTranslationKey, i18n, setLocalizedText } from './i18n.js';
import { getPhytosanitaryStatusLabel } from './phytosanitary.js';
import { getTreeTypeLabel } from './tree-types.js';
import { getOntogeneticAgeLabel, normalizeOntogeneticAge } from './ontogenetic-age.js';
import { isPartialTrunkDiameter, validateTrunkDiameters } from './diameters.js';
import {
  findSpeciesByDisplayName,
  findSpeciesByIfnCode,
  getSpeciesCatalog,
  getSpeciesDisplayName,
} from './species.js';
import { initializeEmergencyInfoFeature } from './emergency-info.js';
import {
  ANOMALIES,
  CONDITION_CHOICES,
  EQUIPMENT,
  HEALTH_CHOICES,
  MEETING_TOPICS,
  PLATFORM_REASONS,
  RISKS,
  STABILITY_CHOICES,
  SUPPLIES,
  TASKS,
  YES_NO,
  initializeWorkPlanFeature,
} from './work-plan.js';

const form = document.getElementById('measurementForm');
const resultValue = document.getElementById('treeHeightResult');
const resultSummary = document.getElementById('resultSummary');
const formulaExplanation = document.getElementById('formulaExplanation');
const errorBox = document.getElementById('formError');
const tableBody = document.getElementById('measurementTableBody');
const tableHead = document.getElementById('measurementTableHead');
const baseTableHeaders = [...tableHead.querySelectorAll('th[data-column]')];
const trunkDiameterList = document.getElementById('trunkDiameterList');
const trunkDiameterSection = document.getElementById('trunkDiameterSection');
const includeTrunkDiameters = document.getElementById('includeTrunkDiameters');
const measurementDateInput = document.getElementById('measurementDate');
const saveButton = document.getElementById('saveButton');
const addTrunkButton = document.getElementById('addTrunkButton');
const calculateButton = document.getElementById('calculateButton');
const calculateManualButton = document.getElementById('calculateManualButton');
const exportButton = document.getElementById('exportButton');
const latitudeInput = document.getElementById('latitude');
const longitudeInput = document.getElementById('longitude');
const speciesSelect = document.getElementById('speciesSelect');
const phytosanitaryStatusSelect = document.getElementById('phytosanitaryStatus');
const treeTypeSelect = document.getElementById('treeType');
const ontogeneticAgeSelect = document.getElementById('ontogeneticAge');
const mapStatus = document.getElementById('mapStatus');
const languageSelect = document.getElementById('languageSelect');
const manualHeightInput = document.getElementById('manualHeight');
const manualMeasurementFields = document.getElementById('manualMeasurementFields');
const clinometerMeasurementFields = document.getElementById('clinometerMeasurementFields');
const distanceMethodFields = document.getElementById('distanceMethodFields');
const measurementDiagram = document.querySelector('.diagram-wrap');
const { t } = i18n;

const state = {
  measurements: getMeasurements(),
  editingId: null,
  lastResult: null,
  lastManualHeight: null,
};

function getMeasurementType() {
  return document.querySelector('input[name="measurementType"]:checked')?.value ?? 'clinometer';
}

function updateMeasurementType() {
  const manual = getMeasurementType() === 'manual';
  manualMeasurementFields.hidden = !manual;
  clinometerMeasurementFields.hidden = manual;
  distanceMethodFields.hidden = manual;
  calculateButton.hidden = manual;
  calculateManualButton.hidden = !manual;
}

document.querySelectorAll('input[name="measurementType"]').forEach((input) => {
  input.addEventListener('change', () => {
    updateMeasurementType();
    clearError();
  });
});

let locationWasAdjusted = false;
latitudeInput.addEventListener('input', () => {
  locationWasAdjusted = true;
});
longitudeInput.addEventListener('input', () => {
  locationWasAdjusted = true;
});

let locationMap;
try {
  locationMap = createCoordinateMap({
    element: document.getElementById('locationMap'),
    leaflet: window.L,
    mapStyleSelect: document.getElementById('mapStyleSelect'),
    latitudeInput,
    longitudeInput,
    onSelect: () => {
      locationWasAdjusted = true;
      setLocalizedText(mapStatus, 'gps.mapSelected');
      mapStatus.dataset.state = 'success';
    },
    onMapError: (key) => {
      setLocalizedText(mapStatus, key);
      mapStatus.dataset.state = 'error';
    },
  });
} catch (error) {
  setLocalizedText(mapStatus, 'gps.mapUnavailable');
  mapStatus.dataset.state = 'error';
}

const getLocationButton = document.getElementById('getLocationButton');
const locationStatus = document.getElementById('locationStatus');
const updateMapLocation = (coordinates) => locationMap?.setCoordinates(coordinates);

bindGpsCapture({
  button: getLocationButton,
  status: locationStatus,
  latitudeInput,
  longitudeInput,
  geolocation: navigator.geolocation,
  onCoordinates: updateMapLocation,
});

void locateUserOnLoad({
  button: getLocationButton,
  status: locationStatus,
  latitudeInput,
  longitudeInput,
  geolocation: navigator.geolocation,
  onCoordinates: updateMapLocation,
  shouldApply: () => !locationWasAdjusted,
});

measurementDateInput.value = new Date().toISOString().slice(0, 10);
i18n.applyTranslations();

function populateSpeciesOptions() {
  if (!speciesSelect) {
    return;
  }

  const previousSelection = speciesSelect.value || '';
  const datalist = document.getElementById('speciesSuggestions');
  if (!datalist) {
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const species of getSpeciesCatalog()) {
    const option = document.createElement('option');
    option.value = getSpeciesDisplayName(species);
    fragment.append(option);
  }

  datalist.replaceChildren(fragment);
  if (previousSelection) {
    const matchingSpecies = findSpeciesByDisplayName(previousSelection)
      ?? findSpeciesByIfnCode(previousSelection);
    speciesSelect.value = matchingSpecies ? getSpeciesDisplayName(matchingSpecies) : previousSelection;
  } else {
    speciesSelect.value = '';
  }
}

populateSpeciesOptions();

function formatMeters(value) {
  if (!Number.isFinite(value)) return t('common.notAvailable');
  return `${i18n.formatNumber(value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} m`;
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return t('common.notAvailable');
  return `${i18n.formatNumber(value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} %`;
}

function formatCoordinate(value) {
  if (value === null || value === undefined || value === '') return t('common.notAvailable');
  const coordinate = Number(value);
  if (!Number.isFinite(coordinate)) return t('common.notAvailable');
  return i18n.formatNumber(coordinate, {
    useGrouping: false,
    maximumFractionDigits: 15,
  });
}

function getTrunkDiameterInputValues() {
  if (!includeTrunkDiameters.checked) {
    return [];
  }

  return [...trunkDiameterList.querySelectorAll('.trunk-diameter-input')]
    .map((input) => input.value);
}

function getTrunkDiameterInputIds() {
  return [...trunkDiameterList.querySelectorAll('.trunk-diameter-input')]
    .map((input) => input.dataset.trunkId);
}

function createTrunkId() {
  return `trunk-${window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
}

function renderTrunkDiameterInputs(values = [''], ids = []) {
  const fragment = document.createDocumentFragment();

  values.forEach((value, index) => {
    const row = document.createElement('div');
    row.className = 'trunk-diameter-row';

    const label = document.createElement('label');
    label.className = 'field';
    const labelText = document.createElement('span');
    labelText.dataset.i18n = 'tree.trunkNumber';
    labelText.textContent = t('tree.trunkNumber', { number: index + 1 });

    const input = document.createElement('input');
    input.className = 'trunk-diameter-input';
    input.name = 'trunkDiameters[]';
    input.type = 'text';
    input.inputMode = 'decimal';
    input.autocomplete = 'off';
    input.value = value;
    input.dataset.trunkId = ids[index] || createTrunkId();
    let lastValidValue = input.value;
    input.addEventListener('beforeinput', (event) => {
      if (event.data === null || event.data === undefined) {
        return;
      }

      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? start;
      const candidate = `${input.value.slice(0, start)}${event.data}${input.value.slice(end)}`;
      if (!isPartialTrunkDiameter(candidate)) {
        event.preventDefault();
      }
    });
    input.addEventListener('paste', (event) => {
      const pastedValue = event.clipboardData?.getData('text');
      if (pastedValue === undefined) {
        return;
      }

      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? start;
      const candidate = `${input.value.slice(0, start)}${pastedValue}${input.value.slice(end)}`;
      if (!isPartialTrunkDiameter(candidate)) {
        event.preventDefault();
      }
    });
    input.addEventListener('input', () => {
      if (isPartialTrunkDiameter(input.value)) {
        lastValidValue = input.value;
      } else {
        input.value = lastValidValue;
      }
    });
    label.append(labelText, input);

    const removeButton = document.createElement('button');
    removeButton.className = 'icon-button';
    removeButton.type = 'button';
    removeButton.dataset.action = 'remove-trunk';
    removeButton.dataset.i18n = 'tree.removeTrunk';
    removeButton.dataset.i18nAriaLabel = 'tree.removeTrunk';
    removeButton.textContent = t('tree.removeTrunk');

    row.append(label, removeButton);
    fragment.append(row);
  });

  trunkDiameterList.replaceChildren(fragment);
}

function clearError() {
  errorBox.hidden = true;
  errorBox.textContent = '';
  errorBox.classList.remove('success');
  errorBox.classList.remove('error');
}

function showError(error) {
  errorBox.hidden = false;
  const message = typeof error === 'string' ? error : error?.message;
  const isTranslationKey = typeof error === 'string' && t(error) !== error;
  const key = error?.translationKey ?? (isTranslationKey ? error : getErrorTranslationKey(message));
  setLocalizedText(errorBox, key);
  errorBox.classList.remove('success');
  errorBox.classList.add('error');
}

function showSuccess(key, parameters = {}) {
  errorBox.hidden = false;
  setLocalizedText(errorBox, key, parameters);
  errorBox.classList.remove('error');
  errorBox.classList.add('success');
}

addTrunkButton.addEventListener('click', () => {
  const values = getTrunkDiameterInputValues();
  const ids = getTrunkDiameterInputIds();
  values.push('');
  ids.push(createTrunkId());
  renderTrunkDiameterInputs(values, ids);
  trunkDiameterList.lastElementChild?.querySelector('.trunk-diameter-input')?.focus();
});

includeTrunkDiameters.addEventListener('change', () => {
  trunkDiameterSection.hidden = !includeTrunkDiameters.checked;
  if (includeTrunkDiameters.checked && trunkDiameterList.children.length === 0) {
    renderTrunkDiameterInputs();
  }
});

trunkDiameterList.addEventListener('click', (event) => {
  const removeButton = event.target.closest('button[data-action="remove-trunk"]');
  if (!removeButton) return;

  const values = getTrunkDiameterInputValues();
  const ids = getTrunkDiameterInputIds();
  const rowIndex = [...trunkDiameterList.children].indexOf(removeButton.closest('.trunk-diameter-row'));
  if (rowIndex >= 0) {
    values.splice(rowIndex, 1);
    ids.splice(rowIndex, 1);
  }
  renderTrunkDiameterInputs(values, ids);
});

function getSelectedSpecies() {
  const selectedSpeciesName = speciesSelect?.value?.trim();
  if (!selectedSpeciesName) {
    return null;
  }

  return findSpeciesByDisplayName(selectedSpeciesName)
    ?? findSpeciesByIfnCode(selectedSpeciesName);
}

function getSpeciesFields() {
  const selectedSpecies = getSelectedSpecies();
  const enteredName = speciesSelect?.value?.trim() ?? '';

  return {
    speciesIfnCode: selectedSpecies?.ifnCode ?? null,
    speciesScientificName: selectedSpecies?.scientificName ?? (enteredName || null),
    speciesCommonName: selectedSpecies?.commonName ?? null,
  };
}

function readFormValues() {
  const selectedMethod = document.querySelector('input[name="distanceMethod"]:checked')?.value ?? 'horizontal';

  return {
    treeId: document.getElementById('treeId').value.trim(),
    date: document.getElementById('measurementDate').value,
    notes: document.getElementById('notes').value.trim(),
    ...getSpeciesFields(),
    method: selectedMethod,
    distance: parseNumericInput(document.getElementById('distance').value),
    clinometerPercent: parseNumericInput(document.getElementById('clinometerPercent').value),
    terrainSlopePercent: parseNumericInput(document.getElementById('terrainSlopePercent').value),
    observerHeight: parseNumericInput(document.getElementById('observerHeight').value),
  };
}

function buildMeasurementResult() {
  const values = readFormValues();
  const validated = validateMeasurement(values);

  const horizontalDistance = calculateHorizontalDistance({
    method: validated.method,
    distance: validated.distance,
    terrainSlopePercent: validated.terrainSlopePercent,
  });

  const terrainElevationDifference = calculateTerrainElevationDifference(
    horizontalDistance,
    validated.terrainSlopePercent,
  );

  const crownElevation = calculateCrownElevation(
    horizontalDistance,
    validated.clinometerPercent,
  );

  const estimatedHeight = calculateTreeHeight(validated);

  const result = {
    ...validated,
    treeId: values.treeId,
    date: values.date || new Date().toISOString().slice(0, 10),
    notes: values.notes,
    horizontalDistance,
    terrainElevationDifference,
    crownElevation,
    estimatedHeight,
    clinometerAngle: convertPercentToDegrees(validated.clinometerPercent),
    terrainAngle: convertPercentToDegrees(validated.terrainSlopePercent),
    methodDescription: validated.method === 'horizontal'
      ? 'D_h = D; Δh_base = D_h × (P_t / 100); H = h_ojo + D_h × tan(θ_copa) - Δh_base'
      : 'D_h = D_t × cos(θ_t); Δh_base = D_h × (P_t / 100); H = h_ojo + D_h × tan(θ_copa) - Δh_base',
  };

  if (estimatedHeight > 80 || estimatedHeight < 1) {
    result.warning = true;
  }

  return result;
}

function renderResultSummary(result) {
  const rows = [
    ['result.method', result.method === 'horizontal' ? t('distance.horizontal') : t('distance.slope')],
    ['result.inputDistance', formatMeters(result.distance)],
    ['result.horizontalDistance', formatMeters(result.horizontalDistance)],
    ['result.clinometer', formatPercent(result.clinometerPercent)],
    ['result.slope', formatPercent(result.terrainSlopePercent)],
    ['result.elevationDifference', formatMeters(result.terrainElevationDifference)],
    ['result.instrumentHeight', formatMeters(result.observerHeight)],
  ];
  const fragment = document.createDocumentFragment();
  for (const [labelKey, value] of rows) {
    const row = document.createElement('div');
    const label = document.createElement('dt');
    label.textContent = t(labelKey);
    const definition = document.createElement('dd');
    definition.textContent = value;
    row.append(label, definition);
    fragment.append(row);
  }
  resultSummary.replaceChildren(fragment);
}

function renderFormulaExplanation(result) {
  const narrative = t('result.formulaNarrative', {
    horizontalDistance: formatMeters(result.horizontalDistance),
    terrainDifference: formatMeters(result.terrainElevationDifference),
    crownElevation: formatMeters(result.crownElevation),
    observerHeight: formatMeters(result.observerHeight),
    estimatedHeight: formatMeters(result.estimatedHeight),
  });
  formulaExplanation.replaceChildren(document.createTextNode(narrative));
  if (result.warning) {
    const warning = document.createElement('strong');
    warning.textContent = ` ${t('result.warningLabel')} ${t('result.unusualHeight')}`;
    formulaExplanation.append(warning);
  }
}

function updateDiagram(result) {
  const svg = document.getElementById('measurementDiagram');
  const observerX = 72;
  const observerY = 150;
  const groundY = 176;
  const baseX = 290;
  const baseY = groundY - result.terrainElevationDifference * 8;
  const crownY = observerY - result.crownElevation * 8;
  const eyeLineTargetX = 180;

  svg.innerHTML = `
    <line x1="30" y1="${groundY}" x2="390" y2="${groundY}" stroke="#2a5d44" stroke-width="4" />
    <line x1="${observerX}" y1="${groundY}" x2="${baseX}" y2="${baseY}" stroke="#80a78f" stroke-width="4" />
    <line x1="${observerX}" y1="${observerY - 12}" x2="${observerX}" y2="${observerY - 36}" stroke="#1f6f43" stroke-width="3" />
    <line x1="${observerX}" y1="${observerY - 36}" x2="${eyeLineTargetX}" y2="${observerY - 36}" stroke="#1f6f43" stroke-dasharray="6 6" stroke-width="2" />
    <circle cx="${observerX}" cy="${observerY}" r="10" fill="#1f6f43" />
    <line x1="${baseX}" y1="${groundY}" x2="${baseX}" y2="${baseY}" stroke="#3d4d45" stroke-width="4" />
    <line x1="${baseX}" y1="${baseY}" x2="${baseX}" y2="${crownY}" stroke="#3d4d45" stroke-width="4" />
    <line x1="${baseX}" y1="${crownY}" x2="${baseX + 18}" y2="${crownY}" stroke="#3d4d45" stroke-width="3" />
  `;
  const labels = [
    [25, 212, t('result.observer')],
    [247, 210, t('result.base')],
    [244, crownY - 8, t('result.crown')],
    [120, 95, t('result.eyeHeight', { height: formatMeters(result.observerHeight) })],
  ];
  for (const [x, y, value] of labels) {
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', x);
    label.setAttribute('y', y);
    label.setAttribute('font-size', '12');
    label.setAttribute('fill', '#17312a');
    label.textContent = value;
    svg.append(label);
  }
}

function renderResult(result) {
  state.lastManualHeight = null;
  measurementDiagram.hidden = false;
  resultValue.textContent = formatMeters(result.estimatedHeight);
  renderResultSummary(result);
  renderFormulaExplanation(result);
  updateDiagram(result);
  state.lastResult = result;
}

function renderManualResult(height) {
  state.lastResult = null;
  state.lastManualHeight = height;
  measurementDiagram.hidden = true;
  resultValue.textContent = formatMeters(height);

  const row = document.createElement('div');
  const label = document.createElement('dt');
  label.textContent = t('result.estimatedHeight');
  const definition = document.createElement('dd');
  definition.textContent = formatMeters(height);
  row.append(label, definition);
  resultSummary.replaceChildren(row);
  formulaExplanation.textContent = t('result.manualExplanation');
}

function calculateAndRender() {
  try {
    if (getMeasurementType() === 'manual') {
      renderManualResult(validateManualHeight(manualHeightInput.value));
      clearError();
      return;
    }
    const result = buildMeasurementResult();
    clearError();
    renderResult(result);
  } catch (error) {
    showError(error);
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  calculateAndRender();
});

calculateManualButton.addEventListener('click', calculateAndRender);

saveButton.addEventListener('click', () => {
  try {
    locationWasAdjusted = true;
    const coordinates = validateCoordinates({
      latitude: latitudeInput.value,
      longitude: longitudeInput.value,
    });
    const trunkDiameterValues = getTrunkDiameterInputValues();
    const trunkInputIds = getTrunkDiameterInputIds();
    const common = {
      id: state.editingId ?? `tree-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      treeId: document.getElementById('treeId').value.trim(),
      treeType: treeTypeSelect.value,
      date: measurementDateInput.value || new Date().toISOString().slice(0, 10),
      notes: document.getElementById('notes').value.trim(),
      phytosanitaryStatus: phytosanitaryStatusSelect.value || null,
      ontogeneticAge: normalizeOntogeneticAge(ontogeneticAgeSelect.value),
      trunkDiameters: validateTrunkDiameters(trunkDiameterValues),
      trunkIds: trunkDiameterValues
        .flatMap((value, index) => String(value).trim() ? [trunkInputIds[index]] : []),
      ...getSpeciesFields(),
      ...coordinates,
    };
    let measurement;
    let result;

    if (getMeasurementType() === 'manual') {
      const estimatedHeight = validateManualHeight(manualHeightInput.value);
      measurement = {
        ...common,
        measurementType: 'manual',
        method: null,
        distance: null,
        clinometerPercent: null,
        terrainSlopePercent: null,
        observerHeight: null,
        horizontalDistance: null,
        estimatedHeight,
        terrainElevationDifference: null,
        clinometerAngle: null,
        terrainAngle: null,
        methodDescription: '',
      };
      renderManualResult(estimatedHeight);
    } else {
      result = buildMeasurementResult();
      measurement = {
        ...common,
        measurementType: 'clinometer',
        method: result.method,
        distance: result.distance,
        clinometerPercent: result.clinometerPercent,
        terrainSlopePercent: result.terrainSlopePercent,
        observerHeight: result.observerHeight,
        horizontalDistance: result.horizontalDistance,
        estimatedHeight: result.estimatedHeight,
        terrainElevationDifference: result.terrainElevationDifference,
        clinometerAngle: result.clinometerAngle,
        terrainAngle: result.terrainAngle,
        methodDescription: result.methodDescription,
      };
      renderResult(result);
    }

    if (state.editingId) {
      state.measurements = updateMeasurementById(state.editingId, measurement);
      state.editingId = null;
      setLocalizedText(saveButton, 'action.save');
      showSuccess('message.measurementUpdated');
    } else {
      state.measurements = addMeasurement(measurement);
      includeTrunkDiameters.checked = false;
      trunkDiameterSection.hidden = true;
      renderTrunkDiameterInputs();
      showSuccess('message.measurementSaved');
    }

    renderTable();
  } catch (error) {
    showError(error);
  }
});

exportButton.addEventListener('click', async () => {
  const workPlans = loadWorkPlansForExport();
  if (!state.measurements.length && !workPlans.length) {
    showError('message.noMeasurementsToExport');
    return;
  }

  try {
    const fileName = await exportMeasurementsToXlsx(state.measurements, workPlans);
    showSuccess('message.exportSuccess', { fileName });
  } catch (error) {
    showError(error);
  }
});

function renderTable() {
  const workPlans = loadWorkPlansForExport();
  const { plansByMeasurementId, unlinkedPlans } = groupWorkPlansByMeasurementId(
    state.measurements,
    workPlans,
  );
  const assessmentGroupCount = Math.max(
    unlinkedPlans.length ? 1 : 0,
    ...[...plansByMeasurementId.values()].map((plans) => plans.length),
  );
  const assessmentFields = getAssessmentTableFields();
  const dynamicHeaders = Array.from(
    { length: assessmentGroupCount },
    (_unused, groupIndex) => {
      const groupLabel = t('export.assessmentNumber', { number: groupIndex + 1 });
      return assessmentFields.map((field) => {
        const header = document.createElement('th');
        header.dataset.column = `assessment-${groupIndex + 1}-${field.key}`;
        header.textContent = `${groupLabel} — ${field.label}`;
        return header;
      });
    },
  ).flat();
  const actionHeader = baseTableHeaders.find((header) => header.dataset.column === 'actions');
  const visibleBaseHeaders = baseTableHeaders.filter((header) => header !== actionHeader);
  const headers = [...visibleBaseHeaders, ...dynamicHeaders, actionHeader];
  tableHead.replaceChildren(...headers);

  const columns = headers.map((header) => header.dataset.column);
  const fragment = document.createDocumentFragment();
  const appendRow = (measurement, plansForGroups) => {
    const row = document.createElement('tr');
    const values = measurement ? getMeasurementTableValues(measurement) : {};
    for (const header of visibleBaseHeaders) {
      appendTableCell(row, header.dataset.column, values[header.dataset.column] ?? '');
    }

    for (let groupIndex = 0; groupIndex < assessmentGroupCount; groupIndex += 1) {
      const plan = plansForGroups[groupIndex];
      const assessmentValues = plan ? getAssessmentTableValues(plan) : {};
      for (const field of assessmentFields) {
        appendTableCell(
          row,
          `assessment-${groupIndex + 1}-${field.key}`,
          assessmentValues[field.key] ?? '',
        );
      }
    }

    if (measurement) {
      const actionsCell = document.createElement('td');
      actionsCell.dataset.column = 'actions';
      const actions = document.createElement('div');
      actions.className = 'action-buttons';
      for (const [action, key] of [['edit', 'action.edit'], ['delete', 'action.delete']]) {
        const button = document.createElement('button');
        button.className = 'icon-button';
        button.type = 'button';
        button.dataset.action = action;
        button.dataset.id = measurement.id;
        button.dataset.i18n = key;
        button.textContent = t(key);
        actions.append(button);
      }
      actionsCell.append(actions);
      row.append(actionsCell);
    } else {
      appendTableCell(row, 'actions', '');
    }
    fragment.append(row);
  };

  for (const measurement of state.measurements) {
    appendRow(
      measurement,
      plansByMeasurementId.get(String(measurement.id)) ?? [],
    );
  }
  for (const plan of unlinkedPlans) appendRow(null, [plan]);

  if (!fragment.childNodes.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = columns.length;
    cell.className = 'empty-state';
    cell.textContent = t('table.empty');
    row.append(cell);
    fragment.append(row);
  }
  tableBody.replaceChildren(fragment);
}

function getAssessmentTableFields() {
  const fields = [
    { key: 'title', label: t('plan.recordTitle') },
    { key: 'date', label: t('plan.date') },
    { key: 'treeId', label: t('plan.treeId') },
    { key: 'genus', label: t('plan.genus') },
    { key: 'scientificName', label: t('plan.scientificName') },
    { key: 'commonName', label: t('plan.commonName') },
    { key: 'latitude', label: t('gps.latitude') },
    { key: 'longitude', label: t('gps.longitude') },
    { key: 'managerName', label: t('plan.managerName') },
    { key: 'managerDni', label: t('plan.managerDni') },
    { key: 'managerFamilyPhone', label: t('plan.managerFamilyPhone') },
    { key: 'managerSignature', label: t('plan.managerSignature') },
    { key: 'workers', label: t('plan.workersData') },
  ];
  for (const [key, labelKey] of [
    ['crown', 'plan.crown'],
    ['baseTrunk', 'plan.baseTrunk'],
    ['rootsEnvironment', 'plan.rootsEnvironment'],
  ]) {
    fields.push(
      { key: `${key}Condition`, label: `${t(labelKey)} — ${t('plan.condition')}` },
      { key: `${key}Observations`, label: `${t(labelKey)} — ${t('plan.observations')}` },
    );
  }
  fields.push(
    { key: 'health', label: t('plan.health') },
    { key: 'stability', label: t('plan.stability') },
    ...ANOMALIES.map(([value, labelKey]) => ({
      key: `anomaly-${value}`,
      label: t(labelKey),
    })),
    { key: 'generalObservations', label: t('plan.generalObservations') },
    { key: 'tasks', label: t('plan.tasks') },
    { key: 'platformReasons', label: t('plan.platformReasons') },
    { key: 'risks', label: t('plan.risks') },
    { key: 'targets', label: t('plan.targets') },
    { key: 'otherRisks', label: t('plan.otherRisks') },
    ...EQUIPMENT.map(([key, labelKey]) => ({
      key: `equipment-${key}`,
      label: t(labelKey),
    })),
    { key: 'supplies', label: t('plan.availableSupplies') },
    { key: 'meetingTopics', label: t('plan.priorMeeting') },
    { key: 'minimumThreePeople', label: t('plan.minimumThreePeople') },
    { key: 'meetingPoint', label: t('plan.meetingPoint') },
    { key: 'finalSafe', label: t('plan.finalSafe') },
    { key: 'completionDate', label: t('plan.completionDate') },
    { key: 'createdAt', label: t('operations.createdAt') },
    { key: 'updatedAt', label: t('operations.updatedAt') },
  );
  return fields;
}

function getPlanChoiceLabel(value, choices) {
  if (!value) return '';
  const choice = choices.find((candidate) => (
    Array.isArray(candidate) ? candidate[0] === value : candidate.value === value
  ));
  const labelKey = Array.isArray(choice) ? choice[1] : choice?.labelKey;
  return labelKey ? t(labelKey) : value;
}

function getPlanChoiceList(values, choices) {
  return Array.isArray(values)
    ? values.map((value) => getPlanChoiceLabel(value, choices)).join('; ')
    : '';
}

function formatWorkers(workers) {
  if (!Array.isArray(workers)) return '';

  return workers.map((worker, index) => {
    const workerLabel = t('plan.workerNumber', { number: index + 1 });
    if (!worker || typeof worker !== 'object') return `${workerLabel}: ${String(worker ?? '')}`;

    const details = [];
    if (worker.name !== null && worker.name !== undefined && worker.name !== '') {
      details.push(String(worker.name));
    }
    for (const [key, labelKey] of [
      ['dni', 'plan.dni'],
      ['familyPhone', 'plan.familyPhone'],
      ['signature', 'plan.workerSignature'],
    ]) {
      if (worker[key] !== null && worker[key] !== undefined && worker[key] !== '') {
        details.push(`${t(labelKey)}: ${worker[key]}`);
      }
    }

    return details.length ? `${workerLabel}: ${details.join('; ')}` : workerLabel;
  }).join('\n');
}

function getAssessmentTableValues(plan) {
  const assessment = plan.assessment;
  const values = {
    title: plan.title ?? '',
    date: plan.date ? i18n.formatDate(plan.date) : '',
    treeId: plan.tree?.treeId ?? '',
    genus: plan.tree?.genus ?? '',
    scientificName: plan.tree?.scientificName ?? '',
    commonName: plan.tree?.commonName ?? '',
    latitude: plan.tree?.latitude ?? '',
    longitude: plan.tree?.longitude ?? '',
    managerName: plan.manager?.name ?? '',
    managerDni: plan.manager?.dni ?? '',
    managerFamilyPhone: plan.manager?.familyPhone ?? '',
    managerSignature: plan.manager?.signature ?? '',
    workers: formatWorkers(plan.workers),
    health: getPlanChoiceLabel(assessment?.health, HEALTH_CHOICES),
    stability: getPlanChoiceLabel(assessment?.stability, STABILITY_CHOICES),
    generalObservations: assessment?.observations ?? '',
    tasks: getPlanChoiceList(plan.work?.tasks, TASKS),
    platformReasons: getPlanChoiceList(plan.work?.platformReasons, PLATFORM_REASONS),
    risks: getPlanChoiceList(plan.work?.risks, RISKS),
    targets: plan.work?.targets ?? '',
    otherRisks: plan.work?.otherRisks ?? '',
    supplies: getPlanChoiceList(plan.equipment?.supplies, SUPPLIES),
    meetingTopics: getPlanChoiceList(plan.meeting?.topics, MEETING_TOPICS),
    minimumThreePeople: getPlanChoiceLabel(plan.meeting?.minimumThreePeople, YES_NO),
    meetingPoint: plan.meeting?.point ?? '',
    finalSafe: getPlanChoiceLabel(plan.finalSafe, YES_NO),
    completionDate: plan.completionDate ? i18n.formatDate(plan.completionDate) : '',
    createdAt: plan.createdAt
      ? i18n.formatDate(plan.createdAt, { dateStyle: 'medium', timeStyle: 'short' })
      : '',
    updatedAt: plan.updatedAt
      ? i18n.formatDate(plan.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })
      : '',
  };
  for (const [key] of EQUIPMENT) {
    values[`equipment-${key}`] = getPlanChoiceLabel(plan.equipment?.checks?.[key], YES_NO);
  }
  for (const [key] of [
    ['crown'],
    ['baseTrunk'],
    ['rootsEnvironment'],
  ]) {
    values[`${key}Condition`] = getPlanChoiceLabel(
      assessment?.conditions?.[key]?.condition,
      CONDITION_CHOICES,
    );
    values[`${key}Observations`] = assessment?.conditions?.[key]?.observations ?? '';
  }
  for (const [value] of ANOMALIES) {
    values[`anomaly-${value}`] = Array.isArray(assessment?.anomalies)
      ? t(assessment.anomalies.includes(value) ? 'operations.yes' : 'operations.no')
      : '';
  }
  return values;
}

function getMeasurementTableValues(entry) {
  const speciesIfnCode = entry.speciesIfnCode ?? entry.species?.ifnCode ?? '';
  return {
    treeId: entry.treeId || t('table.unnamedTree'),
    scientificName: entry.speciesScientificName
      || entry.species?.scientificName
      || findSpeciesByIfnCode(speciesIfnCode)?.scientificName
      || '',
    commonName: entry.speciesCommonName ?? entry.species?.commonName ?? '',
    date: entry.date ? i18n.formatDate(entry.date) : t('common.notAvailable'),
    notes: entry.notes ?? '',
    estimatedHeight: formatMeters(entry.estimatedHeight),
    latitude: formatCoordinate(entry.latitude),
    longitude: formatCoordinate(entry.longitude),
    phytosanitaryStatus: getPhytosanitaryStatusLabel(
      entry.phytosanitaryStatus,
      t,
      t('tree.phytosanitaryNotEvaluated'),
    ),
    treeType: getTreeTypeLabel(entry.treeType, t),
    ontogeneticAge: getOntogeneticAgeLabel(entry.ontogeneticAge, t) ?? '',
    trunkDiameters: formatTrunkDiameters(entry.trunkDiameters),
  };
}

function appendTableCell(row, column, value) {
  const cell = document.createElement('td');
  cell.dataset.column = column;
  if (
    column === 'notes'
    || /Observations$/.test(column)
    || [
      'workers',
      'tasks',
      'platformReasons',
      'risks',
      'targets',
      'otherRisks',
      'supplies',
      'meetingTopics',
      'meetingPoint',
    ].some((field) => column === field || column.endsWith(`-${field}`))
  ) {
    cell.classList.add('table-long-text');
  }
  cell.textContent = value;
  row.append(cell);
}

function formatTrunkDiameters(diameters) {
  if (!Array.isArray(diameters) || diameters.length === 0) {
    return t('common.notAvailable');
  }

  return diameters
    .map((diameter, index) => (
      `${t('tree.trunkNumber', { number: index + 1 })}: ${i18n.formatNumber(diameter, { maximumFractionDigits: 3 })} cm`
    ))
    .join('; ');
}

tableBody.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const { action, id } = button.dataset;
  const target = state.measurements.find((entry) => entry.id === id);
  if (!target) return;

  if (action === 'delete') {
    const treeName = target.treeId || t('table.unnamedTree');
    if (!window.confirm(t('message.confirmDelete', { treeName }))) return;
    state.measurements = deleteMeasurementById(id);
    if (state.editingId === id) {
      state.editingId = null;
      setLocalizedText(saveButton, 'action.save');
    }
    renderTable();
    showSuccess('message.measurementDeleted');
    return;
  }

  if (action === 'edit') {
    locationWasAdjusted = true;
    state.editingId = id;
    const measurementType = target.measurementType === 'manual' ? 'manual' : 'clinometer';
    document.querySelector(`input[name="measurementType"][value="${measurementType}"]`).checked = true;
    updateMeasurementType();
    setLocalizedText(saveButton, 'action.update');
    document.getElementById('treeId').value = target.treeId || '';
    treeTypeSelect.value = target.treeType || '';
    ontogeneticAgeSelect.value = normalizeOntogeneticAge(target.ontogeneticAge) ?? '';
    const targetSpecies = target.speciesIfnCode != null && target.speciesIfnCode !== ''
      ? findSpeciesByIfnCode(target.speciesIfnCode)
      : null;
    speciesSelect.value = targetSpecies
      ? getSpeciesDisplayName(targetSpecies)
      : target.speciesScientificName || '';
    phytosanitaryStatusSelect.value = target.phytosanitaryStatus || '';
    const trunkDiameters = Array.isArray(target.trunkDiameters) ? target.trunkDiameters : [];
    const trunkIds = Array.isArray(target.trunkIds) ? target.trunkIds : [];
    includeTrunkDiameters.checked = trunkDiameters.length > 0;
    trunkDiameterSection.hidden = !includeTrunkDiameters.checked;
    renderTrunkDiameterInputs(
      trunkDiameters.length ? trunkDiameters.map(String) : [''],
      trunkDiameters.length ? trunkDiameters.map((_diameter, index) => trunkIds[index]) : [],
    );
    document.getElementById('measurementDate').value = target.date || new Date().toISOString().slice(0, 10);
    document.getElementById('notes').value = target.notes || '';
    if (measurementType === 'clinometer') {
      document.querySelector(`input[name="distanceMethod"][value="${target.method ?? 'horizontal'}"]`).checked = true;
    }
    document.getElementById('distance').value = target.distance ?? '';
    document.getElementById('clinometerPercent').value = target.clinometerPercent ?? '';
    document.getElementById('terrainSlopePercent').value = target.terrainSlopePercent ?? '';
    document.getElementById('observerHeight').value = target.observerHeight ?? '';
    manualHeightInput.value = measurementType === 'manual' ? String(target.estimatedHeight) : '';
    if (measurementType === 'manual') {
      document.getElementById('distance').value = '';
      document.getElementById('clinometerPercent').value = '';
      document.getElementById('terrainSlopePercent').value = '';
      document.getElementById('observerHeight').value = '';
    }
    latitudeInput.value = target.latitude ?? '';
    longitudeInput.value = target.longitude ?? '';
    locationMap?.setCoordinates({
      latitude: target.latitude ?? null,
      longitude: target.longitude ?? null,
    });
    if (measurementType === 'manual') renderManualResult(target.estimatedHeight);
    else calculateAndRender();
  }
});

languageSelect.addEventListener('change', () => {
  i18n.setLanguage(languageSelect.value);
  populateSpeciesOptions();
  renderTrunkDiameterInputs(getTrunkDiameterInputValues(), getTrunkDiameterInputIds());
  locationMap?.setLanguage();
  renderTable();
  if (state.lastResult) renderResult(state.lastResult);
  else if (state.lastManualHeight !== null) renderManualResult(state.lastManualHeight);
  if (state.editingId) {
    setLocalizedText(saveButton, 'action.update');
  } else {
    setLocalizedText(saveButton, 'action.save');
  }
  workPlanFeature.refresh();
  emergencyInfoFeature.refresh();
});

function activateWorkspace(name) {
  const workspaces = [...document.querySelectorAll('[data-workspace]')];
  const buttons = [...document.querySelectorAll('.workspace-nav button[data-view]')];
  const selectedButton = buttons.find((button) => button.dataset.view === name);
  if (!selectedButton || !workspaces.some((workspace) => workspace.dataset.workspace === name)) return;

  const focusWillBeHidden = workspaces.some((workspace) => (
    workspace.dataset.workspace !== name && workspace.contains(document.activeElement)
  ));
  for (const workspace of workspaces) {
    workspace.hidden = workspace.dataset.workspace !== name;
  }
  for (const button of buttons) {
    const active = button === selectedButton;
    button.classList.toggle('is-active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  if (focusWillBeHidden) selectedButton.focus();
  if (name === 'inventory') renderTable();
  if (name === 'work-plan') workPlanFeature.refresh();
  if (name === 'emergency-info') {
    emergencyInfoFeature.refresh();
    emergencyInfoFeature.activate();
  }
}

const workPlanFeature = initializeWorkPlanFeature({
  getMeasurements: () => state.measurements,
  activateView: activateWorkspace,
});
const emergencyInfoFeature = initializeEmergencyInfoFeature({ activateView: activateWorkspace });

document.querySelector('.workspace-nav')?.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-view]');
  if (button) activateWorkspace(button.dataset.view);
});

activateWorkspace('inventory');

window.addEventListener('afterprint', () => {
  delete document.body.dataset.printReport;
});

renderTrunkDiameterInputs();
renderTable();
resultValue.textContent = formatMeters(0);
updateMeasurementType();
