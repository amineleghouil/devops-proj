const express = require('express');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.post('/ask', protect, async (req, res) => {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question || question.length > 1000) {
    return res.status(400).json({ message: 'La question doit contenir entre 1 et 1000 caractères.' });
  }
  try {
    if (process.env.AI_EMBEDDED === 'true') {
      const { answerQuestion } = require('../../ai/services/hrAssistant');
      return res.json(await answerQuestion(question));
    }
    const response = await fetch(`${(process.env.AI_SERVICE_URL || 'http://localhost:5001').replace(/\/$/, '')}/ask`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question }),
      signal: AbortSignal.timeout(25000),
    });
    const body = await response.json();
    if (!response.ok) {
      const status = [400, 429, 503].includes(response.status) ? response.status : 502;
      return res.status(status).json({ message: typeof body.message === 'string' ? body.message : 'Le service IA est momentanément indisponible.' });
    }
    return res.json(body);
  } catch (error) {
    const status = [429, 503].includes(error.status) ? error.status : 502;
    return res.status(status).json({ message: status === 503 ? 'Assistant non configuré.' : 'Le service IA est momentanément indisponible. Réessayez plus tard.' });
  }
});
module.exports = router;
