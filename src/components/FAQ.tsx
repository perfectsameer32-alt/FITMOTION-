import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, HelpCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { FAQItem } from '../types';

export const FAQ: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqItems: FAQItem[] = [
    {
      id: '1',
      question: 'How does FITMOTION track my form without physical wearables or sensors?',
      answer:
        'FITMOTION is designed around browser-based computer vision. In the planned architecture, camera video frames are processed locally to recognize anatomical landmarks and compute motion angles without transmitting video to external servers.',
    },
    {
      id: '2',
      question: 'Does FITMOTION record, stream, or store my camera footage?',
      answer:
        'No. Privacy is a foundational architectural principle. Camera frames are intended to be processed locally in the browser, subject to the final implementation. Raw video and camera frames are not intended to be recorded or uploaded to remote cloud servers.',
    },
    {
      id: '3',
      question: 'Can I use FITMOTION in a busy commercial gym?',
      answer:
        'Yes. FITMOTION includes athlete isolation algorithms that filter out background gym members, mirrors, and workout equipment. Simply position your phone against a water bottle or rack 4 to 8 feet away so your full body or relevant joint chain is visible in the frame.',
    },
    {
      id: '4',
      question: 'Which exercises are supported in the upcoming Phase 2 release?',
      answer:
        'Phase 2 launches with foundational strength and bodyweight movements: Barbell Back & Front Squats, Romanian & Conventional Deadlifts, Bench & Overhead Presses, Push-ups, Pull-ups, Lunges, and core Yoga balance poses. Additional exercises and custom sport routines will roll out weekly.',
    },
    {
      id: '5',
      question: 'What devices and platforms will be supported?',
      answer:
        'FITMOTION works smoothly on modern iOS devices (iPhone, iPad), Android phones and tablets, and any modern desktop browser (Chrome, Safari, Brave, Edge) with a standard webcam. No specialized hardware required.',
    },
    {
      id: '6',
      question: 'When will full account login and camera tracking launch?',
      answer:
        'Phase 1 is the official design showcase and public preview. Full user accounts, historical syncing, live audio coach cues, and the real-time pose tracking engine will become accessible in Phase 2. You can reserve your priority beta pass by clicking "Get started" above.',
    },
  ];

  const toggleAccordion = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section id="faq" className="relative py-24 sm:py-32 bg-[#080808] border-t border-white/[0.05] overflow-hidden">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/10 mb-4">
            <HelpCircle className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span className="text-xs uppercase tracking-wider font-semibold text-zinc-300">
              Frequently Asked Questions
            </span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-display">
            Clear answers. <span className="text-[#d4ff00]">Zero friction.</span>
          </h2>

          <p className="mt-4 text-base text-zinc-400">
            Everything you need to know about privacy, accuracy, and device requirements.
          </p>
        </div>

        {/* Accordion Container */}
        <div className="space-y-3.5">
          {faqItems.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#0e0e12] overflow-hidden transition-all duration-200"
              >
                <button
                  type="button"
                  onClick={() => toggleAccordion(index)}
                  className="w-full p-5 sm:p-6 text-left flex items-center justify-between gap-4 focus:outline-none"
                  aria-expanded={isOpen}
                >
                  <span className="text-sm sm:text-base font-semibold text-white font-display">
                    {item.question}
                  </span>
                  <div
                    className={`w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-zinc-300 transition-transform duration-300 shrink-0 ${
                      isOpen ? 'rotate-180 bg-[#d4ff00]/15 text-[#d4ff00]' : ''
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: 'easeInOut' }}
                    >
                      <div className="px-5 sm:px-6 pb-6 pt-1 text-xs sm:text-sm text-zinc-400 leading-relaxed border-t border-white/[0.04]">
                        {item.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Privacy Assurance Banner */}
        <div className="mt-12 rounded-2xl border border-white/5 bg-white/[0.02] p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#d4ff00]/10 flex items-center justify-center text-[#d4ff00] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">100% Local Inference Guarantee</div>
              <div className="text-[11px] text-zinc-400">Zero cloud camera logging · Device sandbox privacy</div>
            </div>
          </div>
          <a
            href="#about"
            className="text-xs font-semibold text-[#d4ff00] hover:underline"
          >
            Read privacy manifesto →
          </a>
        </div>

      </div>
    </section>
  );
};
