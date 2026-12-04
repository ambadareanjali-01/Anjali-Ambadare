import { Loader2, Send, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { AudienceRole, ChatMessage } from '../shared/types';

interface ClimateAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  audienceRole: AudienceRole;
  contextSummary: string;
  queuedPrompt: string | null;
  onClearQueuedPrompt: () => void;
}

const STARTER_PROMPTS: Record<AudienceRole, string[]> = {
  farmer: [
    'Should I delay sowing or irrigate today based on current soil moisture?',
    'Which drought-tolerant Kharif varieties perform best during El Niño?',
    'How can I cut field evaporation during a 40°C dry spell?',
  ],
  student: [
    'How does a +0.85°C Pacific ONI alter the Walker Circulation over India?',
    'Why did 1997 and 2023 see different Indian monsoon impacts despite strong El Niño?',
    'Explain how the Indian Ocean Dipole (IOD) interacts with El Niño.',
  ],
  community: [
    'Draft a 3-point local gram panchayat heatwave and water conservation advisory.',
    'What early warning thresholds trigger drought distress in rainfed districts?',
    'How can village water bodies prepare ahead of an El Niño dry spell?',
  ],
};

export function ClimateAssistantDrawer({
  isOpen,
  onClose,
  audienceRole,
  contextSummary,
  queuedPrompt,
  onClearQueuedPrompt,
}: ClimateAssistantDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Ask me about India monsoon forecasts, El Niño teleconnections, IoT soil moisture thresholds, or crop-specific drought adaptation. My responses are grounded in your currently selected region and live telemetry.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  async function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          audienceRole,
          contextSummary,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Gemini AI request failed');
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: json.reply,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Gemini AI assistant');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (isOpen && queuedPrompt) {
      const promptToSend = queuedPrompt;
      onClearQueuedPrompt();
      void sendPrompt(promptToSend);
    }
  }, [isOpen, queuedPrompt]);

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendPrompt(input);
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-[1px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            aria-label="EL NIÑO AI Climate Assistant"
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-lg bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Climate Intelligence Assistant
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                  Active Mode: {audienceRole} · Grounded in live Open-Meteo &amp; IoT context
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Climate Assistant"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" aria-hidden="true" />
                  <span>Analyzing climate telemetry...</span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <div ref={endRef} />
            </div>

            {/* Starter Prompts */}
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-2">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Suggested Questions ({audienceRole})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_PROMPTS[audienceRole].map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendPrompt(q)}
                    className="text-left text-xs px-2.5 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-500 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Input */}
            <form
              onSubmit={handleFormSubmit}
              className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about monsoon timing, crop stress, or ENSO..."
                className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50 shrink-0"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
