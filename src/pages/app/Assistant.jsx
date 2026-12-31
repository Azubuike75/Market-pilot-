import Upgrade from '../../components/app/Upgrade.jsx';
import { usePlan } from '../../hooks/usePlan.js';
import { planAtLeast } from '../../lib/billing.js';
import { useEffect, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { canListen, canSpeak, speak, stopSpeaking, useListen } from '../../hooks/useSpeech.js';
import { fetchInsights, askAi, isAiEnabled } from '../../services/intelligence.js';
import { useInsights } from '../../hooks/useInsights.js';
import { answerQuestion, SUGGESTED_QUESTIONS } from '../../lib/insights.js';

function AssistantPage() {
  const { data, error, loading } = useInsights();
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const [voiceOn, setVoiceOn] = useState(() => canSpeak && localStorage.getItem('mp.readAloud') === '1');

  const ask = async (question) => {
    const q = question.trim();
    if (!q || busy) return;
    setBusy(true);
    setInput('');
    let turn = null;
    let note = '';
    if (isAiEnabled) {
      const res = await askAi({ question: q });
      if (res.text) turn = { q, lines: res.text.split('\n').filter(Boolean), ai: true };
      else note = res.error;
    }
    if (!turn) {
      const fresh = await fetchInsights(); // answer from records as they are now
      turn = { q, lines: fresh.data ? answerQuestion(q, fresh.data) : [fresh.error.message], note };
    }
    setTurns((t) => [...t, turn]);
    setBusy(false);
    if (voiceOn) speak(turn.lines.join(' '));
  };

  const mic = useListen((text) => ask(text));
  useEffect(() => stopSpeaking, []);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    localStorage.setItem('mp.readAloud', next ? '1' : '0');
    if (!next) stopSpeaking();
  };

  return (
    <>
      <PageTitle title="Business Q&A" subtitle="Ask about your sales, profit, stock and who owes you." />
      <LoadState loading={loading} error={error}>
        {data && (
          <>
            <div className="chat" aria-live="polite">
              {turns.map((t, i) => (
                <article className="card panel" key={i}>
                  <p className="chat__q">{t.q}</p>
                  <div><Badge tone={t.ai ? 'purple' : 'neutral'}>{t.ai ? 'AI answer' : 'Built-in answer'}</Badge></div>
                  {t.note && <p className="stat__hint">{t.note}</p>}
                  {t.lines.map((line, n) => <p className="panel__text" key={n}>{line}</p>)}
                </article>
              ))}
              {busy && <div className="skeleton" style={{ height: 80 }} />}
            </div>
            <div className="suggest">
              {SUGGESTED_QUESTIONS.map((s) => (
                <button key={s} type="button" className="chip" onClick={() => ask(s)} disabled={busy}>{s}</button>
              ))}
            </div>
            <form className="ask" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
              <label className="sr-only" htmlFor="ask">Your question</label>
              <input id="ask" className="input" value={input} maxLength={500} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your business" autoComplete="off" />
              {canListen && (
                <button
                  type="button"
                  className={`micbtn ${mic.listening ? 'is-listening' : ''}`.trim()}
                  onClick={mic.listening ? mic.stop : mic.start}
                  disabled={busy}
                  aria-pressed={mic.listening}
                  aria-label={mic.listening ? 'Stop listening' : 'Speak your question'}
                >
                  <Icon name="mic" size={22} />
                </button>
              )}
              <Button type="submit" disabled={busy || !input.trim()}>Ask</Button>
            </form>
            {mic.listening && <p className="stat__hint" role="status">Listening… speak your question.</p>}
            {mic.error && <p className="field__error" role="alert">{mic.error}</p>}
            {(canListen || canSpeak) && (
              <div className="voicebar">
                {canSpeak && (
                  <button type="button" className={`chip ${voiceOn ? 'is-active' : ''}`.trim()} aria-pressed={voiceOn} onClick={toggleVoice}>
                    <Icon name="volume" size={16} /> Read answers aloud
                  </button>
                )}
                {canListen && <p className="stat__hint">Voice questions are turned into text by your browser’s speech service, which may send your voice to its provider (Google, in Chrome).</p>}
              </div>
            )}
            {isAiEnabled && <p className="stat__hint">Questions and business figures are sent to Anthropic’s AI service. Customer names are replaced with codes, and phone numbers are never sent.</p>}
          </>
        )}
      </LoadState>
    </>
  );
}

export default function Assistant() {
  const { plan, loading } = usePlan();
  if (loading) return <div className="skeleton" style={{ height: 160 }} />;
  if (!planAtLeast(plan, 'business')) return <Upgrade plan="business" what="Business Q&A" />;
  return <AssistantPage />;
}
