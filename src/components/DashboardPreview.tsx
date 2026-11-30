import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Flame, 
  Zap, 
  Calendar, 
  TrendingUp, 
  Clock, 
  Award, 
  Scale, 
  Ruler, 
  Dumbbell, 
  ArrowUpRight,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  BarChart2
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';

export const DashboardPreview: React.FC = () => {
  const [activeRange, setActiveRange] = useState<'week' | 'month'>('week');

  const chartData = [
    { day: 'Mon', calories: 420, formScore: 94, duration: 42 },
    { day: 'Tue', calories: 510, formScore: 96, duration: 55 },
    { day: 'Wed', calories: 380, formScore: 92, duration: 38 },
    { day: 'Thu', calories: 640, formScore: 98, duration: 65 },
    { day: 'Fri', calories: 490, formScore: 95, duration: 48 },
    { day: 'Sat', calories: 720, formScore: 99, duration: 75 },
    { day: 'Sun', calories: 580, formScore: 97, duration: 60 },
  ];

  const recentExercises = [
    {
      name: 'Barbell Back Squat',
      reps: '4 Sets × 10 Reps',
      weight: '95 kg (209 lbs)',
      formScore: 98,
      date: 'Today, 08:30 AM',
      status: 'Optimal Depth'
    },
    {
      name: 'Romanian Deadlift',
      reps: '3 Sets × 12 Reps',
      weight: '80 kg (176 lbs)',
      formScore: 95,
      date: 'Yesterday, 06:15 PM',
      status: 'Neutral Spine'
    },
    {
      name: 'Overhead Push Press',
      reps: '3 Sets × 8 Reps',
      weight: '55 kg (121 lbs)',
      formScore: 92,
      date: '2 days ago',
      status: 'Core Braced'
    },
    {
      name: 'Incline Dumbbell Press',
      reps: '4 Sets × 12 Reps',
      weight: '28 kg / dumbbell',
      formScore: 96,
      date: '3 days ago',
      status: 'Shoulder Safe'
    }
  ];

  return (
    <section id="dashboard" className="relative py-24 sm:py-32 bg-[#080808] border-t border-white/[0.05] overflow-hidden">
      {/* Background glow orb */}
      <div className="pointer-events-none absolute bottom-1/3 right-1/4 w-[600px] h-[500px] bg-[#d4ff00]/[0.025] rounded-full blur-[160px]" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/10 mb-4"
          >
            <BarChart2 className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span className="text-xs uppercase tracking-wider font-semibold text-zinc-300">
              Telemetry & Analytics
            </span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-display"
          >
            Your command center. <br className="hidden sm:inline" />
            <span className="text-[#d4ff00]">Clear, honest progress.</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="mt-4 text-base sm:text-lg text-zinc-400"
          >
            Every rep, angle, and calorie expenditure aggregated into actionable insights.
          </motion.p>
        </div>

        {/* Dashboard Frame Container */}
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-4 sm:p-7 shadow-[0_25px_80px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
          
          {/* Dashboard Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-6 border-b border-white/[0.08] gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-bold text-white font-display">Athlete Performance Console</h3>
                <span className="text-[10px] font-semibold text-[#d4ff00] bg-[#d4ff00]/10 border border-[#d4ff00]/30 px-2 py-0.5 rounded-full">
                  ILLUSTRATIVE PREVIEW DATA
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">Connected profile: Alex Hunter (Preview) · Calorie expenditure is estimated.</p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-white/[0.04] p-1 border border-white/5">
                <button
                  onClick={() => setActiveRange('week')}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    activeRange === 'week' ? 'bg-[#d4ff00] text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  This Week
                </button>
                <button
                  onClick={() => setActiveRange('month')}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    activeRange === 'month' ? 'bg-[#d4ff00] text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  This Month
                </button>
              </div>
            </div>
          </div>

          {/* Primary Metrics Grid (5 stats required: Weekly calories, streak, total workouts, weight, height) */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5 mb-8">
            
            {/* 1. Weekly Calories */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-xs font-medium">Weekly Calories (Est.)*</span>
                <Flame className="w-4 h-4 text-[#d4ff00]" />
              </div>
              <div className="text-2xl font-black text-white font-display">
                2,840 <span className="text-xs text-zinc-400 font-normal">kcal</span>
              </div>
              <div className="mt-2 text-[11px] text-[#d4ff00] flex items-center gap-1">
                <span>Estimated burn</span>
                <span className="text-zinc-500">· preview</span>
              </div>
            </div>

            {/* 2. Current Streak */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-xs font-medium">Current Streak</span>
                <Zap className="w-4 h-4 text-[#d4ff00]" />
              </div>
              <div className="text-2xl font-black text-white font-display">
                18 <span className="text-xs text-zinc-400 font-normal">Days</span>
              </div>
              <div className="mt-2 text-[11px] text-green-400 flex items-center gap-1">
                <span>Illustrative sample</span>
              </div>
            </div>

            {/* 3. Total Workouts */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-xs font-medium">Total Workouts</span>
                <Dumbbell className="w-4 h-4 text-zinc-300" />
              </div>
              <div className="text-2xl font-black text-white font-display">
                42 <span className="text-xs text-zinc-400 font-normal">Sessions</span>
              </div>
              <div className="mt-2 text-[11px] text-zinc-400">
                Sample history
              </div>
            </div>

            {/* 4. Weight */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-xs font-medium">Weight (Sample)</span>
                <Scale className="w-4 h-4 text-zinc-300" />
              </div>
              <div className="text-2xl font-black text-white font-display">
                72.5 <span className="text-xs text-zinc-400 font-normal">kg</span>
              </div>
              <div className="mt-2 text-[11px] text-zinc-400">
                Illustrative metric
              </div>
            </div>

            {/* 5. Height */}
            <div className="col-span-2 md:col-span-1 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-xs font-medium">Height (Sample)</span>
                <Ruler className="w-4 h-4 text-zinc-300" />
              </div>
              <div className="text-2xl font-black text-white font-display">
                178 <span className="text-xs text-zinc-400 font-normal">cm</span>
              </div>
              <div className="mt-2 text-[11px] text-zinc-400">
                Illustrative metric
              </div>
            </div>

          </div>

          {/* Charts & Recent Activities Two-Column Area */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left: Weekly Activity Graph (7 cols) */}
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-black/40 p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-sm font-bold text-white">Weekly Estimated Caloric Expenditure</h4>
                  <p className="text-xs text-zinc-400">Illustrative burn curve with form stability rating</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#d4ff00]" />
                  <span className="text-xs text-zinc-300 font-mono">Est. Burn</span>
                </div>
              </div>

              {/* Recharts Area Chart */}
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="calorieGlow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#d4ff00" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#d4ff00" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <XAxis 
                      dataKey="day" 
                      stroke="#555" 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={{ stroke: '#222' }} 
                    />
                    <YAxis 
                      stroke="#555" 
                      fontSize={11} 
                      tickLine={false} 
                      axisLine={{ stroke: '#222' }} 
                      domain={[200, 800]}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="rounded-xl border border-white/10 bg-[#121218] p-3 text-xs shadow-xl">
                              <div className="font-bold text-white">{data.day} Workout (Sample)</div>
                              <div className="text-[#d4ff00] font-mono mt-1">{data.calories} kcal (estimated)</div>
                              <div className="text-zinc-400">Form Score: {data.formScore}%*</div>
                              <div className="text-zinc-400">Duration: {data.duration} mins</div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="calories" 
                      stroke="#d4ff00" 
                      strokeWidth={2.5} 
                      fillOpacity={1} 
                      fill="url(#calorieGlow)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs text-zinc-400">
                <span>Peak Output: Saturday (720 kcal est. @ 99% Form)</span>
                <span className="text-[#d4ff00] font-mono">Avg ~545 kcal/day</span>
              </div>
            </div>

            {/* Right: Recent Exercises List (5 cols) */}
            <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-black/40 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-bold text-white">Recent Logged Sessions</h4>
                  <span className="text-xs text-zinc-500 font-mono">ILLUSTRATIVE 4</span>
                </div>

                <div className="space-y-3">
                  {recentExercises.map((ex, i) => (
                    <div 
                      key={i} 
                      className="p-3 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{ex.name}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">{ex.reps} · {ex.weight}</div>
                        <div className="text-[10px] text-zinc-500">{ex.date}</div>
                      </div>

                      <div className="text-right">
                        <div className="text-xs font-bold text-[#d4ff00] font-mono">{ex.formScore}%*</div>
                        <div className="text-[9px] text-green-400 uppercase font-semibold">{ex.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-white/5 flex flex-col gap-1 text-[11px] text-zinc-500">
                <div>*Notice: Calorie expenditure is an estimated value. All dashboard stats are illustrative preview data.</div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
};
