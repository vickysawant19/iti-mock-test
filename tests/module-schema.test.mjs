import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildModuleQuestionFilterQuery,
  buildModulesQuestionFilterQuery,
  filterActiveModules,
  getModuleMetaTags,
  parseBatchGameModuleConfig,
  replaceModuleIdInGameConfig,
  sortModulesBySyllabusOrder,
} from '../src/utils/moduleHelpers.js';

const MockQuery = {
  equal: (field, values) => ({ op: 'equal', field, values }),
  or: (queries) => ({ op: 'or', queries }),
};

test('filterActiveModules excludes isActive === false while keeping legacy rows safe', () => {
  const input = [
    { $id: '1', moduleId: 'M1', isActive: true },
    { $id: '2', moduleId: 'm30', isActive: false },
    { $id: '3', moduleId: 'M2' }, // un-backfilled legacy module
    { $id: '4', moduleId: 'P252', isActive: false },
  ];

  const active = filterActiveModules(input);
  assert.deepEqual(
    active.map((m) => m.moduleId),
    ['M1', 'M2']
  );
});

test('sortModulesBySyllabusOrder sorts by sortOrder first and falls back to moduleId naturally', () => {
  const input = [
    { $id: 'a', moduleId: 'M10', sortOrder: 2 },
    { $id: 'b', moduleId: 'M2', sortOrder: null },
    { $id: 'c', moduleId: 'M11', sortOrder: 1 },
    { $id: 'd', moduleId: 'M3' },
  ];

  const sorted = sortModulesBySyllabusOrder(input);
  assert.deepEqual(
    sorted.map((m) => m.moduleId),
    ['M11', 'M10', 'M2', 'M3']
  );
});

test('buildModuleQuestionFilterQuery and buildModulesQuestionFilterQuery query both moduleDocId and moduleId', () => {
  const single = buildModuleQuestionFilterQuery(
    { $id: 'doc_mod_1', moduleId: 'M1' },
    MockQuery
  );
  assert.deepEqual(single, {
    op: 'or',
    queries: [
      { op: 'equal', field: 'moduleDocId', values: 'doc_mod_1' },
      { op: 'equal', field: 'moduleId', values: 'M1' },
    ],
  });

  const multi = buildModulesQuestionFilterQuery(
    [
      { $id: 'doc_1', moduleId: 'M1' },
      { $id: 'doc_2', moduleId: 'M2' },
    ],
    MockQuery
  );
  assert.deepEqual(multi, {
    op: 'or',
    queries: [
      { op: 'equal', field: 'moduleDocId', values: ['doc_1', 'doc_2'] },
      { op: 'equal', field: 'moduleId', values: ['M1', 'M2'] },
    ],
  });
});

test('replaceModuleIdInGameConfig updates renamed moduleId while preserving tags and sibling modules', () => {
  const parsed = parseBatchGameModuleConfig('M1,m30|nimi,safety');
  assert.deepEqual(parsed.moduleIds, ['M1', 'm30']);
  assert.deepEqual(parsed.tags, ['nimi', 'safety']);

  const updated = replaceModuleIdInGameConfig(
    'M1,m30|nimi,safety',
    'M1 — Soldering | m30 — LED Lights',
    'm30',
    'M30_NEW',
    'LED Lights'
  );
  assert.equal(updated.changed, true);
  assert.equal(updated.selectedModuleId, 'M1,M30_NEW|nimi,safety');
  assert.equal(updated.selectedModuleName, 'M1 — Soldering | M30_NEW — LED Lights');

  const unchanged = replaceModuleIdInGameConfig('M1|nimi', 'M1 — Soldering', 'M9', 'M10');
  assert.equal(unchanged.changed, false);
});

test('getModuleMetaTags extracts optional loNumber, nosCode, syllabusVersion', () => {
  assert.deepEqual(
    getModuleMetaTags({ loNumber: 'LO 3', nosCode: 'ELE/N9470', syllabusVersion: 'CTS 3.0' }),
    ['LO 3', 'ELE/N9470', 'CTS 3.0']
  );
});
