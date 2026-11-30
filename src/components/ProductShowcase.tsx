import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircle2, 
  AlertCircle, 
  Camera, 
  Play, 
  Pause, 
  RotateCcw, 
  Activity, 
  Info,
  Maximize2,
  ChevronRight,
  Sparkles,
  Zap
} from 'lucide-react';
import { ExerciseType, ExerciseData } from '../types';

export const ProductShowcase: React.FC = () => {
  const [selectedExercise, setSelectedExercise] = useState<ExerciseType>('squats');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const exercises: Record<ExerciseType, ExerciseData> = {
    squats: {
      id: 'squats',
      name: 'Barbell Deep Squats',
      category: 'Lower Body Strength',
      targetMuscles: ['Quadriceps', 'Glutes', 'Hamstrings', 'Core'],
      repsTarget: 15,
      currentReps: 11,
      formScore: 98,
      keyMetric: {
        label: 'Hip & Knee Flexion',
        value: '88° (Optimal Depth)',
        status: 'optimal'
      },
      formFeedback: {
        status: 'optimal',
        headline: 'Perfect Depth & Neutral Spine',
        detail: 'Great hip hinge! Chest is upright and knees track directly over 2nd toe.'
      },
      skeletonHighlights: ['Hip 88°', 'Knee 89°', 'Ankle 24°', 'Back 45°'],
      tips: ['Drive upwards through mid-foot and heels', 'Maintain intra-abdominal pressure', 'Avoid knee cave on ascent']
    },
    pushups: {
      id: 'pushups',
      name: 'Standard Push-ups',
      category: 'Upper Body & Core Stability',
      targetMuscles: ['Pectoralis Major', 'Triceps', 'Anterior Deltoid', 'Core'],
      repsTarget: 20,
      currentReps: 16,
      formScore: 94,
      keyMetric: {
        label: 'Elbow Flare Angle',
        value: '45° (Shoulder Safe)',
        status: 'optimal'
      },
      formFeedback: {
        status: 'optimal',
        headline: 'Flawless Planking Form',
        detail: 'Elbows tucked at 45 degrees, shoulders depressed, full range of motion achieved.'
      },
      skeletonHighlights: ['Shoulder 45°', 'Elbow 90°', 'Hip 180°', 'Spine 0°'],
      tips: ['Keep glutes and quads tight', 'Push the floor away at peak lockout', 'Control 2-second negative descent']
    },
    curls: {
      id: 'curls',
      name: 'Standing Bicep Curls',
      category: 'Arm Isolation',
      targetMuscles: ['Biceps Brachii', 'Brachialis', 'Brachioradialis'],
      repsTarget: 12,
      currentReps: 8,
      formScore: 96,
      keyMetric: {
        label: 'Elbow Drift & Momentum',
        value: '2.1 cm (Zero Swing)',
        status: 'optimal'
      },
      formFeedback: {
        status: 'optimal',
        headline: 'Strict Isolation Confirmed',
        detail: 'No lumbar hyper-extension or shoulder shrugging. Pure bicep tension.'
      },
      skeletonHighlights: ['Elbow Flex 135°', 'Elbow Drift <3cm', 'Torso Sway 0°', 'Wrist Neutral'],
      tips: ['Squeeze hard at peak contraction', 'Keep elbows pinned to ribcage', 'Lower with 3-second eccentric tempo']
    }
  };

  const current = exercises[selectedExercise];

  return (
    <section id="showcase" className="relative py-24 sm:py-32 bg-[#080808] border-t border-white/[0.05] overflow-hidden">
      {/* Glow aura */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-[#d4ff00]/[0.025] rounded-full blur-[150px]" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/10 mb-4"
          >
            <Zap className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span className="text-xs uppercase tracking-wider font-semibold text-zinc-300">
              Interactive Product Engine
            </span>
          </motion.div>

          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-display"
          >
            Not just counting reps. <br className="hidden sm:inline" />
            <span className="text-[#d4ff00]">Understanding movement.</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="mt-4 text-base sm:text-lg text-zinc-400"
          >
            Switch between workouts to experience how FITMOTION decodes joint velocity, planar angles, and biomechanical posture in real time.
          </motion.p>

          {/* Exercise Selector Tabs */}
          <div className="mt-8 inline-flex max-w-full p-1 rounded-full bg-white/[0.04] border border-white/10 backdrop-blur-md overflow-x-auto">
            {(['squats', 'pushups', 'curls'] as ExerciseType[]).map((ex) => {
              const active = selectedExercise === ex;
              return (
                <button
                  key={ex}
                  onClick={() => setSelectedExercise(ex)}
                  className={`relative px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-300 capitalize whitespace-nowrap ${
                    active
                      ? 'text-black shadow-[0_0_20px_rgba(212,255,0,0.35)]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="activeTabBadge"
                      className="absolute inset-0 bg-[#d4ff00] rounded-full"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10">
                    {ex === 'squats' ? 'Squats' : ex === 'pushups' ? 'Push-ups' : 'Bicep Curls'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Big Interactive Application Preview Canvas */}
        <div className="relative mx-auto rounded-3xl border border-white/10 bg-[#0e0e12] shadow-[0_25px_90px_rgba(0,0,0,0.85)] overflow-hidden">
          
          {/* Top Window Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/[0.08] bg-[#121216]/60 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500/80" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                <div className="w-3 h-3 rounded-full bg-green-500/80" />
              </div>
              <div className="h-4 w-[1px] bg-white/10 hidden sm:block" />
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white font-display">{current.name}</span>
                <span className="text-[10px] text-zinc-400 bg-white/5 border border-white/10 px-2 py-0.5 rounded-full">
                  {current.category}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-200 transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 text-[#d4ff00]" /> : <Play className="w-3.5 h-3.5 text-[#d4ff00]" />}
                <span>{isPlaying ? 'Pause Simulation' : 'Resume'}</span>
              </button>

              <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-mono">
                <span className="w-2 h-2 rounded-full bg-[#d4ff00] animate-pulse" />
                <span>PRODUCT SHOWCASE PREVIEW</span>
              </div>
            </div>
          </div>

          {/* Main Content Grid: Preview Visual on Left/Center, Metrics Sidebar on Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            
            {/* Visual Viewport Area (8 cols) */}
            <div className="lg:col-span-8 relative bg-gradient-to-b from-[#111116] to-[#09090b] min-h-[420px] sm:min-h-[480px] p-6 flex flex-col justify-between overflow-hidden">
              
              {/* Perspective grid floor */}
              <div 
                className="absolute inset-0 opacity-15 pointer-events-none"
                style={{
                  backgroundImage: 'linear-gradient(to right, #666 1px, transparent 1px), linear-gradient(to bottom, #666 1px, transparent 1px)',
                  backgroundSize: '32px 32px',
                }}
              />

              {/* Top HUD Stats Overlay */}
              <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="px-3 py-1.5 rounded-full bg-black/60 border border-white/10 text-xs font-mono text-zinc-300 backdrop-blur-md">
                    REP: <span className="text-[#d4ff00] font-bold">{current.currentReps}</span> / {current.repsTarget} <span className="text-[10px] text-zinc-500">(PREVIEW)</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-full bg-black/60 border border-white/10 text-xs font-mono text-zinc-300 backdrop-blur-md hidden sm:block">
                    FORM SCORE: <span className="text-white font-bold">{current.formScore}%*</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] text-xs font-semibold backdrop-blur-md">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>SYMMETRY: OPTIMAL</span>
                  </div>
                </div>
              </div>

              {/* Dynamic Pose Skeleton Illustration depending on exercise */}
              <div className="relative z-10 my-auto flex items-center justify-center py-6">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedExercise}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.35 }}
                    className="relative w-full max-w-[380px] h-[260px] sm:h-[300px] flex items-center justify-center"
                  >
                    {selectedExercise === 'squats' && (
                      <svg viewBox="0 0 400 300" className="w-full h-full filter drop-shadow-[0_0_20px_rgba(212,255,0,0.25)]">
                        {/* Barbell */}
                        <rect x="50" y="70" width="300" height="6" rx="3" fill="#888" />
                        <rect x="60" y="45" width="14" height="56" rx="2" fill="#222" stroke="#d4ff00" strokeWidth="2" />
                        <rect x="326" y="45" width="14" height="56" rx="2" fill="#222" stroke="#d4ff00" strokeWidth="2" />

                        {/* Head & Spine */}
                        <circle cx="200" cy="58" r="16" fill="#181822" stroke="#d4ff00" strokeWidth="2.5" />
                        <line x1="200" y1="74" x2="200" y2="155" stroke="#d4ff00" strokeWidth="3.5" strokeDasharray="3 3" />

                        {/* Hips & Legs in squat depth */}
                        <line x1="170" y1="155" x2="130" y2="175" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        <line x1="230" y1="155" x2="270" y2="175" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        
                        <line x1="130" y1="175" x2="145" y2="255" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        <line x1="270" y1="175" x2="255" y2="255" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />

                        <line x1="135" y1="255" x2="165" y2="255" stroke="#fff" strokeWidth="3" />
                        <line x1="235" y1="255" x2="265" y2="255" stroke="#fff" strokeWidth="3" />

                        {/* Joint nodes */}
                        <circle cx="170" cy="155" r="5" fill="#fff" stroke="#d4ff00" strokeWidth="2" />
                        <circle cx="230" cy="155" r="5" fill="#fff" stroke="#d4ff00" strokeWidth="2" />
                        <circle cx="130" cy="175" r="6" fill="#d4ff00" />
                        <circle cx="270" cy="175" r="6" fill="#d4ff00" />
                        <circle cx="145" cy="255" r="5" fill="#fff" stroke="#d4ff00" strokeWidth="2" />
                        <circle cx="255" cy="255" r="5" fill="#fff" stroke="#d4ff00" strokeWidth="2" />

                        {/* Angle badge */}
                        <rect x="75" y="160" width="46" height="24" rx="6" fill="#000" stroke="#d4ff00" strokeWidth="1.2" />
                        <text x="83" y="176" fill="#d4ff00" fontSize="12" fontWeight="bold" fontFamily="monospace">88°</text>
                      </svg>
                    )}

                    {selectedExercise === 'pushups' && (
                      <svg viewBox="0 0 400 300" className="w-full h-full filter drop-shadow-[0_0_20px_rgba(212,255,0,0.25)]">
                        {/* Floor line */}
                        <line x1="30" y1="240" x2="370" y2="240" stroke="#333" strokeWidth="2" strokeDasharray="4 4" />

                        {/* Plank Body Straight Vector */}
                        <line x1="110" y1="180" x2="320" y2="210" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />

                        {/* Head */}
                        <circle cx="95" cy="170" r="16" fill="#181822" stroke="#d4ff00" strokeWidth="2.5" />

                        {/* Arms with 90° elbow depth */}
                        <line x1="130" y1="185" x2="160" y2="210" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        <line x1="160" y1="210" x2="155" y2="240" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        
                        {/* Feet anchor */}
                        <circle cx="320" cy="210" r="6" fill="#fff" stroke="#d4ff00" strokeWidth="2" />
                        <line x1="320" y1="210" x2="330" y2="240" stroke="#fff" strokeWidth="3" />

                        {/* Joints */}
                        <circle cx="130" cy="185" r="5" fill="#fff" stroke="#d4ff00" strokeWidth="2" />
                        <circle cx="160" cy="210" r="6" fill="#d4ff00" />
                        <circle cx="155" cy="240" r="5" fill="#fff" stroke="#d4ff00" strokeWidth="2" />

                        {/* Angle callout */}
                        <rect x="180" y="195" width="46" height="24" rx="6" fill="#000" stroke="#d4ff00" strokeWidth="1.2" />
                        <text x="188" y="211" fill="#d4ff00" fontSize="12" fontWeight="bold" fontFamily="monospace">90°</text>
                      </svg>
                    )}

                    {selectedExercise === 'curls' && (
                      <svg viewBox="0 0 400 300" className="w-full h-full filter drop-shadow-[0_0_20px_rgba(212,255,0,0.25)]">
                        {/* Athlete Torso */}
                        <line x1="190" y1="70" x2="190" y2="180" stroke="#d4ff00" strokeWidth="3.5" strokeDasharray="3 3" />
                        <circle cx="190" cy="50" r="16" fill="#181822" stroke="#d4ff00" strokeWidth="2.5" />

                        {/* Legs */}
                        <line x1="190" y1="180" x2="175" y2="260" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        <line x1="190" y1="180" x2="205" y2="260" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />

                        {/* Upper Arm pinned to torso */}
                        <line x1="190" y1="85" x2="225" y2="135" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        {/* Forearm flexed upwards in curl */}
                        <line x1="225" y1="135" x2="205" y2="90" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />

                        {/* Dumbbell in hand */}
                        <rect x="185" y="86" width="38" height="6" rx="2" fill="#888" />
                        <circle cx="188" cy="89" r="9" fill="#222" stroke="#d4ff00" strokeWidth="1.5" />
                        <circle cx="220" cy="89" r="9" fill="#222" stroke="#d4ff00" strokeWidth="1.5" />

                        {/* Joint nodes */}
                        <circle cx="225" cy="135" r="6" fill="#d4ff00" />
                        <circle cx="205" cy="90" r="5" fill="#fff" stroke="#d4ff00" strokeWidth="2" />

                        {/* Isolation Angle */}
                        <rect x="240" y="125" width="56" height="24" rx="6" fill="#000" stroke="#d4ff00" strokeWidth="1.2" />
                        <text x="248" y="141" fill="#d4ff00" fontSize="12" fontWeight="bold" fontFamily="monospace">135°</text>
                      </svg>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Bottom Camera PIP & Progress Bar */}
              <div className="relative z-10 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Workout Set Progress</span>
                  <span className="font-mono text-white font-semibold">
                    {Math.round((current.currentReps / current.repsTarget) * 100)}%
                  </span>
                </div>
                
                {/* Progress bar */}
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <motion.div
                    className="h-full bg-[#d4ff00]"
                    initial={{ width: 0 }}
                    animate={{ width: `${(current.currentReps / current.repsTarget) * 100}%` }}
                    transition={{ duration: 0.5 }}
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-zinc-500 pt-1 gap-1">
                  <div className="flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#d4ff00] shrink-0" />
                    <span>Illustrative product showcase · Form metrics and angles are concept data. Full pose engine planned for Phase 2.</span>
                  </div>
                  <div className="font-mono text-zinc-400 shrink-0">PREVIEW DEMO</div>
                </div>
              </div>

              {/* Picture-in-picture Camera Viewport */}
              <div className="absolute bottom-6 right-6 z-20 hidden md:block">
                <div className="w-36 h-24 rounded-xl bg-black/90 border border-white/20 p-2 shadow-2xl flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[9px] text-zinc-400 font-mono">
                    <span className="flex items-center gap-1 text-[#d4ff00]">
                      <Camera className="w-2.5 h-2.5" /> FRONT CAM
                    </span>
                    <span className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  <div className="flex items-center justify-center">
                    <div className="text-[10px] text-zinc-500 font-mono">TRACKING ACTIVE</div>
                  </div>
                  <div className="text-[8px] text-zinc-400 truncate text-center">
                    MediaPipe Topology
                  </div>
                </div>
              </div>

            </div>

            {/* Right Diagnostic & Feedback Panel (4 cols) */}
            <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#0c0c10] p-6 flex flex-col justify-between">
              <div>
                <h4 className="text-xs uppercase font-bold tracking-wider text-zinc-400 mb-4">
                  Biomechanical Feedback
                </h4>

                {/* Main Feedback Box */}
                <div className="rounded-2xl border border-[#d4ff00]/30 bg-[#d4ff00]/[0.04] p-4 mb-4">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="w-4 h-4 text-[#d4ff00]" />
                    <span className="text-xs font-bold text-white uppercase tracking-wide">
                      {current.formFeedback.headline}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {current.formFeedback.detail}
                  </p>
                </div>

                {/* Primary Metric Breakdown */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 mb-4">
                  <div className="text-[11px] text-zinc-400 font-medium">Primary Kinematic Angle</div>
                  <div className="text-xl font-extrabold text-white font-display mt-1">
                    {current.keyMetric.value}
                  </div>
                  <div className="mt-2 text-[11px] text-[#d4ff00] flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00]" />
                    <span>Within gold-standard biomechanics window</span>
                  </div>
                </div>

                {/* Skeleton Landmark Breakdown */}
                <div className="space-y-2 mb-5">
                  <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                    Skeletal Joint Telemetry
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {current.skeletonHighlights.map((hl, i) => (
                      <div key={i} className="px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/5 text-[11px] font-mono text-zinc-300 flex items-center justify-between">
                        <span>{hl.split(' ')[0]}</span>
                        <span className="text-[#d4ff00] font-bold">{hl.split(' ')[1]}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Real-time coaching tips */}
                <div>
                  <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                    Form Cues
                  </div>
                  <ul className="space-y-1.5">
                    {current.tips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-zinc-300">
                        <span className="text-[#d4ff00] font-bold">›</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Target Muscles */}
              <div className="mt-6 pt-4 border-t border-white/[0.08]">
                <div className="text-[11px] text-zinc-500 mb-2 font-medium">Target Muscle Groups</div>
                <div className="flex flex-wrap gap-1.5">
                  {current.targetMuscles.map((muscle) => (
                    <span key={muscle} className="text-[10px] px-2 py-0.5 rounded-md bg-white/5 text-zinc-300 border border-white/10">
                      {muscle}
                    </span>
                  ))}
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
};
