import { useState } from 'react';
import { Bot, Send } from 'lucide-react';
import api from '../api/axios';

export default function Assistant() {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!question.trim() || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const response = await api.post('/assistant/ask', { question: question.trim() });
      setResult(response.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de contacter l’assistant. Réessayez.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 rounded-xl bg-blue-100 text-blue-700"><Bot size={24} /></div>
        <div><h1 className="text-2xl font-bold text-gray-900">Assistant RH</h1>
          <p className="text-sm text-gray-500">Posez une question sur l’utilisation de l’application.</p></div>
      </div>
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <p className="text-sm text-gray-600 mb-4">Les réponses utilisent le guide de l’application. Ne saisissez pas de données personnelles ou confidentielles : votre question est envoyée à Groq.</p>
        <form onSubmit={submit}>
          <label htmlFor="assistant-question" className="block text-sm font-semibold text-gray-700 mb-2">Votre question</label>
          <textarea id="assistant-question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={1000} rows={4} placeholder="Comment demander un congé ?" className="w-full rounded-xl border border-gray-300 p-3 focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <button type="submit" disabled={loading || !question.trim()} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
            <Send size={16} /> {loading ? 'Recherche…' : 'Envoyer'}
          </button>
        </form>
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {result && <div className="mt-6 border-t border-gray-100 pt-5" aria-live="polite">
          <h2 className="font-semibold text-gray-900 mb-2">Réponse</h2>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{result.answer}</p>
          {result.sources?.length > 0 && <div className="mt-4 text-xs text-gray-500">Sources : {result.sources.map(source => source.title).join(' · ')}</div>}
        </div>}
      </div>
    </div>
  );
}
