const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { retrieve, answerQuestion } = require('../services/hrAssistant');

const originalKey = process.env.GROQ_API_KEY;
afterEach(() => {
  if (originalKey === undefined) delete process.env.GROQ_API_KEY;
  else process.env.GROQ_API_KEY = originalKey;
});

test('retrieves guide sections for French and English questions', () => {
  assert.ok(retrieve('Comment demander un congé ?').some(s => s.id === 'leave-request'));
  assert.ok(retrieve('How do I request leave?').some(s => s.id === 'leave-request'));
});

test('returns fallback without calling Groq for unrelated questions', async t => {
  const spy = t.mock.method(global, 'fetch');
  const result = await answerQuestion('quantum astrophysics');
  assert.deepEqual(result.sources, []);
  assert.equal(spy.mock.callCount(), 0);
});

test('sends retrieved context to Groq and returns source titles', async t => {
  process.env.GROQ_API_KEY = 'test-key';
  const spy = t.mock.method(global, 'fetch', async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'Ouvrez Congés.' } }] }) }));
  const result = await answerQuestion('Comment demander un congé ?');
  assert.equal(result.answer, 'Ouvrez Congés.');
  assert.ok(result.sources.some(s => s.id === 'leave-request'));
  assert.match(JSON.parse(spy.mock.calls[0].arguments[1].body).messages[1].content, /Demander un congé/);
});

test('reports missing credentials and provider errors', async t => {
  delete process.env.GROQ_API_KEY;
  await assert.rejects(answerQuestion('Comment demander un congé ?'), { status: 503 });
  process.env.GROQ_API_KEY = 'test-key';
  t.mock.method(global, 'fetch', async () => ({ ok: false, status: 401 }));
  await assert.rejects(answerQuestion('Comment demander un congé ?'), { status: 502 });
});

test('retrieves relevant sections for French variants and English account questions', () => {
  for (const [question, id] of [
    ['Je veux demander des vacances', 'leave-request'],
    ['How do I reset my password?', 'account'],
    ['Où voir mes présences et retards ?', 'attendance'],
    ['Où trouver le tableau de bord ?', 'dashboard'],
  ]) {
    assert.ok(retrieve(question).some(source => source.id === id), `${question} should find ${id}`);
  }
});

test('handles rate limits and empty model responses', async t => {
  process.env.GROQ_API_KEY = 'test-key';
  const spy = t.mock.method(global, 'fetch', async () => ({ ok: false, status: 429 }));
  await assert.rejects(answerQuestion('Comment demander un congé ?'), { status: 429 });
  spy.mock.mockImplementation(async () => ({ ok: true, json: async () => ({ choices: [] }) }));
  await assert.rejects(answerQuestion('Comment demander un congé ?'), { status: 502 });
});
