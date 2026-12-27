import { i18n } from './i18n.js';

function translatedElement(documentObject, tagName, key, className = '') {
  const element = documentObject.createElement(tagName);
  if (className) element.className = className;
  element.dataset.i18n = key;
  element.textContent = i18n.t(key);
  return element;
}

export function createOperationField(documentObject, {
  name,
  labelKey,
  type = 'text',
  placeholderKey,
  required = false,
  rows = 3,
}) {
  const label = documentObject.createElement('label');
  label.className = 'field';
  const caption = documentObject.createElement('span');
  caption.className = 'field-caption';
  caption.append(translatedElement(documentObject, 'span', labelKey));
  if (required) {
    const marker = documentObject.createElement('span');
    marker.className = 'required-marker';
    marker.setAttribute('aria-hidden', 'true');
    marker.textContent = '*';
    caption.append(' ', marker);
    caption.append(marker);
  }

  const input = type === 'textarea'
    ? documentObject.createElement('textarea')
    : documentObject.createElement('input');
  input.name = name;
  if (type === 'textarea') {
    input.rows = rows;
  } else {
    input.type = type;
  }
  if (placeholderKey) {
    input.dataset.i18nPlaceholder = placeholderKey;
    input.placeholder = i18n.t(placeholderKey);
  }
  if (required) input.required = true;
  label.append(caption, input);
  return { label, input };
}

export function createFieldset(documentObject, titleKey, className = '') {
  const fieldset = documentObject.createElement('fieldset');
  if (className) fieldset.className = className;
  fieldset.append(translatedElement(documentObject, 'legend', titleKey));
  return fieldset;
}

export function createChoiceGroup(documentObject, {
  titleKey,
  name,
  choices,
  type = 'checkbox',
  required = false,
  className = '',
}) {
  const fieldset = createFieldset(documentObject, titleKey);
  const group = documentObject.createElement('div');
  group.className = className || (type === 'radio' ? 'radio-group' : 'choice-grid');
  if (type === 'radio') group.setAttribute('role', 'radiogroup');
  for (const choice of choices) {
    const label = documentObject.createElement('label');
    label.className = 'choice';
    const input = documentObject.createElement('input');
    input.type = type;
    input.name = name;
    input.value = choice.value;
    if (required) input.required = true;
    const caption = translatedElement(documentObject, 'span', choice.labelKey);
    label.append(input, caption);
    group.append(label);
  }
  fieldset.append(group);
  return { fieldset, group };
}

export function createReport(documentObject, titleKey, className = 'report-document') {
  const article = documentObject.createElement('article');
  article.className = className;
  const header = documentObject.createElement('header');
  header.className = 'report-header';
  header.append(translatedElement(documentObject, 'h2', titleKey));
  const generated = documentObject.createElement('p');
  generated.className = 'report-generated';
  generated.dataset.reportGenerated = 'true';
  header.append(generated);
  article.append(header);
  return article;
}

export function createReportSection(documentObject, parent, titleKey) {
  const section = documentObject.createElement('section');
  section.className = 'report-section';
  section.append(translatedElement(documentObject, 'h3', titleKey));
  parent.append(section);
  return section;
}

export function appendReportField(documentObject, parent, labelKey, value) {
  const field = documentObject.createElement('div');
  field.className = 'report-field';
  field.append(translatedElement(documentObject, 'dt', labelKey));
  const content = documentObject.createElement('dd');
  content.textContent = value === null || value === undefined || value === ''
    ? i18n.t('common.notAvailable')
    : String(value);
  field.append(content);
  parent.append(field);
  return content;
}

export function appendReportFields(documentObject, parent, fields) {
  const list = documentObject.createElement('dl');
  list.className = 'report-fields';
  for (const [labelKey, value] of fields) {
    appendReportField(documentObject, list, labelKey, value);
  }
  parent.append(list);
  return list;
}

export function appendReportList(documentObject, parent, items, labelForValue) {
  const list = documentObject.createElement('ul');
  list.className = 'report-list';
  if (!items.length) {
    const item = documentObject.createElement('li');
    item.textContent = i18n.t('common.notAvailable');
    list.append(item);
  } else {
    for (const value of items) {
      const item = documentObject.createElement('li');
      item.textContent = labelForValue(value);
      list.append(item);
    }
  }
  parent.append(list);
  return list;
}

export function appendReportChecklist(documentObject, parent, choices, selectedValues, labelForValue) {
  const selected = new Set(selectedValues);
  const list = documentObject.createElement('ul');
  list.className = 'report-list report-checklist';
  for (const choice of choices) {
    const item = documentObject.createElement('li');
    const checked = selected.has(choice.value);
    item.textContent = `${checked ? '[X]' : '[ ]'} ${labelForValue(choice.value)}`;
    list.append(item);
  }
  parent.append(list);
  return list;
}

export function createActionButton(documentObject, key, action, className = 'secondary-button') {
  const button = documentObject.createElement('button');
  button.type = 'button';
  button.className = className;
  button.dataset.action = action;
  button.dataset.i18n = key;
  button.textContent = i18n.t(key);
  return button;
}

export function selectedCheckboxValues(form, name) {
  return [...form.querySelectorAll(`input[type="checkbox"][name="${name}"]:checked`)]
    .map((input) => input.value);
}

export function checkedValue(form, name) {
  return form.querySelector(`input[type="radio"][name="${name}"]:checked`)?.value ?? '';
}

export function setCheckboxValues(form, name, values = []) {
  const selected = new Set(values);
  for (const input of form.querySelectorAll(`input[type="checkbox"][name="${name}"]`)) {
    input.checked = selected.has(input.value);
  }
}

export function setRadioValue(form, name, value) {
  for (const input of form.querySelectorAll(`input[type="radio"][name="${name}"]`)) {
    input.checked = input.value === value;
  }
}
