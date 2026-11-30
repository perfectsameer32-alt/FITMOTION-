import React from 'react';
import { motion } from 'framer-motion';
import { 
  Zap, 
  Activity, 
  Bot, 
  BarChart3, 
  Layers, 
  CheckCircle, 
  ShieldCheck, 
  Sparkles,
  ArrowRight,
  TrendingUp,
  Cpu,
  Flame,
  Clock,
  Compass,
  Home,
  Dumbbell
} from 'lucide-react';

interface FeaturesProps {
  onOpenAuth: (mode: 'signin' | 'signup') => void;
}

export const Features: React.FC<FeaturesProps> = ({ onOpenAuth }) => {
  return (
    <section id="features" className="relative py-24 sm:py-32 bg-[#080808] overflow-hidden">
      {/* Background radial orbs */}
      <div className="pointer-events-none absolute top-1/4 right-0 w-[500px] h-[500px] bg-[#d4ff00]/[0.02] rounded-full blur-[140px]" />
      <div className="pointer-events-none absolute bottom-1/4 left-0 w-[500px] h-[500px] bg-[#d4ff00]/[0.02] rounded-full blur-[140px]" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-28 sm:space-y-36">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/10 mb-4">
            <Cpu className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span className="text-xs uppercase tracking-wider font-semibold text-zinc-300">
              Architecture & Features
            </span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-display">
            Engineered for <span className="text-[#d4ff00]">biomechanical mastery.</span>
          </h2>

          <p className="mt-4 text-base sm:text-lg text-zinc-400">
            Every layer of FITMOTION combines low-latency edge vision models with sports science fundamentals.
          </p>
        </div>

        {/* =========================================================================
            FEATURE 01: Real-time AI form correction (Text Left, Visual Right)
           ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] text-xs font-semibold mb-4">
              <span>FEATURE 01</span>
            </div>
            <h3 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight font-display">
              Real-time AI form correction.
            </h3>
            <p className="mt-4 text-zinc-400 text-base leading-relaxed">
              By mapping 32 anatomical body landmarks and calculating multi-planar joint angles on the fly, FITMOTION assists in detecting technique deviations to help you maintain consistent movement form.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-zinc-300">
              <li className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-[#d4ff00] mt-0.5 shrink-0" />
                <span>Immediate auditory cues when joint angles drift from the optimal safety zone.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-[#d4ff00] mt-0.5 shrink-0" />
                <span>Kinematic balance analysis between left and right limb load distribution.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-[#d4ff00] mt-0.5 shrink-0" />
                <span>Spine curvature detection for deadlifts, squats, and overhead presses.</span>
              </li>
            </ul>
          </motion.div>

          {/* Visual 01 */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6"
          >
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-2xl relative overflow-hidden">
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#d4ff00]" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                    Joint Kinematics Telemetry
                  </span>
                </div>
                <span className="text-[10px] text-[#d4ff00] font-mono">ILLUSTRATIVE PREVIEW</span>
              </div>

              {/* Graphical Angle Radar & Visual Cards */}
              <div className="mt-5 space-y-3">
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-zinc-400">Thoracic / Lumbar Spine Angle</div>
                    <div className="text-lg font-bold text-white font-mono mt-0.5">178.5° Neutral</div>
                  </div>
                  <div className="px-2.5 py-1 rounded-full bg-green-500/15 border border-green-500/30 text-green-400 text-xs font-semibold">
                    Stable
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-zinc-400">Femur-Tibia Knee Flexion</div>
                    <div className="text-lg font-bold text-[#d4ff00] font-mono mt-0.5">88.0° Target Depth</div>
                  </div>
                  <div className="px-2.5 py-1 rounded-full bg-[#d4ff00]/15 border border-[#d4ff00]/30 text-[#d4ff00] text-xs font-semibold">
                    Optimal
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-zinc-400">Patellar Tracking Deviation</div>
                    <div className="text-lg font-bold text-white font-mono mt-0.5">&lt; 1.2 mm Lateral</div>
                  </div>
                  <div className="px-2.5 py-1 rounded-full bg-green-500/15 border border-green-500/30 text-green-400 text-xs font-semibold">
                    Centered
                  </div>
                </div>
              </div>

              <div className="mt-4 text-[10px] text-zinc-500 text-center">
                *Illustrative visual representation of planned biomechanics telemetry.
              </div>
            </div>
          </motion.div>
        </div>

        {/* =========================================================================
            FEATURE 02: Every rep counts (Visual Left, Text Right)
           ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Visual 02 */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6 order-2 lg:order-1"
          >
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-2xl relative">
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                  Repetition Velocity Curve
                </span>
                <span className="text-xs text-[#d4ff00] font-mono">Concept Preview</span>
              </div>

              {/* Rep progression wave simulation */}
              <div className="mt-5 p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
                  <span>Concentric / Eccentric Phase Tempo</span>
                  <span className="text-white font-mono">3 - 1 - 1 Tempo</span>
                </div>
                {/* Visual SVG curve */}
                <div className="h-28 w-full">
                  <svg viewBox="0 0 400 100" className="w-full h-full">
                    <path
                      d="M 10,80 Q 70,10 130,80 T 250,80 T 370,80"
                      fill="none"
                      stroke="#d4ff00"
                      strokeWidth="3"
                    />
                    <circle cx="130" cy="80" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2" />
                    <circle cx="250" cy="80" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2" />
                    <text x="110" y="96" fill="#a1a1aa" fontSize="10" fontFamily="monospace">Rep 10</text>
                    <text x="230" y="96" fill="#d4ff00" fontSize="10" fontFamily="monospace">Rep 11</text>
                  </svg>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-center">
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                  <div className="text-[11px] text-zinc-400">Total Valid Reps</div>
                  <div className="text-xl font-bold text-white mt-1">11 <span className="text-xs text-green-400">/ 11 Clean</span></div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                  <div className="text-[11px] text-zinc-400">Partial Rep Filtering</div>
                  <div className="text-xl font-bold text-zinc-400 mt-1">0 <span className="text-xs text-zinc-500">Filtered</span></div>
                </div>
              </div>

              <div className="mt-3 text-[10px] text-zinc-500 text-center">
                *Illustrative repetition velocity curve preview.
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6 order-1 lg:order-2"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] text-xs font-semibold mb-4">
              <span>FEATURE 02</span>
            </div>
            <h3 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight font-display">
              Every rep counts.
            </h3>
            <p className="mt-4 text-zinc-400 text-base leading-relaxed">
              No more cheating reps or guessing your range of motion. FITMOTION's smart repetition tracking only credits reps that satisfy lockout standards, depth thresholds, and steady tempo.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-zinc-300">
              <li className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-[#d4ff00] mt-0.5 shrink-0" />
                <span>Automatic filtering of accidental false movements or pauses.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-[#d4ff00] mt-0.5 shrink-0" />
                <span>Full eccentric and concentric phase velocity measurements.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-[#d4ff00] mt-0.5 shrink-0" />
                <span>Fatigue detection concepts designed to alert you as movement velocity slows significantly.</span>
              </li>
            </ul>
          </motion.div>
        </div>

        {/* =========================================================================
            FEATURE 03: Your AI fitness companion (Text Left, Visual Right)
           ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] text-xs font-semibold mb-4">
              <span>FEATURE 03</span>
            </div>
            <h3 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight font-display">
              Your AI fitness companion.
            </h3>
            <p className="mt-4 text-zinc-400 text-base leading-relaxed">
              Have questions about workout splits, warmup routines, or progressive overload? Your AI coach synthesizes thousands of peer-reviewed biomechanics studies to deliver immediate, personalized guidance.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="text-xs px-3 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-300">
                Form Optimization
              </span>
              <span className="text-xs px-3 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-300">
                Mobility & Warmups
              </span>
              <span className="text-xs px-3 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-300">
                Recovery Protocols
              </span>
            </div>
          </motion.div>

          {/* Visual 03: Chatbot preview card */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6"
          >
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-5 sm:p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#d4ff00]/15 flex items-center justify-center text-[#d4ff00]">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">FITMOTION Intelligence</div>
                    <div className="text-[10px] text-zinc-400">Biomechanics Advisor</div>
                  </div>
                </div>
                <span className="text-[10px] text-[#d4ff00] font-mono">ONLINE</span>
              </div>

              {/* Mini chat dialogue */}
              <div className="mt-4 space-y-3">
                <div className="flex items-start justify-end gap-2">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-white/10 p-3 text-xs text-white">
                    My lower back feels tight after heavy squats. What should I adjust?
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-[#d4ff00]/20 flex items-center justify-center text-[#d4ff00] shrink-0 mt-1">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-[#16161d] border border-white/5 p-3.5 text-xs text-zinc-300 leading-relaxed">
                    Check your pelvic tilt at the bottom of the movement. You might have a slight <span className="text-[#d4ff00] font-semibold">butt wink</span>. Try widening your stance by 2 inches and focusing on hip mobility before your next session.
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* =========================================================================
            FEATURE 04: Your progress, visualized (Visual Left, Text Right)
           ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Visual 04 */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6 order-2 lg:order-1"
          >
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                  Weekly Volume Progression
                </span>
                <span className="text-xs text-[#d4ff00] font-mono">Illustrative Preview</span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5">
                  <div className="text-[10px] text-zinc-500 uppercase">Streak</div>
                  <div className="text-xl font-black text-white font-display mt-0.5">18 Days</div>
                </div>
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5">
                  <div className="text-[10px] text-zinc-500 uppercase">Burned</div>
                  <div className="text-xl font-black text-[#d4ff00] font-display mt-0.5">2,840 <span className="text-xs text-zinc-400">kcal*</span></div>
                </div>
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5">
                  <div className="text-[10px] text-zinc-500 uppercase">Workouts</div>
                  <div className="text-xl font-black text-white font-display mt-0.5">42 Total</div>
                </div>
              </div>

              {/* Visual bar chart */}
              <div className="mt-6 flex items-end justify-between h-28 pt-4 px-2 border-b border-white/5">
                {[45, 68, 55, 90, 75, 95, 82].map((height, i) => (
                  <div key={i} className="flex flex-col items-center gap-2">
                    <div
                      className={`w-7 rounded-t-md transition-all ${
                        i === 5 ? 'bg-[#d4ff00]' : 'bg-white/15'
                      }`}
                      style={{ height: `${height}%` }}
                    />
                    <span className="text-[10px] font-mono text-zinc-500">
                      {['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 text-[10px] text-zinc-500 text-center">
                *Illustrative workout history. Calorie expenditure is an estimated approximation.
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-6 order-1 lg:order-2"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] text-xs font-semibold mb-4">
              <span>FEATURE 04</span>
            </div>
            <h3 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight font-display">
              Your progress, visualized.
            </h3>
            <p className="mt-4 text-zinc-400 text-base leading-relaxed">
              Track your consistency with elegant visual analytics. Watch your weekly calorie expenditure, progressive volume curves, form precision scores, and workout streaks compound over time.
            </p>
            <div className="mt-6">
              <a
                href="#dashboard"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#d4ff00] hover:text-[#bbf400] transition-colors"
              >
                <span>Explore the full dashboard preview</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </motion.div>
        </div>

        {/* =========================================================================
            FEATURE 05: Train your way (Full width cards for Home, Gym, Yoga)
           ========================================================================= */}
        <div>
          <div className="text-center max-w-2xl mx-auto mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] text-xs font-semibold mb-3">
              <span>FEATURE 05</span>
            </div>
            <h3 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight font-display">
              Train your way.
            </h3>
            <p className="mt-2 text-zinc-400 text-sm sm:text-base">
              Adaptive intelligence across any discipline, space, or fitness modality.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1 */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-7 hover:border-[#d4ff00]/40 transition-all duration-300 group flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-200 group-hover:text-[#d4ff00] group-hover:border-[#d4ff00]/40 transition-colors mb-6">
                  <Home className="w-6 h-6" />
                </div>
                <h4 className="text-xl font-bold text-white font-display mb-2">Home Workouts</h4>
                <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                  Zero equipment required. Perfect your calisthenics, push-up depth, and bodyweight squats with on-screen angle guides.
                </p>
              </div>
              <button
                onClick={() => onOpenAuth('signup')}
                className="w-full text-xs font-semibold text-[#d4ff00] flex items-center justify-between p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] transition-all group-hover:border group-hover:border-[#d4ff00]/30"
              >
                <span>Explore home routines</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </button>
            </div>

            {/* Card 2 */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-7 hover:border-[#d4ff00]/40 transition-all duration-300 group flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-200 group-hover:text-[#d4ff00] group-hover:border-[#d4ff00]/40 transition-colors mb-6">
                  <Dumbbell className="w-6 h-6" />
                </div>
                <h4 className="text-xl font-bold text-white font-display mb-2">Gym Strength</h4>
                <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                  Barbell and dumbbell biomechanics. Track barbell trajectories, bar speed, and hip drive to break plateaus safely.
                </p>
              </div>
              <button
                onClick={() => onOpenAuth('signup')}
                className="w-full text-xs font-semibold text-[#d4ff00] flex items-center justify-between p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] transition-all group-hover:border group-hover:border-[#d4ff00]/30"
              >
                <span>Explore gym tracking</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </button>
            </div>

            {/* Card 3 */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-7 hover:border-[#d4ff00]/40 transition-all duration-300 group flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-200 group-hover:text-[#d4ff00] group-hover:border-[#d4ff00]/40 transition-colors mb-6">
                  <Activity className="w-6 h-6" />
                </div>
                <h4 className="text-xl font-bold text-white font-display mb-2">Mindful Yoga & Flow</h4>
                <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                  Balance, stability, and deep spinal elongation. Real-time feedback guides posture alignment without interrupting your breathing.
                </p>
              </div>
              <button
                onClick={() => onOpenAuth('signup')}
                className="w-full text-xs font-semibold text-[#d4ff00] flex items-center justify-between p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] transition-all group-hover:border group-hover:border-[#d4ff00]/30"
              >
                <span>Explore yoga flows</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};
