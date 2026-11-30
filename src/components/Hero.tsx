import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Play, 
  Sparkles, 
  Activity, 
  Flame, 
  Heart, 
  CheckCircle, 
  Maximize2, 
  Camera, 
  ArrowRight,
  TrendingUp,
  RotateCw,
  Eye
} from 'lucide-react';

interface HeroProps {
  onOpenAuth: (mode: 'signin' | 'signup') => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenAuth }) => {
  const [repCount, setRepCount] = useState(12);
  const [kneeAngle, setKneeAngle] = useState(88);
  const [seconds, setSeconds] = useState(48);
  const [isSquattingDown, setIsSquattingDown] = useState(false);

  // Subtle interactive simulation loop for the Hero HUD
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);

    const squatLoop = setInterval(() => {
      setIsSquattingDown((prev) => {
        if (!prev) {
          setKneeAngle(86);
        } else {
          setKneeAngle(168);
          setRepCount((r) => (r >= 15 ? 12 : r + 1));
        }
        return !prev;
      });
    }, 2800);

    return () => {
      clearInterval(timer);
      clearInterval(squatLoop);
    };
  }, []);

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <section className="relative min-h-screen pt-28 pb-20 md:pt-36 md:pb-28 overflow-hidden flex items-center bg-[#080808]">
      {/* Background ambient glowing orbs */}
      <div className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#d4ff00]/[0.035] rounded-full blur-[140px]" />
      <div className="pointer-events-none absolute top-20 right-10 w-[400px] h-[400px] bg-[#d4ff00]/[0.02] rounded-full blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-10 left-10 w-[350px] h-[350px] bg-white/[0.015] rounded-full blur-[100px]" />

      {/* Grid Pattern overlay */}
      <div className="absolute inset-0 bg-grid-pattern opacity-40 pointer-events-none" />

      {/* Subtle radial vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#080808]/50 to-[#080808] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Column: Typography & CTAs */}
          <motion.div 
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col items-start text-left"
          >
            {/* Small Label Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1, duration: 0.5 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-[#d4ff00]/30 backdrop-blur-md mb-6 shadow-[0_0_20px_rgba(212,255,0,0.1)]"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#d4ff00] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#d4ff00]" />
              </span>
              <span className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#d4ff00]">
                YOUR PERSONAL AI FITNESS COACH
              </span>
            </motion.div>

            {/* Main Heading */}
            <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1] font-display">
              Your <span className="text-[#d4ff00] underline decoration-[#d4ff00]/30 decoration-2 underline-offset-8">workouts.</span><br />
              Your <span className="text-white">form.</span><br />
              Your <span className="text-[#d4ff00]">transformation.</span>
            </h1>

            {/* Description */}
            <p className="mt-6 text-base sm:text-lg text-zinc-400 font-normal leading-relaxed max-w-xl">
              Meet your AI fitness companion. Train at home or in the gym, get real-time posture feedback and build a stronger version of yourself.
            </p>

            {/* Buttons */}
            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full sm:w-auto">
              <button
                onClick={() => onOpenAuth('signup')}
                className="group relative inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-full bg-[#d4ff00] text-black font-semibold text-sm hover:bg-[#bbf400] transition-all duration-200 hover:shadow-[0_0_35px_rgba(212,255,0,0.4)] active:scale-[0.98]"
              >
                <span>Start your journey</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>

              <a
                href="#showcase"
                onClick={(e) => {
                  e.preventDefault();
                  const target = document.querySelector('#showcase');
                  if (target) {
                    const top = target.getBoundingClientRect().top + window.scrollY - 80;
                    window.scrollTo({ top, behavior: 'smooth' });
                  }
                }}
                className="group inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 hover:text-white font-medium text-sm border border-white/10 hover:border-white/20 transition-all backdrop-blur-md"
              >
                <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-[#d4ff00] transition-colors">
                  <Play className="w-2.5 h-2.5 fill-current text-white group-hover:text-black ml-0.5" />
                </div>
                <span>Explore the experience</span>
              </a>
            </div>

            {/* Below Buttons Tagline */}
            <div className="mt-10 pt-6 border-t border-white/[0.07] flex items-center gap-2 text-xs sm:text-sm text-zinc-400">
              <Sparkles className="w-4 h-4 text-[#d4ff00] shrink-0" />
              <span>AI-powered movement tracking · Real-time feedback · Personalized training</span>
            </div>

            {/* Micro stats banner */}
            <div className="mt-6 grid grid-cols-3 gap-4 sm:gap-6 text-left">
              <div>
                <div className="text-lg sm:text-2xl font-bold text-white font-display">32 Points</div>
                <div className="text-[10px] sm:text-[11px] text-zinc-500 uppercase tracking-wider mt-0.5">Landmark Topology</div>
              </div>
              <div>
                <div className="text-lg sm:text-2xl font-bold text-[#d4ff00] font-display">Multi-Planar</div>
                <div className="text-[10px] sm:text-[11px] text-zinc-500 uppercase tracking-wider mt-0.5">Joint Kinematics</div>
              </div>
              <div>
                <div className="text-lg sm:text-2xl font-bold text-white font-display">Local First</div>
                <div className="text-[10px] sm:text-[11px] text-zinc-500 uppercase tracking-wider mt-0.5">In-Browser Privacy</div>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Impressive Interactive Workout HUD Interface */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative"
          >
            {/* Outer Container with Glow effect */}
            <div className="relative mx-auto max-w-[540px] rounded-3xl border border-white/10 bg-[#0e0e12]/80 backdrop-blur-2xl p-4 sm:p-5 shadow-[0_20px_80px_rgba(0,0,0,0.8)] overflow-hidden">
              
              {/* Subtle accent border top */}
              <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff00]/50 to-transparent" />

              {/* Workout Demonstration Header Bar */}
              <div className="flex items-center justify-between pb-3.5 mb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#d4ff00] animate-pulse" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white uppercase tracking-wider">Barbell Back Squat</span>
                      <span className="text-[9px] font-semibold bg-[#d4ff00]/15 text-[#d4ff00] border border-[#d4ff00]/30 px-1.5 py-0.2 rounded">
                        PRO FORM
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400">Set 3 of 4 · Tempo 3-1-1</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/10 text-xs font-mono text-zinc-200">
                    {formatTime(seconds)}
                  </div>
                  <div className="hidden sm:flex items-center justify-center w-7 h-7 rounded-md bg-white/[0.04] border border-white/10 text-zinc-400">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              {/* Main Workout Visual Canvas Panel */}
              <div className="relative h-[340px] sm:h-[390px] w-full rounded-2xl bg-gradient-to-b from-[#14141a] to-[#0a0a0d] border border-white/[0.06] overflow-hidden flex items-center justify-center">
                
                {/* Background Floor Grid in 3D Perspective */}
                <div 
                  className="absolute inset-0 opacity-20 pointer-events-none"
                  style={{
                    backgroundImage: 'linear-gradient(to right, #444 1px, transparent 1px), linear-gradient(to bottom, #444 1px, transparent 1px)',
                    backgroundSize: '24px 24px',
                  }}
                />

                {/* Top Overlay HUD Badges */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-20 pointer-events-none">
                  {/* Form Status Indicator */}
                  <motion.div 
                    animate={{ scale: [1, 1.02, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-[#d4ff00]/40 text-[#d4ff00] shadow-[0_0_15px_rgba(212,255,0,0.15)]"
                  >
                    <CheckCircle className="w-3.5 h-3.5 text-[#d4ff00]" />
                    <span className="text-[11px] font-bold tracking-wide uppercase">FORM: OPTIMAL</span>
                  </motion.div>

                  {/* Pose Landmarks confidence */}
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-zinc-300 text-[10px] font-mono">
                    <Activity className="w-3 h-3 text-[#d4ff00]" />
                    <span>32 KEYPOINTS (PREVIEW)</span>
                  </div>
                </div>

                {/* Stylized Athlete Squat Pose with Skeletal Landmarks Overlay */}
                <div className="relative w-full h-full flex items-center justify-center">
                  <svg 
                    viewBox="0 0 400 400" 
                    className="w-full h-full max-w-[360px] max-h-[360px] filter drop-shadow-[0_0_15px_rgba(212,255,0,0.2)] transition-all duration-700"
                  >
                    <defs>
                      <linearGradient id="skeletonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#d4ff00" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#7fff00" stopOpacity="0.6" />
                      </linearGradient>
                      <linearGradient id="bodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#2a2a35" stopOpacity="0.8" />
                        <stop offset="100%" stopColor="#15151c" stopOpacity="0.9" />
                      </linearGradient>
                    </defs>

                    {/* Barbell Weight on Athlete's Traps */}
                    <motion.g
                      animate={{
                        y: isSquattingDown ? 65 : 0
                      }}
                      transition={{ duration: 1.4, ease: "easeInOut" }}
                    >
                      {/* Barbell bar */}
                      <rect x="70" y="86" width="260" height="6" rx="3" fill="#a1a1aa" opacity="0.9" />
                      {/* Left plates */}
                      <rect x="80" y="58" width="12" height="62" rx="3" fill="#222" stroke="#d4ff00" strokeWidth="1.5" />
                      <rect x="94" y="66" width="10" height="46" rx="2" fill="#333" />
                      {/* Right plates */}
                      <rect x="308" y="58" width="12" height="62" rx="3" fill="#222" stroke="#d4ff00" strokeWidth="1.5" />
                      <rect x="296" y="66" width="10" height="46" rx="2" fill="#333" />

                      {/* Head */}
                      <circle cx="200" cy="72" r="18" fill="url(#bodyGrad)" stroke="#d4ff00" strokeWidth="2" />
                      {/* Torso */}
                      <path 
                        d="M176 100 L224 100 L216 195 L184 195 Z" 
                        fill="url(#bodyGrad)" 
                        stroke="#ffffff" 
                        strokeWidth="1.5" 
                        strokeOpacity="0.4"
                      />
                    </motion.g>

                    {/* Dynamic Lower Body Skeleton & Legs reacting to Squat */}
                    {isSquattingDown ? (
                      /* Deep Squat Form (Knee 88°) */
                      <g className="transition-all duration-700">
                        {/* Spine Line */}
                        <line x1="200" y1="162" x2="200" y2="258" stroke="#d4ff00" strokeWidth="3" strokeDasharray="3 3" />
                        
                        {/* Hip to Knee (Femur) */}
                        <line x1="184" y1="258" x2="135" y2="270" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        <line x1="216" y1="258" x2="265" y2="270" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        
                        {/* Knee to Ankle (Shin) */}
                        <line x1="135" y1="270" x2="148" y2="350" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        <line x1="265" y1="270" x2="252" y2="350" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />

                        {/* Feet */}
                        <line x1="135" y1="350" x2="165" y2="350" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
                        <line x1="235" y1="350" x2="265" y2="350" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />

                        {/* Landmark Joint Dots */}
                        <circle cx="184" cy="258" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2.5" />
                        <circle cx="216" cy="258" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2.5" />
                        <circle cx="135" cy="270" r="6" fill="#d4ff00" />
                        <circle cx="265" cy="270" r="6" fill="#d4ff00" />
                        <circle cx="148" cy="350" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2" />
                        <circle cx="252" cy="350" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2" />

                        {/* Knee Angle Arc Indicator */}
                        <path d="M125 285 A16 16 0 0 1 145 255" fill="none" stroke="#d4ff00" strokeWidth="2" />
                        <text x="75" y="278" fill="#d4ff00" fontSize="12" fontWeight="bold" fontFamily="monospace">88°</text>
                      </g>
                    ) : (
                      /* Standing Squat Start Form (Knee 168°) */
                      <g className="transition-all duration-700">
                        {/* Spine Line */}
                        <line x1="200" y1="100" x2="200" y2="195" stroke="#d4ff00" strokeWidth="3" strokeDasharray="3 3" />

                        {/* Hip to Knee */}
                        <line x1="184" y1="195" x2="165" y2="280" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        <line x1="216" y1="195" x2="235" y2="280" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />

                        {/* Knee to Ankle */}
                        <line x1="165" y1="280" x2="160" y2="350" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />
                        <line x1="235" y1="280" x2="240" y2="350" stroke="#d4ff00" strokeWidth="4" strokeLinecap="round" />

                        {/* Feet */}
                        <line x1="145" y1="350" x2="175" y2="350" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
                        <line x1="225" y1="350" x2="255" y2="350" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />

                        {/* Landmark Joint Dots */}
                        <circle cx="184" cy="195" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2.5" />
                        <circle cx="216" cy="195" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2.5" />
                        <circle cx="165" cy="280" r="6" fill="#d4ff00" />
                        <circle cx="235" cy="280" r="6" fill="#d4ff00" />
                        <circle cx="160" cy="350" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2" />
                        <circle cx="240" cy="350" r="5" fill="#ffffff" stroke="#d4ff00" strokeWidth="2" />

                        {/* Standing Knee Angle */}
                        <text x="95" y="285" fill="#a1a1aa" fontSize="12" fontWeight="bold" fontFamily="monospace">168°</text>
                      </g>
                    )}
                  </svg>
                </div>

                {/* Floating Real-time Posture Guidance Callout */}
                <div className="absolute bottom-3 left-3 z-20">
                  <motion.div
                    animate={{ y: [0, -3, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-black/75 backdrop-blur-md border border-white/10 shadow-lg text-left"
                  >
                    <div className="w-2 h-2 rounded-full bg-[#d4ff00]" />
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-zinc-400">Joint Kinematics</div>
                      <div className="text-xs font-semibold text-white">
                        Knee Angle: <span className="text-[#d4ff00] font-mono">{kneeAngle}°</span> · Optimal Parallel
                      </div>
                    </div>
                  </motion.div>
                </div>

                {/* Camera Preview PIP in Bottom Right */}
                <div className="absolute bottom-3 right-3 z-20">
                  <div className="group relative w-24 sm:w-28 h-18 sm:h-20 rounded-xl bg-black/90 border border-white/20 overflow-hidden shadow-2xl flex flex-col justify-between p-1.5">
                    <div className="flex items-center justify-between text-[9px] text-zinc-400 font-mono">
                      <span className="flex items-center gap-1 text-[#d4ff00]">
                        <Camera className="w-2.5 h-2.5" /> CAM
                      </span>
                      <span>PREVIEW</span>
                    </div>

                    {/* Camera miniature wireframe representation */}
                    <div className="flex items-center justify-center my-auto">
                      <div className="w-5 h-7 rounded-sm border border-dashed border-[#d4ff00]/60 flex items-center justify-center">
                        <div className="w-1.5 h-1.5 rounded-full bg-[#d4ff00]" />
                      </div>
                    </div>

                    <div className="text-[8px] text-center text-zinc-400 truncate">
                      Illustrative Stream
                    </div>
                  </div>
                </div>
              </div>

              {/* Lower HUD Metrics & Rep Counter Bar */}
              <div className="mt-3.5 grid grid-cols-3 gap-2 sm:gap-2.5">
                {/* Rep Counter Box */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-2.5 text-center flex flex-col items-center justify-center">
                  <div className="text-[9px] sm:text-[10px] text-zinc-400 uppercase tracking-wider font-medium">REPS (PREVIEW)</div>
                  <div className="text-lg sm:text-2xl font-black text-white font-display mt-0.5">
                    <span className="text-[#d4ff00]">{repCount}</span>
                    <span className="text-xs text-zinc-500 font-normal"> / 15</span>
                  </div>
                </div>

                {/* Heart Rate Box */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-2.5 text-center flex flex-col items-center justify-center">
                  <div className="text-[9px] sm:text-[10px] text-zinc-400 uppercase tracking-wider font-medium flex items-center gap-1 justify-center">
                    <Heart className="w-3 h-3 text-red-500 fill-red-500/30" />
                    <span>PULSE (EST.)</span>
                  </div>
                  <div className="text-lg sm:text-2xl font-black text-white font-display mt-0.5">
                    142 <span className="text-[10px] sm:text-xs text-zinc-500 font-normal">BPM</span>
                  </div>
                </div>

                {/* Calorie Burned */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-2.5 text-center flex flex-col items-center justify-center">
                  <div className="text-[9px] sm:text-[10px] text-zinc-400 uppercase tracking-wider font-medium flex items-center gap-1 justify-center">
                    <Flame className="w-3 h-3 text-[#d4ff00]" />
                    <span>EST. BURN</span>
                  </div>
                  <div className="text-lg sm:text-2xl font-black text-white font-display mt-0.5">
                    320 <span className="text-[10px] sm:text-xs text-zinc-500 font-normal">KCAL*</span>
                  </div>
                </div>
              </div>

              {/* Sub-label for Hero HUD */}
              <div className="mt-2 text-center text-[10px] text-zinc-500">
                *Illustrative preview metrics. Calorie expenditure is an estimated value.
              </div>

              {/* Subtle Floating Workout Statistics Pills */}
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -top-4 -left-4 hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#121218]/95 border border-white/10 shadow-2xl backdrop-blur-xl"
              >
                <div className="w-8 h-8 rounded-xl bg-[#d4ff00]/15 flex items-center justify-center text-[#d4ff00]">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-[10px] text-zinc-400 font-medium">Form Tracking</div>
                  <div className="text-xs font-bold text-white">Score: 98* (Preview)</div>
                </div>
              </motion.div>

              <motion.div
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                className="absolute -bottom-3 -right-3 hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#121218]/95 border border-white/10 shadow-xl backdrop-blur-xl text-xs text-zinc-300"
              >
                <Eye className="w-3.5 h-3.5 text-[#d4ff00]" />
                <span className="font-semibold text-white">Vision Concept (Preview)</span>
              </motion.div>

            </div>
          </motion.div>

        </div>
      </div>
    </section>
  );
};
