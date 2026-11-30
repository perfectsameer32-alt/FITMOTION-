import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Bot, 
  Send, 
  Sparkles, 
  User, 
  CheckCircle2, 
  Info,
  CornerDownLeft,
  ArrowRight
} from 'lucide-react';
import { ChatMessage } from '../types';

export const AIAssistantPreview: React.FC = () => {
  const initialMessages: ChatMessage[] = [
    {
      id: '1',
      sender: 'user',
      text: 'How can I improve my squat form?',
      timestamp: '10:42 AM',
    },
    {
      id: '2',
      sender: 'ai',
      text: 'Keep your chest lifted, brace your core and track your knees in line with your toes. Try controlling your descent with a 3-second eccentric tempo before driving out of the hole.',
      timestamp: '10:42 AM',
      badge: 'BIOMECHANICS CUE',
      metrics: [
        { label: 'Knee Tracking', value: 'Over 2nd toe' },
        { label: 'Torso Angle', value: '45°–50° upright' },
        { label: 'Descent Pace', value: '3.0s eccentric' },
      ],
    },
  ];

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const presetQuestions = [
    'How can I improve my squat form?',
    'How do I prevent lower back pain during push-ups?',
    'What is the optimal rest interval between heavy sets?',
    'Should my knees pass my toes on lunges?',
  ];

  const handleSelectPreset = (question: string) => {
    if (isTyping) return;

    // Add user message
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: question,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);

    setTimeout(() => {
      let aiResponseText = '';
      let badge = 'COACH INSIGHT';
      let metrics: { label: string; value: string }[] = [];

      if (question.includes('squat')) {
        aiResponseText =
          'Keep your chest lifted, brace your core and track your knees in line with your toes. Try controlling your descent with a 3-second eccentric tempo before driving out of the hole.';
        badge = 'SQUAT MECHANICS';
        metrics = [
          { label: 'Knee Tracking', value: 'Over 2nd toe' },
          { label: 'Torso Angle', value: '45°–50° upright' },
        ];
      } else if (question.includes('push-ups') || question.includes('back pain')) {
        aiResponseText =
          'Prevent anterior pelvic tilt by squeezing your glutes and drawing your belly button toward your spine. Maintain a hollow-body plank and keep elbows angled at 45 degrees rather than flared.';
        badge = 'POSTURE CORRECTION';
        metrics = [
          { label: 'Pelvic Tilt', value: 'Posterior Neutral' },
          { label: 'Elbow Flare', value: '45° safe arc' },
        ];
      } else if (question.includes('rest interval')) {
        aiResponseText =
          'For maximum mechanical tension and central nervous system recovery during compound lifts (squats/deadlifts), 2 to 3.5 minutes is optimal. For hypertrophy isolation exercises, 60 to 90 seconds maintains metabolic stress.';
        badge = 'HYPERTROPHY SCIENCE';
        metrics = [
          { label: 'Compound Rest', value: '2.5 – 3.5 min' },
          { label: 'Isolation Rest', value: '60 – 90 sec' },
        ];
      } else {
        aiResponseText =
          'Yes! Allowing knees to safely travel past toes is completely natural provided your heel stays planted and your ankle dorsiflexion accommodates the forward angle without inward collapse.';
        badge = 'MOBILITY AUDIT';
        metrics = [
          { label: 'Heel Contact', value: '100% Planted' },
          { label: 'Dorsiflexion', value: '35°–40° healthy' },
        ];
      }

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: aiResponseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        badge,
        metrics,
      };

      setMessages((prev) => [...prev, aiMsg]);
      setIsTyping(false);
    }, 900);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    handleSelectPreset(inputText);
    setInputText('');
  };

  return (
    <section id="ai-coach" className="relative py-24 sm:py-32 bg-[#080808] overflow-hidden">
      {/* Background soft glow */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-[#d4ff00]/[0.025] rounded-full blur-[150px]" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/10 mb-4"
          >
            <Bot className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span className="text-xs uppercase tracking-wider font-semibold text-zinc-300">
              AI Biomechanics Dialog
            </span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-display"
          >
            Your fitness questions. <br className="hidden sm:inline" />
            <span className="text-[#d4ff00]">Answered.</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="mt-4 text-base sm:text-lg text-zinc-400"
          >
            Interact with the visual chat simulator below. Real Gemini multimodal reasoning activates in Phase 2.
          </motion.p>
        </div>

        {/* Preset Question Chips */}
        <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
          {presetQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSelectPreset(q)}
              className="px-3.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-[#d4ff00]/40 text-xs text-zinc-300 hover:text-white transition-all text-left"
            >
              "{q}"
            </button>
          ))}
        </div>

        {/* Modern Chat Interface Box */}
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] shadow-[0_20px_80px_rgba(0,0,0,0.8)] overflow-hidden">
          
          {/* Chat Window Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#121216]/60 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-9 h-9 rounded-xl bg-[#d4ff00]/15 border border-[#d4ff00]/30 flex items-center justify-center text-[#d4ff00]">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#d4ff00] border-2 border-[#0e0e12]" />
              </div>
              <div>
                <div className="text-sm font-bold text-white font-display">FITMOTION Intelligence</div>
                <div className="text-[11px] text-zinc-400">Sports Scientist & Form Coach</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-mono px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-zinc-400">
                Visual Demo
              </span>
            </div>
          </div>

          {/* Chat Conversation Scroll Area */}
          <div className="p-6 space-y-5 min-h-[340px] max-h-[460px] overflow-y-auto bg-gradient-to-b from-[#0c0c10] to-[#08080a]">
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-sm leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-white/10 text-white rounded-br-xs border border-white/10'
                        : 'bg-[#15151c] text-zinc-200 rounded-bl-xs border border-white/5 shadow-lg'
                    }`}
                  >
                    {msg.badge && (
                      <div className="mb-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[10px] font-mono text-[#d4ff00]">
                        <Sparkles className="w-3 h-3" />
                        <span>{msg.badge}</span>
                      </div>
                    )}
                    <p>{msg.text}</p>

                    {/* Optional Biometric Metrics Pills in AI Response */}
                    {msg.metrics && msg.metrics.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-white/5 grid grid-cols-2 gap-2">
                        {msg.metrics.map((m, idx) => (
                          <div key={idx} className="p-2 rounded-lg bg-black/40 border border-white/5 text-[11px]">
                            <div className="text-zinc-500">{m.label}</div>
                            <div className="font-semibold text-[#d4ff00] font-mono mt-0.5">{m.value}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <span className="mt-1 text-[10px] text-zinc-500 font-mono px-1">
                    {msg.timestamp}
                  </span>
                </motion.div>
              ))}

              {isTyping && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-2 p-3 rounded-2xl bg-[#15151c] border border-white/5 text-zinc-400 text-xs w-28"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00] animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00] animate-bounce [animation-delay:0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00] animate-bounce [animation-delay:0.4s]" />
                  <span className="text-[11px] font-mono ml-1">Analyzing</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Chat Input Bar */}
          <form onSubmit={handleCustomSubmit} className="p-4 border-t border-white/[0.08] bg-[#121216]/60 flex items-center gap-3">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask anything about form, technique, or recovery..."
              className="flex-1 bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00] transition-colors"
            />
            <button
              type="submit"
              disabled={isTyping || !inputText.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#d4ff00] text-black font-semibold text-xs sm:text-sm flex items-center gap-1.5 hover:bg-[#bbf400] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>Send</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Footer note */}
          <div className="px-6 py-2.5 bg-black/40 border-t border-white/5 flex items-center justify-between text-[11px] text-zinc-500">
            <span className="flex items-center gap-1.5">
              <Info className="w-3 h-3 text-[#d4ff00]" />
              Visual design preview · Official Gemini multimodal inference arrives in Phase 2
            </span>
          </div>

        </div>

      </div>
    </section>
  );
};
