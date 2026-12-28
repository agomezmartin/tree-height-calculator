import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

test('el formulario guarda mediciones con y sin GPS, conserva y permite actualizar coordenadas', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { url: 'https://example.test/' });
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let initialGpsRequest;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.localStorage = dom.window.localStorage;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      geolocation: {
        getCurrentPosition(_success, error, options) {
          initialGpsRequest = options;
          error({ code: 1 });
        },
      },
    },
  });

  try {
    await import(`../js/app.js?integration=${Date.now()}`);
    const { document } = dom.window;
    const tableCell = (row, column) => row.querySelector(`[data-column="${column}"]`).textContent;
    const tableRowForTree = (treeId) => [...document.querySelectorAll('#measurementTableBody tr')]
      .find((row) => tableCell(row, 'treeId') === treeId);
    assert.equal(document.documentElement.lang, 'es');
    assert.equal(document.querySelector('h1').textContent, 'Inventario de arbolado');
    assert.equal(document.querySelector('.eyebrow').textContent, 'Herramientas de campo para arboricultura');
    assert.match(document.querySelector('[data-workspace="inventory"] .operation-heading p').textContent, /clinómetro/);
    assert.match(document.querySelector('[data-workspace="inventory"] .operation-heading p').textContent, /QGIS/);
    assert.equal(document.title, 'Inventario de arbolado');
    assert.equal(document.querySelector('meta[name="description"]').content,
      'Mide y registra árboles con GPS y clinómetro, planifica trabajos y crea fichas de emergencia con mapas e informes PDF; exporta datos a Excel.');
    assert.equal(document.querySelector('meta[property="og:title"]').content, document.title);
    assert.equal(document.querySelector('meta[name="twitter:description"]').content,
      document.querySelector('meta[name="description"]').content);
    document.getElementById('exportButton').click();
    assert.equal(
      document.getElementById('formError').textContent,
      'No hay mediciones guardadas para exportar.',
    );
    assert.deepEqual(initialGpsRequest, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
    const setRequiredMeasurements = () => {
      document.getElementById('distance').value = '20';
      document.getElementById('clinometerPercent').value = '80';
      document.getElementById('terrainSlopePercent').value = '0';
      document.getElementById('observerHeight').value = '1.7';
    };
    const speciesSelect = document.getElementById('speciesSelect');
    const phytosanitaryStatusSelect = document.getElementById('phytosanitaryStatus');
    const treeTypeSelect = document.getElementById('treeType');
    const ontogeneticAgeSelect = document.getElementById('ontogeneticAge');
    assert.equal(document.querySelectorAll('#ontogeneticAge').length, 1);
    assert.equal(document.querySelectorAll('label.field span[data-i18n="tree.ontogeneticAge"]').length, 1);
    const speciesSuggestions = document.getElementById('speciesSuggestions');
    assert.equal(speciesSuggestions.options.length > 1, true);
    assert.equal(speciesSelect.value, '');
    assert.match([...speciesSuggestions.options].find((option) => option.value.includes('Quercus ilex')).value, /Quercus ilex/);
    assert.ok([...speciesSuggestions.options].some((option) => option.value === 'Viburnum tinus — Durillo'));
    assert.deepEqual(
      [...phytosanitaryStatusSelect.options].map((option) => option.value),
      ['', 'good', 'acceptable', 'deficient', 'critical'],
    );
    assert.deepEqual(
      [...phytosanitaryStatusSelect.options].map((option) => option.textContent),
      ['Sin evaluar', 'Bueno', 'Aceptable', 'Deficiente', 'Crítico'],
    );
    assert.ok(treeTypeSelect);
    assert.deepEqual(
      [...treeTypeSelect.options].map((option) => option.value),
      ['', 'broadleaf', 'conifer', 'palm'],
    );
    assert.deepEqual(
      [...treeTypeSelect.options].map((option) => option.textContent),
      ['Selecciona un tipo de arbolado', 'Frondosa', 'Conífera', 'Palmera'],
    );
    assert.deepEqual(
      [...ontogeneticAgeSelect.options].map((option) => option.value),
      ['', 'young', 'adult', 'mature', 'senescent'],
    );
    assert.deepEqual(
      [...ontogeneticAgeSelect.options].map((option) => option.textContent),
      ['Selecciona una edad ontogénica', 'Joven', 'Adulto', 'Maduro', 'Senescente'],
    );
    assert.equal(ontogeneticAgeSelect.value, '');
    const getSavedMeasurements = () => JSON.parse(localStorage.getItem('treeMeasurements'));
    const saveButton = document.getElementById('saveButton');
    const calculateButton = document.getElementById('calculateButton');
    const calculateManualButton = document.getElementById('calculateManualButton');
    const includeTrunkDiameters = document.getElementById('includeTrunkDiameters');
    const trunkDiameterSection = document.getElementById('trunkDiameterSection');
    const measurementTypeFieldset = document.querySelector('input[name="measurementType"]').closest('fieldset');
    const treeFieldset = document.querySelector('fieldset > legend[data-i18n="tree.section"]').parentElement;
    assert.ok(measurementTypeFieldset);
    assert.ok(treeFieldset);
    assert.equal(treeFieldset.hidden, false);
    assert.equal(calculateButton.hidden, false);
    assert.equal(calculateManualButton.hidden, true);
    assert.equal(includeTrunkDiameters.checked, false);
    assert.equal(trunkDiameterSection.hidden, true);

    setRequiredMeasurements();
    document.getElementById('treeId').value = 'Sin GPS';
    speciesSelect.value = 'Viburnum tinus — Durillo';
    includeTrunkDiameters.checked = true;
    includeTrunkDiameters.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    assert.equal(trunkDiameterSection.hidden, false);
    const trunkInput = document.querySelector('.trunk-diameter-input');
    const invalidBeforeInput = new dom.window.InputEvent('beforeinput', {
      data: '1e3',
      inputType: 'insertFromPaste',
      bubbles: true,
      cancelable: true,
    });
    trunkInput.dispatchEvent(invalidBeforeInput);
    assert.equal(invalidBeforeInput.defaultPrevented, true);
    const invalidPaste = new dom.window.Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(invalidPaste, 'clipboardData', {
      value: { getData: () => '12cm' },
    });
    trunkInput.dispatchEvent(invalidPaste);
    assert.equal(invalidPaste.defaultPrevented, true);

    const validPaste = new dom.window.Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(validPaste, 'clipboardData', {
      value: { getData: () => '12,5' },
    });
    trunkInput.dispatchEvent(validPaste);
    assert.equal(validPaste.defaultPrevented, false);
    trunkInput.value = '12,5';
    trunkInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    trunkInput.value = '12cm';
    trunkInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.equal(trunkInput.value, '12,5');
    trunkInput.value = '1e3';
    saveButton.click();
    assert.equal(getSavedMeasurements(), null);
    assert.match(document.getElementById('formError').textContent, /DAP/);
    trunkInput.value = '0';
    saveButton.click();
    assert.match(document.getElementById('formError').textContent, /mayor que 0 cm/);
    trunkInput.value = '22';
    includeTrunkDiameters.checked = false;
    includeTrunkDiameters.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    assert.equal(trunkDiameterSection.hidden, true);
    saveButton.click();
    let measurements = getSavedMeasurements();
    assert.equal(measurements.length, 1);
    assert.deepEqual(measurements[0].trunkDiameters, []);
    assert.equal(measurements[0].speciesIfnCode, 0);
    assert.equal(measurements[0].speciesScientificName, 'Viburnum tinus');
    assert.equal(measurements[0].speciesCommonName, 'Durillo');
    assert.equal(measurements[0].latitude, null);
    assert.equal(measurements[0].longitude, null);
    assert.equal(measurements[0].phytosanitaryStatus, null);
    assert.equal(measurements[0].treeType, '');
    assert.equal(measurements[0].ontogeneticAge, null);
    assert.ok(Math.abs(measurements[0].estimatedHeight - 17.7) < 1e-9);
    const noGpsRow = document.querySelector('#measurementTableBody tr');
    assert.equal(tableCell(noGpsRow, 'scientificName'), 'Viburnum tinus');
    assert.equal(tableCell(noGpsRow, 'latitude'), '—');
    assert.equal(tableCell(noGpsRow, 'longitude'), '—');
    assert.equal(tableCell(noGpsRow, 'phytosanitaryStatus'), 'Sin evaluar');
    assert.equal(tableCell(noGpsRow, 'treeType'), '');
    assert.equal(tableCell(noGpsRow, 'ontogeneticAge'), '');
    assert.equal(tableCell(noGpsRow, 'trunkDiameters'), '—');

    setRequiredMeasurements();
    includeTrunkDiameters.checked = true;
    includeTrunkDiameters.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    speciesSelect.value = 'Quercus ilex — Encina';
    phytosanitaryStatusSelect.value = 'good';
    treeTypeSelect.value = 'conifer';
    ontogeneticAgeSelect.value = 'young';
    document.querySelector('.trunk-diameter-input').value = '35,5';
    document.getElementById('addTrunkButton').click();
    document.querySelectorAll('.trunk-diameter-input')[1].value = '22.25';
    document.getElementById('treeId').value = 'Con GPS';
    document.getElementById('latitude').value = '40,123456789';
    document.getElementById('longitude').value = '-3,987654321';
    saveButton.click();
    measurements = getSavedMeasurements();
    const withGps = measurements.find((entry) => entry.treeId === 'Con GPS');
    assert.equal(measurements.find((entry) => entry.treeId === 'Sin GPS').phytosanitaryStatus, null);
    assert.equal(withGps.speciesIfnCode, 45);
    assert.equal(withGps.speciesScientificName, 'Quercus ilex');
    assert.equal(withGps.speciesCommonName, 'Encina');
    assert.equal(withGps.phytosanitaryStatus, 'good');
    assert.equal(withGps.treeType, 'conifer');
    assert.equal(withGps.ontogeneticAge, 'young');
    assert.deepEqual(withGps.trunkDiameters, [35.5, 22.25]);
    assert.equal(withGps.trunkIds.length, 2);
    assert.notEqual(withGps.trunkIds[0], withGps.trunkIds[1]);
    assert.equal(withGps.latitude, 40.123456789);
    assert.equal(withGps.longitude, -3.987654321);
    const gpsRow = tableRowForTree('Con GPS');
    assert.equal(tableCell(gpsRow, 'treeId'), 'Con GPS');
    assert.equal(tableCell(gpsRow, 'scientificName'), 'Quercus ilex');
    assert.equal(gpsRow.querySelector('[data-column="measurementType"]'), null);
    assert.equal(tableCell(gpsRow, 'latitude'), '40,123456789');
    assert.equal(tableCell(gpsRow, 'longitude'), '-3,987654321');
    assert.equal(tableCell(gpsRow, 'phytosanitaryStatus'), 'Bueno');
    assert.equal(tableCell(gpsRow, 'treeType'), 'Conífera');
    assert.equal(tableCell(gpsRow, 'ontogeneticAge'), 'Joven');
    assert.equal(tableCell(gpsRow, 'trunkDiameters'), 'Tronco 1: 35,5 cm; Tronco 2: 22,25 cm');
    assert.equal(gpsRow.querySelector('[data-column="trunkIds"]'), null);
    assert.equal(document.querySelector('.trunk-diameter-input').value, '');

    setRequiredMeasurements();
    speciesSelect.value = 'Especie personalizada';
    treeTypeSelect.value = 'broadleaf';
    ontogeneticAgeSelect.value = 'adult';
    document.getElementById('treeId').value = 'Árbol personalizado';
    saveButton.click();
    measurements = getSavedMeasurements();
    const customSpeciesTree = measurements.find((entry) => entry.treeId === 'Árbol personalizado');
    assert.equal(customSpeciesTree.speciesIfnCode, null);
    assert.equal(customSpeciesTree.speciesScientificName, 'Especie personalizada');
    assert.equal(customSpeciesTree.treeType, 'broadleaf');
    assert.equal(customSpeciesTree.ontogeneticAge, 'adult');
    const customSpeciesRow = tableRowForTree('Árbol personalizado');
    assert.equal(tableCell(customSpeciesRow, 'scientificName'), 'Especie personalizada');
    assert.equal(tableCell(customSpeciesRow, 'treeType'), 'Frondosa');
    assert.equal(tableCell(customSpeciesRow, 'ontogeneticAge'), 'Adulto');

    document.querySelector(`[data-action="edit"][data-id="${customSpeciesTree.id}"]`).click();
    assert.equal(speciesSelect.value, 'Especie personalizada');
    document.getElementById('notes').value = 'Especie no catalogada';
    saveButton.click();
    assert.equal(
      getSavedMeasurements().find((entry) => entry.id === customSpeciesTree.id).speciesScientificName,
      'Especie personalizada',
    );

    document.querySelector(`[data-action="edit"][data-id="${withGps.id}"]`).click();
    assert.equal(speciesSelect.value, 'Quercus ilex — Encina');
    assert.equal(phytosanitaryStatusSelect.value, 'good');
    assert.equal(ontogeneticAgeSelect.value, 'young');
    assert.equal(includeTrunkDiameters.checked, true);
    assert.equal(trunkDiameterSection.hidden, false);
    assert.deepEqual(
      [...document.querySelectorAll('.trunk-diameter-input')].map((input) => input.value),
      ['35.5', '22.25'],
    );
    document.getElementById('notes').value = 'Notas editadas';
    saveButton.click();
    measurements = getSavedMeasurements();
    const edited = measurements.find((entry) => entry.id === withGps.id);
    assert.equal(edited.speciesIfnCode, 45);
    assert.equal(edited.speciesScientificName, 'Quercus ilex');
    assert.equal(edited.phytosanitaryStatus, 'good');
    assert.equal(edited.treeType, 'conifer');
    assert.equal(edited.ontogeneticAge, 'young');
    assert.deepEqual(edited.trunkDiameters, [35.5, 22.25]);
    assert.deepEqual(edited.trunkIds, withGps.trunkIds);
    assert.equal(edited.latitude, 40.123456789);
    assert.equal(edited.longitude, -3.987654321);
    assert.equal(edited.notes, 'Notas editadas');
    const editedRow = tableRowForTree('Con GPS');
    assert.equal(tableCell(editedRow, 'scientificName'), 'Quercus ilex');
    assert.equal(tableCell(editedRow, 'latitude'), '40,123456789');
    assert.equal(tableCell(editedRow, 'longitude'), '-3,987654321');
    assert.equal(tableCell(editedRow, 'phytosanitaryStatus'), 'Bueno');
    assert.equal(tableCell(editedRow, 'treeType'), 'Conífera');
    assert.equal(tableCell(editedRow, 'ontogeneticAge'), 'Joven');
    assert.equal(tableCell(editedRow, 'trunkDiameters'), 'Tronco 1: 35,5 cm; Tronco 2: 22,25 cm');
    assert.equal(editedRow.querySelector('[data-column="trunkIds"]'), null);

    document.querySelector(`[data-action="edit"][data-id="${withGps.id}"]`).click();
    document.querySelector('.trunk-diameter-row button[data-action="remove-trunk"]').click();
    assert.equal(document.querySelectorAll('.trunk-diameter-input').length, 1);
    document.querySelector('.trunk-diameter-input').value = '35.5';
    saveButton.click();
    assert.deepEqual(
      getSavedMeasurements().find((entry) => entry.id === withGps.id).trunkDiameters,
      [35.5],
    );
    assert.deepEqual(
      getSavedMeasurements().find((entry) => entry.id === withGps.id).trunkIds,
      [withGps.trunkIds[1]],
    );

    document.querySelector(`[data-action="edit"][data-id="${withGps.id}"]`).click();
    document.getElementById('latitude').value = '0';
    document.getElementById('longitude').value = '0';
    saveButton.click();
    measurements = getSavedMeasurements();
    assert.equal(measurements.find((entry) => entry.id === withGps.id).latitude, 0);
    assert.equal(measurements.find((entry) => entry.id === withGps.id).longitude, 0);

    document.querySelector(`[data-action="edit"][data-id="${withGps.id}"]`).click();
    document.getElementById('longitude').value = '';
    const countBeforeInvalidSave = getSavedMeasurements().length;
    saveButton.click();
    assert.equal(getSavedMeasurements().length, countBeforeInvalidSave);
    assert.match(document.getElementById('formError').textContent, /tanto la latitud como la longitud/);
    document.getElementById('measurementForm').dispatchEvent(
      new dom.window.Event('submit', { bubbles: true, cancelable: true }),
    );
    assert.equal(document.getElementById('treeHeightResult').textContent, '17,70 m');

    document.querySelector(`[data-action="edit"][data-id="${withGps.id}"]`).click();
    document.getElementById('latitude').value = '';
    document.getElementById('longitude').value = '';
    saveButton.click();
    const cleared = getSavedMeasurements().find((entry) => entry.id === withGps.id);
    assert.equal(cleared.latitude, null);
    assert.equal(cleared.longitude, null);

    document.querySelector(`[data-action="edit"][data-id="${withGps.id}"]`).click();
    const confirmationMessages = [];
    dom.window.confirm = (message) => {
      confirmationMessages.push(message);
      return false;
    };
    document.querySelector(`[data-action="delete"][data-id="${withGps.id}"]`).click();
    assert.equal(getSavedMeasurements().some((entry) => entry.id === withGps.id), true);
    assert.match(confirmationMessages[0], /Con GPS/);

    dom.window.confirm = (message) => {
      confirmationMessages.push(message);
      return true;
    };
    document.querySelector(`[data-action="delete"][data-id="${withGps.id}"]`).click();
    assert.equal(getSavedMeasurements().some((entry) => entry.id === withGps.id), false);
    assert.equal(confirmationMessages.length, 2);

    const languageSelect = document.getElementById('languageSelect');
    languageSelect.value = 'en';
    languageSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    assert.equal(document.documentElement.lang, 'en');
    assert.equal(document.querySelector('h1').textContent, 'Tree inventory');
    assert.equal(document.title, 'Tree inventory');
    assert.equal(document.querySelector('meta[property="og:locale"]').content, 'en_US');
    assert.equal(document.querySelector('meta[name="description"]').content,
      'Measure and record trees with GPS and a clinometer, plan work, and create emergency sheets with maps and printable PDF reports; export data to Excel.');
    assert.equal(document.querySelector('#treeHeightResult').textContent, '17.70 m');
    assert.equal(
      [...document.querySelectorAll('#measurementTableHead [data-column]')]
        .some((header) => [
          'method',
          'distance',
          'clinometerPercent',
          'terrainSlopePercent',
          'observerHeight',
        ].includes(header.dataset.column)),
      false,
    );
    assert.equal(
      tableCell(tableRowForTree('Árbol personalizado'), 'treeType'),
      'Broadleaf',
    );
    assert.equal(treeTypeSelect.options[1].textContent, 'Broadleaf');
    assert.match(document.getElementById('locationStatus').textContent, /Location permission was denied/);
    assert.equal(document.getElementById('treeId').value, 'Con GPS');

    const navigationButtons = [...document.querySelectorAll('.workspace-nav button[data-view]')];
    const assertActiveWorkspace = (name) => {
      const visibleWorkspaces = new Set(
        [...document.querySelectorAll('[data-workspace]')]
          .filter((workspace) => !workspace.hidden)
          .map((workspace) => workspace.dataset.workspace),
      );
      assert.deepEqual([...visibleWorkspaces], [name]);
      for (const button of navigationButtons) {
        const active = button.dataset.view === name;
        assert.equal(button.classList.contains('is-active'), active);
        assert.equal(button.getAttribute('aria-current'), active ? 'page' : null);
      }
    };

    assertActiveWorkspace('inventory');
    document.getElementById('treeId').value = 'Árbol conservado';
    const workPlanButton = document.querySelector('[data-view="work-plan"]');
    const emergencyInfoButton = document.querySelector('[data-view="emergency-info"]');
    workPlanButton.click();
    assertActiveWorkspace('work-plan');
    assert.equal(document.getElementById('workPlanView').hidden, false);
    assert.equal(document.querySelector('#workPlanView h2').textContent, 'Work and emergency plan');
    assert.equal(document.querySelector('#workPlanView [name="managerName"]').previousElementSibling.textContent,
      'Supervisor or safety lead name *');
    const managerName = document.querySelector('#workPlanView [name="managerName"]');
    managerName.value = 'Responsable conservado';
    managerName.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    managerName.focus();

    emergencyInfoButton.click();
    assertActiveWorkspace('emergency-info');
    assert.equal(document.activeElement, emergencyInfoButton);
    assert.equal(document.getElementById('emergencyInfoView').hidden, false);
    assert.equal(document.querySelector('#emergencyInfoView h2').textContent, 'Emergency information');
    assert.match(document.querySelector('#emergencyInfoView .emergency-warning').textContent, /Never hang up on 112/);
    const callerName = document.querySelector('#emergencyInfoView [name="callerName"]');
    callerName.value = 'Contacto conservado';
    callerName.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    document.querySelector('[data-view="inventory"]').click();
    assertActiveWorkspace('inventory');
    assert.equal(document.getElementById('treeId').value, 'Árbol conservado');
    workPlanButton.click();
    assertActiveWorkspace('work-plan');
    assert.equal(managerName.value, 'Responsable conservado');
    emergencyInfoButton.click();
    assertActiveWorkspace('emergency-info');
    assert.equal(callerName.value, 'Contacto conservado');
    assert.equal(document.querySelectorAll('#workPlanView #workPlanForm').length, 1);
    assert.equal(document.querySelectorAll('#emergencyInfoView #emergencyInfoForm').length, 1);

    languageSelect.value = 'es';
    languageSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));

    document.querySelector('input[name="measurementType"][value="manual"]').click();
    assert.equal(treeFieldset.hidden, false);
    assert.equal(calculateButton.hidden, true);
    assert.equal(calculateManualButton.hidden, false);
    assert.equal(calculateManualButton.textContent, 'Mostrar altura introducida');
    document.getElementById('manualHeight').value = '12,5';
    document.getElementById('treeId').value = 'Manual';
    treeTypeSelect.value = 'palm';
    ontogeneticAgeSelect.value = 'mature';
    calculateManualButton.click();
    assert.equal(document.getElementById('treeHeightResult').textContent, '12,50 m');
    assert.equal(document.querySelector('#resultSummary dd').textContent, '12,50 m');
    assert.equal(
      document.getElementById('formulaExplanation').textContent,
      'Altura introducida directamente por el usuario; no se han realizado mediciones con clinómetro.',
    );

    languageSelect.value = 'en';
    languageSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    assert.equal(calculateManualButton.textContent, 'Show entered height');
    calculateManualButton.click();
    assert.equal(document.getElementById('treeHeightResult').textContent, '12.50 m');
    assert.equal(document.querySelector('#resultSummary dd').textContent, '12.50 m');
    languageSelect.value = 'es';
    languageSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));

    phytosanitaryStatusSelect.value = '';
    saveButton.click();
    const manual = getSavedMeasurements().find((entry) => entry.treeId === 'Manual');
    assert.equal(manual.measurementType, 'manual');
    assert.equal(manual.estimatedHeight, 12.5);
    assert.equal(manual.treeType, 'palm');
    assert.equal(manual.ontogeneticAge, 'mature');
    assert.equal(manual.method, null);
    assert.equal(manual.distance, null);
    assert.equal(manual.clinometerPercent, null);
    assert.equal(manual.terrainSlopePercent, null);
    assert.equal(manual.observerHeight, null);

    const manualRow = tableRowForTree('Manual');
    assert.equal(manualRow.querySelector('[data-column="measurementType"]'), null);
    for (const column of [
      'method',
      'distance',
      'clinometerPercent',
      'terrainSlopePercent',
      'observerHeight',
      'horizontalDistance',
      'clinometerAngle',
      'terrainAngle',
      'elevationDifference',
      'speciesIfnCode',
      'recordId',
      'trunkIds',
    ]) {
      assert.equal(manualRow.querySelector(`[data-column="${column}"]`), null);
    }
    assert.equal(tableCell(manualRow, 'estimatedHeight'), '12,50 m');
    assert.equal(tableCell(manualRow, 'phytosanitaryStatus'), 'Sin evaluar');
    assert.equal(tableCell(manualRow, 'treeType'), 'Palmera');
    assert.equal(tableCell(manualRow, 'ontogeneticAge'), 'Maduro');

    document.querySelector(`[data-action="edit"][data-id="${manual.id}"]`).click();
    assert.equal(document.querySelector('input[name="measurementType"][value="manual"]').checked, true);
    assert.equal(document.getElementById('manualHeight').value, '12.5');
    phytosanitaryStatusSelect.value = '';
    document.getElementById('manualHeight').value = '-1';
    saveButton.click();
    assert.equal(getSavedMeasurements().find((entry) => entry.id === manual.id).estimatedHeight, 12.5);
    assert.match(document.getElementById('formError').textContent, /mayor que 0/);

    document.getElementById('manualHeight').value = '';
    saveButton.click();
    assert.equal(getSavedMeasurements().find((entry) => entry.id === manual.id).estimatedHeight, 12.5);
    assert.match(document.getElementById('formError').textContent, /altura válida/);

    document.getElementById('manualHeight').value = '13';
    saveButton.click();
    assert.equal(getSavedMeasurements().find((entry) => entry.id === manual.id).estimatedHeight, 13);

    const restoredRows = JSON.parse(localStorage.getItem('treeMeasurements'));
    assert.equal(restoredRows.find((entry) => entry.id === manual.id).measurementType, 'manual');
    assert.equal(restoredRows.find((entry) => entry.id === manual.id).phytosanitaryStatus, null);
    assert.equal(restoredRows.find((entry) => entry.id === manual.id).treeType, 'palm');
    assert.equal(restoredRows.find((entry) => entry.id === manual.id).ontogeneticAge, 'mature');

    document.querySelector(`[data-action="edit"][data-id="${customSpeciesTree.id}"]`).click();
    ontogeneticAgeSelect.value = 'senescent';
    saveButton.click();
    assert.equal(
      getSavedMeasurements().find((entry) => entry.id === customSpeciesTree.id).ontogeneticAge,
      'senescent',
    );
    assert.equal(
      tableCell(tableRowForTree('Árbol personalizado'), 'ontogeneticAge'),
      'Senescente',
    );
  } finally {
    dom.window.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.localStorage;
    if (previousNavigator) {
      Object.defineProperty(globalThis, 'navigator', previousNavigator);
    } else {
      delete globalThis.navigator;
    }
  }
});
