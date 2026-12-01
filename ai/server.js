const http = require('node:http');
const { answerQuestion } = require('./services/hrAssistant');

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') return json(res, 200, { status: 'ok' });
  if (req.method !== 'POST' || req.url !== '/ask') return json(res, 404, { message: 'Not found' });
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > 8192) return json(res, 413, { message: 'Requête trop volumineuse.' });
  }
  let question;
  try {
    question = JSON.parse(body).question;
  } catch {
    return json(res, 400, { message: 'Requête invalide.' });
  }
  if (typeof question !== 'string' || !question.trim() || question.trim().length > 1000) {
    return json(res, 400, { message: 'La question doit contenir entre 1 et 1000 caractères.' });
  }
  try {
    return json(res, 200, await answerQuestion(question.trim()));
  } catch (error) {
    return json(res, error.status || 502, {
      message: error.status ? error.message : 'Le service IA est momentanément indisponible. Réessayez plus tard.',
    });
  }
});

if (require.main === module) server.listen(process.env.PORT || 5001, '0.0.0.0', () => console.log('AI service ready'));
module.exports = server;
