/**
 * The project form's submit handler must refuse a finish date earlier than the
 * start date. A tiny fake DOM is enough: the handler only reads form fields,
 * calls toast.error, and calls storage.saveProject.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

const elements = new Map();
function field(id) {
  if (!elements.has(id)) {
    elements.set(id, {
      value: '',
      textContent: '',
      classList: { add() {}, remove() {}, contains: () => false },
      addEventListener() {}
    });
  }
  return elements.get(id);
}
const formListeners = {};

// closeModal() returns early when the modal is not 'active', so the fake never opens one.
globalThis.document = {
  body: { style: {} },
  getElementById(id) {
    const el = field(id);
    if (id === 'project-modal-form') el.addEventListener = (t, fn) => (formListeners[t] = fn);
    return el;
  },
  querySelectorAll: () => [],
  addEventListener() {}
};

const { initProjects } = await import('../assets/js/projects.js');
const { storage } = await import('../assets/js/storage.js');
const { toast } = await import('../assets/js/components.js');

function submitWith({ start, finish }) {
  const values = {
    'project-form-id': '',
    'project-form-name': 'Demo',
    'project-form-status': 'In Progress',
    'project-form-progress': '40',
    'project-form-github': '',
    'project-form-demo': '',
    'project-form-start-date': start,
    'project-form-target-date': finish,
    'project-form-description': ''
  };
  for (const [id, v] of Object.entries(values)) field(id).value = v;

  const saved = [];
  const errors = [];
  const realSave = storage.saveProject;
  const realError = toast.error;
  const realSuccess = toast.success;
  storage.saveProject = p => saved.push(p);
  toast.error = (title, message) => errors.push({ title, message });
  toast.success = () => {};
  try {
    formListeners.submit({ preventDefault() {} });
  } finally {
    storage.saveProject = realSave;
    toast.error = realError;
    toast.success = realSuccess;
  }
  return { saved, errors };
}

initProjects();

describe('project form dates', () => {
  test('a finish date before the start date is refused and not saved', () => {
    const { saved, errors } = submitWith({ start: '2026-11-20', finish: '2026-11-10' });
    assert.equal(saved.length, 0, 'must not save a finish date before the start date');
    assert.equal(errors.length, 1);
    assert.equal(errors[0].title, 'Check the dates');
  });

  test('a finish date on or after the start date is saved', () => {
    const same = submitWith({ start: '2026-11-10', finish: '2026-11-10' });
    assert.equal(same.saved.length, 1);
    assert.equal(same.errors.length, 0);

    const later = submitWith({ start: '2026-11-10', finish: '2026-11-20' });
    assert.equal(later.saved.length, 1);
  });

  test('an empty date does not block the save', () => {
    const { saved } = submitWith({ start: '', finish: '2026-11-10' });
    assert.equal(saved.length, 1);
  });
});
