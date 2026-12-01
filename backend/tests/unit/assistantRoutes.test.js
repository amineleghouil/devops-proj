const express = require('express');
const request = require('supertest');

jest.mock('../../middleware/authMiddleware', () => ({
  protect: (req, res, next) => req.headers.authorization ? next() : res.status(401).json({ message: 'Unauthorized' }),
}));
const app = express();
app.use(express.json());
app.use('/assistant', require('../../routes/assistantRoutes'));
afterEach(() => jest.restoreAllMocks());

test('requires authentication and validates question length', async () => {
  expect((await request(app).post('/assistant/ask').send({ question: 'congé' })).status).toBe(401);
  expect((await request(app).post('/assistant/ask').set('Authorization', 'Bearer test').send({ question: ' ' })).status).toBe(400);
  expect((await request(app).post('/assistant/ask').set('Authorization', 'Bearer test').send({ question: 'a'.repeat(1001) })).status).toBe(400);
});

test('forwards authenticated questions to the AI service', async () => {
  const spy = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ answer: 'Réponse', sources: [] }) });
  const response = await request(app).post('/assistant/ask').set('Authorization', 'Bearer test').send({ question: 'congé' });
  expect(response.status).toBe(200);
  expect(response.body.answer).toBe('Réponse');
  expect(JSON.parse(spy.mock.calls[0][1].body)).toEqual({ question: 'congé' });
});

test('returns a safe error if the AI service is unavailable', async () => {
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('network details'));
  const response = await request(app).post('/assistant/ask').set('Authorization', 'Bearer test').send({ question: 'congé' });
  expect(response.status).toBe(502);
  expect(response.body.message).not.toContain('network details');
});

test('supports the embedded assistant without exposing a separate service', async () => {
  process.env.AI_EMBEDDED = 'true';
  const assistant = require('../../../ai/services/hrAssistant');
  const spy = jest.spyOn(assistant, 'answerQuestion').mockResolvedValue({ answer: 'Ouvrez Congés.', sources: [] });
  try {
    const response = await request(app).post('/assistant/ask').set('Authorization', 'Bearer test').send({ question: 'congé' });
    expect(response.status).toBe(200);
    expect(response.body.answer).toBe('Ouvrez Congés.');
    expect(spy).toHaveBeenCalledWith('congé');
  } finally {
    delete process.env.AI_EMBEDDED;
  }
});

test('does not expose internal embedded assistant errors', async () => {
  process.env.AI_EMBEDDED = 'true';
  const assistant = require('../../../ai/services/hrAssistant');
  jest.spyOn(assistant, 'answerQuestion').mockRejectedValue(new Error('internal details'));
  try {
    const response = await request(app).post('/assistant/ask').set('Authorization', 'Bearer test').send({ question: 'congé' });
    expect(response.status).toBe(502);
    expect(response.body.message).not.toContain('internal details');
  } finally {
    delete process.env.AI_EMBEDDED;
  }
});
