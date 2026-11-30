import React from 'react';
import { motion } from 'framer-motion';
import { Shield, Lock, EyeOff, Cpu, Info, CheckCircle2 } from 'lucide-react';

export const PrivacySection: React.FC = () => {
  const privacyPillars = [
    {
      icon: Cpu,
      title: 'Local In-Browser Processing',
      subtitle: 'Subject to final implementation',
      description:
        'Camera frames are intended to be processed locally within your browser sandbox. Visual frames remain transient in local memory during movement analysis.',
    },
    {
      icon: EyeOff,
      title: 'Zero Video Transmissions',
      subtitle: 'No cloud video streaming',
      description:
        'Raw camera feeds and exercise video are not intended to be recorded, transmitted, or stored on external cloud infrastructure. Only mathematical landmarks are tracked.',
    },
    {
      icon: Shield,
      title: 'Estimated Guidance Metrics',
      subtitle: 'Transparent health indicators',
      description:
        'Caloric expenditure, form suggestions, and joint angles are calculated as estimated approximations to assist your consistency and exercise technique.',
    },
  ];

  return (
    <section id="privacy" className="relative py-24 sm:py-32 bg-[#080808] border-t border-white/[0.05] overflow-hidden">
      {/* Background ambient glow */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[450px] bg-[#d4ff00]/[0.02] rounded-full blur-[150px]" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/10 mb-4"
          >
            <Lock className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span className="text-xs uppercase tracking-wider font-semibold text-zinc-300">
              Privacy Architecture
            </span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-display"
          >
            Privacy by design. <br className="hidden sm:inline" />
            <span className="text-[#d4ff00]">Local-first computer vision.</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="mt-4 text-base sm:text-lg text-zinc-400"
          >
            Camera frames are intended to be processed locally in the browser, subject to the final implementation. Your workout space remains completely private.
          </motion.p>
        </div>

        {/* 3 Privacy Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {privacyPillars.map((pillar, index) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.title}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.15 }}
                className="group relative flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0e0e12] p-7 sm:p-8 hover:border-[#d4ff00]/40 transition-all duration-300 hover:shadow-[0_15px_40px_rgba(0,0,0,0.7)] backdrop-blur-xl"
              >
                {/* Accent line top */}
                <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff00]/20 to-transparent group-hover:via-[#d4ff00]/60 transition-colors" />

                <div>
                  <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-300 group-hover:text-[#d4ff00] group-hover:border-[#d4ff00]/40 transition-colors mb-6">
                    <Icon className="w-6 h-6" />
                  </div>

                  <h3 className="text-xl font-bold text-white mb-1.5 font-display">
                    {pillar.title}
                  </h3>

                  <div className="text-xs font-semibold text-[#d4ff00] mb-3">
                    {pillar.subtitle}
                  </div>

                  <p className="text-sm text-zinc-400 leading-relaxed">
                    {pillar.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/[0.06] flex items-center gap-2 text-xs text-zinc-400">
                  <CheckCircle2 className="w-4 h-4 text-[#d4ff00] shrink-0" />
                  <span>Client-Side Data Integrity</span>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Informative Disclaimer Banner */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="mt-10 rounded-2xl border border-white/5 bg-white/[0.02] p-4 sm:p-5 flex items-start sm:items-center gap-3.5 text-xs text-zinc-400"
        >
          <Info className="w-4 h-4 text-[#d4ff00] shrink-0 mt-0.5 sm:mt-0" />
          <p className="leading-relaxed">
            <strong className="text-white">Notice regarding Phase 1 Preview:</strong> The current landing page provides an illustrative design concept and interactive demonstration. Actual client-side camera pose estimation, real-time audio guidance, and account telemetry will be integrated and verified in Phase 2.
          </p>
        </motion.div>

      </div>
    </section>
  );
};
