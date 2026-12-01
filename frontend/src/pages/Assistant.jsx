import { useState } from 'react';
import { ArrowUp, BookOpen, Bot, RotateCcw, Sparkles, UserRound } from 'lucide-react';
import api from '../api/axios';

const examples = [
  'Comment demander un congé ?',
  'Comment fonctionne le pointage ?',
  'Comment réinitialiser mon mot de passe ?',
  'Comment consulter mes demandes de congé ?',
];

function AnswerText({ text }) {
  return <p className="whitespace-pre-wrap">{text.split(/(\*\*[^*\n]+\*\*)/g).map((part, index) => part.startsWith('**') && part.endsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part)}</p>;
}

export default function Assistant() {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function ask(value) {
    const text = value.trim();
    if (!text || loading) return;
    setQuestion('');
    setError('');
    setMessages(previous => [...previous, { role: 'user', text }]);
    setLoading(true);
    try {
      const response = await api.post('/assistant/ask', { question: text });
      setMessages(previous => [...previous, { role: 'assistant', text: response.data.answer, sources: response.data.sources || [] }]);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de contacter l’assistant. Réessayez.');
    } finally {
      setLoading(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    ask(question);
  }

  return (
    <div className="mx-auto max-w-5xl pb-6">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm"><Sparkles size={22} /></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Votre guide RH</p>
            <h1 className="text-2xl font-bold text-slate-900">Assistant RH</h1>
            <p className="text-sm text-slate-500">Les bonnes réponses pour mieux utiliser votre espace.</p></div>
        </div>
        <button type="button" disabled={loading || !messages.length} onClick={() => { setMessages([]); setError(''); setQuestion(''); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"><RotateCcw size={15} /> Nouvelle conversation</button>
      </header>

      <section aria-label="Conversation avec l’assistant" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Bot size={21} /></span>
          <div><h2 className="font-semibold text-slate-900">Guide de l’application</h2><p className="text-xs text-slate-500">Chaque question est traitée indépendamment.</p></div>
        </div>
        <div className="min-h-80 space-y-5 bg-slate-50/60 px-5 py-6 sm:px-7" aria-live="polite" aria-busy={loading}>
          {messages.length === 0 && <div className="mx-auto max-w-2xl py-3">
            <div className="mb-5 inline-flex rounded-2xl bg-indigo-100 p-3 text-indigo-700"><BookOpen size={24} /></div>
            <h3 className="text-xl font-bold text-slate-900">Comment puis-je vous aider ?</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Posez une question sur les congés, le pointage ou votre compte. L’assistant s’appuie sur le guide de l’application.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">{examples.map(example => <button type="button" key={example} disabled={loading} onClick={() => ask(example)} className="rounded-xl border border-slate-200 bg-white p-3 text-left text-sm text-slate-700 hover:border-indigo-300 hover:text-indigo-700">{example}</button>)}</div>
          </div>}
          {messages.map((message, index) => <div key={index} className={`flex items-start gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${message.role === 'user' ? 'bg-slate-200 text-slate-600' : 'bg-indigo-100 text-indigo-700'}`}>{message.role === 'user' ? <UserRound size={18} /> : <Bot size={18} />}</span>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}>
              <AnswerText text={message.text} />
              {message.sources?.length > 0 && <p className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-500">Sources : {message.sources.map(source => source.title).join(' · ')}</p>}
            </div>
          </div>)}
          {loading && <p role="status" className="ml-12 text-sm text-slate-500">Recherche dans le guide…</p>}
          {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </div>
        <form onSubmit={submit} className="border-t border-slate-100 p-4 sm:p-6">
          <label htmlFor="assistant-question" className="sr-only">Votre question</label>
          <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-white p-2 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100">
            <textarea id="assistant-question" value={question} onChange={event => setQuestion(event.target.value)} maxLength={1000} rows={2} placeholder="Écrivez votre question…" className="min-w-0 flex-1 resize-y border-0 p-2 text-sm text-slate-800 outline-none" />
            <button type="submit" aria-label="Envoyer la question" disabled={loading || !question.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40"><ArrowUp size={19} /></button>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">Ne saisissez pas de données personnelles ou confidentielles : votre question est envoyée à Groq. L’assistant ne consulte pas les dossiers RH.</p>
        </form>
      </section>
    </div>
  );
}
