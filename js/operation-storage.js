import { validateCoordinates } from './coordinates.js';

export const WORK_PLAN_STORAGE_KEY = 'treeWorkPlans';
export const WORK_PLAN_DRAFT_KEY = 'treeWorkPlanDraft';
export const EMERGENCY_INFO_STORAGE_KEY = 'treeEmergencySheets';
export const EMERGENCY_INFO_DRAFT_KEY = 'treeEmergencySheetDraft';

function readCollection(key, storage) {
  try {
    const rawValue = storage.getItem(key);
    if (!rawValue) return [];
    const parsed = JSON.parse(rawValue);
    if (Array.isArray(parsed)) return parsed;
    console.warn(`Los datos guardados en "${key}" no tienen el formato esperado.`);
  } catch (error) {
    console.warn(`No se pudieron recuperar los datos de "${key}":`, error);
  }
  return [];
}

function writeCollection(key, records, storage) {
  storage.setItem(key, JSON.stringify(records));
}

export function loadWorkPlans(storage = globalThis.localStorage) {
  return readCollection(WORK_PLAN_STORAGE_KEY, storage);
}

export function loadWorkPlansForExport(storage = globalThis.localStorage) {
  const plans = loadWorkPlans(storage);
  const draft = loadDraft(WORK_PLAN_DRAFT_KEY, storage);
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return plans;

  const savedIndex = draft.id
    ? plans.findIndex((plan) => plan.id === draft.id)
    : -1;
  if (savedIndex >= 0) plans[savedIndex] = draft;
  else plans.unshift(draft);
  return plans;
}

export function loadEmergencySheets(storage = globalThis.localStorage) {
  return readCollection(EMERGENCY_INFO_STORAGE_KEY, storage);
}

export function saveDraft(key, draft, storage = globalThis.localStorage) {
  storage.setItem(key, JSON.stringify(draft));
}

export function loadDraft(key, storage = globalThis.localStorage) {
  try {
    const rawValue = storage.getItem(key);
    return rawValue ? JSON.parse(rawValue) : null;
  } catch (error) {
    console.warn(`No se pudo recuperar el borrador "${key}":`, error);
    return null;
  }
}

export function clearDraft(key, storage = globalThis.localStorage) {
  storage.removeItem(key);
}

function createId(prefix) {
  const randomId = globalThis.crypto?.randomUUID?.()
    ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${randomId}`;
}

function saveRecord(key, prefix, record, storage) {
  const records = readCollection(key, storage);
  const timestamp = new Date().toISOString();
  const savedRecord = {
    ...record,
    id: record.id || createId(prefix),
    createdAt: record.createdAt || timestamp,
    updatedAt: timestamp,
  };
  const index = records.findIndex((entry) => entry.id === savedRecord.id);
  if (index >= 0) records[index] = savedRecord;
  else records.unshift(savedRecord);
  writeCollection(key, records, storage);
  return savedRecord;
}

export function saveWorkPlan(plan, storage = globalThis.localStorage) {
  return saveRecord(WORK_PLAN_STORAGE_KEY, 'plan', plan, storage);
}

export function saveEmergencySheet(sheet, storage = globalThis.localStorage) {
  return saveRecord(EMERGENCY_INFO_STORAGE_KEY, 'emergency', sheet, storage);
}

function deleteRecord(key, id, storage) {
  const records = readCollection(key, storage);
  writeCollection(key, records.filter((entry) => entry.id !== id), storage);
}

export function deleteWorkPlan(id, storage = globalThis.localStorage) {
  deleteRecord(WORK_PLAN_STORAGE_KEY, id, storage);
}

export function deleteEmergencySheet(id, storage = globalThis.localStorage) {
  deleteRecord(EMERGENCY_INFO_STORAGE_KEY, id, storage);
}

export function validateWorkPlan(plan) {
  const errors = {};
  const workers = Array.isArray(plan.workers) ? plan.workers : [];
  const namedWorkers = workers.filter((worker) => worker?.name?.trim());

  if (!plan.date) errors.date = 'operations.required';
  if (!plan.manager?.name?.trim()) errors.managerName = 'operations.required';
  if (!namedWorkers.length) errors.workers = 'operations.workerRequired';
  if (workers.length > 5) errors.workers = 'operations.maxWorkers';
  if (!plan.finalSafe) errors.finalSafe = 'operations.required';
  if (!plan.completionDate) errors.completionDate = 'operations.required';

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateEmergencySheet(sheet) {
  const errors = {};
  if (!sheet.callerName?.trim()) errors.callerName = 'operations.required';
  if (!sheet.situation?.trim()) errors.situation = 'operations.required';
  if (!sheet.province?.trim()) errors.province = 'operations.required';
  if (!sheet.locality?.trim()) errors.locality = 'operations.required';

  try {
    validateCoordinates({ latitude: sheet.latitude, longitude: sheet.longitude });
  } catch (error) {
    errors.coordinates = error.translationKey ?? 'message.genericError';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
