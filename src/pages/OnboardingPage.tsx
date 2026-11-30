import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  User, 
  Dumbbell, 
  Target, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft, 
  Loader2, 
  AlertCircle,
  Home,
  Activity,
  Flame,
  Shield
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { FitnessLevel, FitnessGoalType } from '../types/database';

export const OnboardingPage: React.FC = () => {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 5;

  // Step 1: Personal Information
  const [fullName, setFullName] = useState(profile?.full_name || user?.user_metadata?.full_name || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [age, setAge] = useState<number | ''>(profile?.age || '');
  const [heightCm, setHeightCm] = useState<number | ''>(profile?.height_cm || '');
  const [weightKg, setWeightKg] = useState<number | ''>(profile?.weight_kg || '');

  // Step 2: Fitness Experience
  const [fitnessLevel, setFitnessLevel] = useState<FitnessLevel>(profile?.fitness_level || 'beginner');

  // Step 3: Fitness Goal
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoalType>(profile?.fitness_goal || 'build_muscle');

  // Step 4: Workout Preferences
  const [preferredCategories, setPreferredCategories] = useState<string[]>(['home', 'gym']);

  // Step 5: Schedule & Equipment
  const [workoutDays, setWorkoutDays] = useState<string[]>(['Mon', 'Wed', 'Fri']);
  const [sessionDuration, setSessionDuration] = useState<number>(45);
  const [equipmentAvailable, setEquipmentAvailable] = useState<string[]>(['dumbbells', 'bodyweight']);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync profile metadata if loaded asynchronously
  useEffect(() => {
    if (profile) {
      if (!fullName && profile.full_name) setFullName(profile.full_name);
      if (!username && profile.username) setUsername(profile.username);
      if (!age && profile.age) setAge(profile.age);
      if (!heightCm && profile.height_cm) setHeightCm(profile.height_cm);
      if (!weightKg && profile.weight_kg) setWeightKg(profile.weight_kg);
    }
  }, [profile]);

  const toggleCategory = (cat: string) => {
    setPreferredCategories((prev) => 
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleDay = (day: string) => {
    setWorkoutDays((prev) => 
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const toggleEquipment = (eq: string) => {
    setEquipmentAvailable((prev) => 
      prev.includes(eq) ? prev.filter((e) => e !== eq) : [...prev, eq]
    );
  };

  // Step validation
  const validateCurrentStep = (): boolean => {
    setErrorMessage(null);
    if (currentStep === 1) {
      if (!fullName.trim()) {
        setErrorMessage('Please enter your full name.');
        return false;
      }
      if (!username.trim()) {
        setErrorMessage('Please choose a username.');
        return false;
      }
      if (!age || Number(age) < 12 || Number(age) > 110) {
        setErrorMessage('Please enter a valid age between 12 and 110.');
        return false;
      }
      if (!heightCm || Number(heightCm) < 80 || Number(heightCm) > 250) {
        setErrorMessage('Please enter a valid height in cm (80 - 250 cm).');
        return false;
      }
      if (!weightKg || Number(weightKg) < 30 || Number(weightKg) > 300) {
        setErrorMessage('Please enter a valid weight in kg (30 - 300 kg).');
        return false;
      }
    } else if (currentStep === 4) {
      if (preferredCategories.length === 0) {
        setErrorMessage('Please select at least one workout category.');
        return false;
      }
    } else if (currentStep === 5) {
      if (workoutDays.length === 0) {
        setErrorMessage('Please select at least one preferred training day.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    if (currentStep < totalSteps) {
      setCurrentStep((prev) => prev + 1);
    } else {
      handleCompleteOnboarding();
    }
  };

  const handleBack = () => {
    setErrorMessage(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleCompleteOnboarding = async () => {
    if (!user) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      // Complete onboarding atomically in one transaction via secure complete_onboarding RPC
      const { error: rpcError } = await supabase.rpc(
        'complete_onboarding',
        {
          p_full_name: fullName.trim(),
          p_username: username.trim().toLowerCase(),
          p_age: Number(age),
          p_height_cm: Number(heightCm),
          p_weight_kg: Number(weightKg),
          p_fitness_level: fitnessLevel,
          p_fitness_goal: fitnessGoal,
          p_preferred_categories: preferredCategories,
          p_workout_days: workoutDays,
          p_session_duration: sessionDuration,
          p_equipment_available: equipmentAvailable,
        }
      );

      if (rpcError) throw rpcError;

      // Refresh local profile cache
      await refreshProfile();

      // Navigate to Dashboard
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      console.error('Onboarding save failed:', err);
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save onboarding preferences. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080808] text-[#f4f4f5] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background glow */}
      <div className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-[#d4ff00]/[0.035] rounded-full blur-[150px]" />
      <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-30" />

      <div className="relative z-10 max-w-xl mx-auto w-full">
        {/* Header Monogram */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-white/[0.04] border border-white/10">
              <svg
                className="w-4 h-4 text-[#d4ff00]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 14.5L9.5 9L13.5 13L20 6.5" />
                <circle cx="20" cy="6.5" r="2.2" fill="#d4ff00" />
                <path d="M4 19.5h16" strokeOpacity="0.4" strokeWidth="1.5" />
              </svg>
            </div>
            <span className="text-base font-extrabold tracking-tight text-white font-display">
              FIT<span className="text-[#d4ff00]">MOTION</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono text-zinc-400">
            <span>STEP {currentStep}</span>
            <span className="text-zinc-600">/</span>
            <span>{totalSteps}</span>
          </div>
        </div>

        {/* Progress Bar Line */}
        <div className="w-full h-1.5 rounded-full bg-white/10 mb-8 overflow-hidden">
          <motion.div
            className="h-full bg-[#d4ff00]"
            initial={{ width: '20%' }}
            animate={{ width: `${(currentStep / totalSteps) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Card Container */}
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.3 }}
          className="rounded-3xl border border-white/10 bg-[#0e0e12]/90 p-7 sm:p-9 shadow-2xl backdrop-blur-2xl"
        >
          {errorMessage && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: Personal Information */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">Step 01</span>
                <h2 className="text-2xl font-black text-white font-display mt-0.5">Personal Profile</h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Tell us about your physical baselines so we can calibrate biomechanical depth angles.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Full name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Hunter"
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Athlete handle / Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="alexhunter"
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Age</label>
                  <input
                    type="number"
                    min={12}
                    max={110}
                    value={age}
                    onChange={(e) => setAge(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="26"
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Height (cm)</label>
                  <input
                    type="number"
                    min={80}
                    max={250}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="178"
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Weight (kg)</label>
                  <input
                    type="number"
                    min={30}
                    max={300}
                    step="0.1"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="72.5"
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Fitness Experience */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">Step 02</span>
                <h2 className="text-2xl font-black text-white font-display mt-0.5">Fitness Experience</h2>
                <p className="text-xs text-zinc-400 mt-1">
                  How comfortable are you with compound lifts and mobility training?
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {[
                  {
                    id: 'beginner',
                    title: 'Beginner Athlete',
                    desc: 'New to structured strength routines. Focus on bodyweight form, balance, and basic technique.',
                  },
                  {
                    id: 'intermediate',
                    title: 'Intermediate Athlete',
                    desc: 'Consistent with barbell and dumbbell lifts for 6+ months. Looking for progressive overload refinement.',
                  },
                  {
                    id: 'advanced',
                    title: 'Advanced / Competitive',
                    desc: 'Years of lifting experience. Require high-precision joint angle analysis and velocity tracking.',
                  },
                ].map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setFitnessLevel(tier.id as FitnessLevel)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all ${
                      fitnessLevel === tier.id
                        ? 'border-[#d4ff00] bg-[#d4ff00]/10 shadow-[0_0_20px_rgba(212,255,0,0.15)]'
                        : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">{tier.title}</span>
                      {fitnessLevel === tier.id && <CheckCircle2 className="w-4 h-4 text-[#d4ff00]" />}
                    </div>
                    <p className="mt-1 text-xs text-zinc-400 leading-relaxed">{tier.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: Fitness Goal */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">Step 03</span>
                <h2 className="text-2xl font-black text-white font-display mt-0.5">Primary Target</h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Select the main objective for your personalized workout programs.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {[
                  { id: 'lose_weight', title: 'Lose Weight & Fat', icon: Flame },
                  { id: 'build_muscle', title: 'Build Muscle (Hypertrophy)', icon: Dumbbell },
                  { id: 'improve_endurance', title: 'Improve Stamina & Cardio', icon: Activity },
                  { id: 'improve_flexibility', title: 'Mobility & Flexibility', icon: Shield },
                  { id: 'general_fitness', title: 'General Longevity & Health', icon: Target },
                ].map((g) => {
                  const Icon = g.icon;
                  const selected = fitnessGoal === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setFitnessGoal(g.id as FitnessGoalType)}
                      className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                        selected
                          ? 'border-[#d4ff00] bg-[#d4ff00]/10 shadow-[0_0_20px_rgba(212,255,0,0.15)]'
                          : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-3">
                        <Icon className={`w-5 h-5 ${selected ? 'text-[#d4ff00]' : 'text-zinc-400'}`} />
                        {selected && <CheckCircle2 className="w-4 h-4 text-[#d4ff00]" />}
                      </div>
                      <span className="text-xs font-bold text-white">{g.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: Workout Preferences */}
          {currentStep === 4 && (
            <div className="space-y-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">Step 04</span>
                <h2 className="text-2xl font-black text-white font-display mt-0.5">Workout Environments</h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Select all settings and disciplines where you plan to train.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 pt-2">
                {[
                  { id: 'home', title: 'Home Workouts', desc: 'Living room, zero equipment, bodyweight calisthenics' },
                  { id: 'gym', title: 'Gym Strength', desc: 'Barbells, dumbbells, cable machines, bench & squat racks' },
                  { id: 'yoga', title: 'Mindful Yoga & Mobility', desc: 'Mat flows, core alignment, spinal decompression' },
                ].map((env) => {
                  const selected = preferredCategories.includes(env.id);
                  return (
                    <button
                      key={env.id}
                      type="button"
                      onClick={() => toggleCategory(env.id)}
                      className={`text-left p-4 rounded-2xl border transition-all ${
                        selected
                          ? 'border-[#d4ff00] bg-[#d4ff00]/10'
                          : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-white">{env.title}</span>
                        <div className={`w-5 h-5 rounded-md border flex items-center justify-center ${selected ? 'bg-[#d4ff00] border-[#d4ff00] text-black' : 'border-white/20'}`}>
                          {selected && '✓'}
                        </div>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">{env.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: Schedule & Equipment */}
          {currentStep === 5 && (
            <div className="space-y-5">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">Step 05</span>
                <h2 className="text-2xl font-black text-white font-display mt-0.5">Schedule & Gear</h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Configure your weekly commitment and available gear.
                </p>
              </div>

              {/* Training Days */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-2">Preferred Training Days</label>
                <div className="grid grid-cols-7 gap-1.5">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => {
                    const active = workoutDays.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleDay(d)}
                        className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                          active
                            ? 'bg-[#d4ff00] text-black font-bold'
                            : 'bg-white/[0.03] text-zinc-400 border border-white/5 hover:bg-white/10'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Session Duration */}
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-zinc-300">Session Duration</span>
                  <span className="font-mono text-[#d4ff00] font-bold">{sessionDuration} mins</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[20, 30, 45, 60].map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setSessionDuration(dur)}
                      className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                        sessionDuration === dur
                          ? 'border border-[#d4ff00] bg-[#d4ff00]/15 text-[#d4ff00]'
                          : 'bg-white/[0.03] text-zinc-400 border border-white/5'
                      }`}
                    >
                      {dur}m
                    </button>
                  ))}
                </div>
              </div>

              {/* Equipment Available */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-2">Available Equipment</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'bodyweight', label: 'Bodyweight' },
                    { id: 'dumbbells', label: 'Dumbbells' },
                    { id: 'barbell', label: 'Barbell & Rack' },
                    { id: 'kettlebells', label: 'Kettlebells' },
                    { id: 'bands', label: 'Resistance Bands' },
                    { id: 'full_gym', label: 'Commercial Gym' },
                  ].map((eq) => {
                    const active = equipmentAvailable.includes(eq.id);
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => toggleEquipment(eq.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                          active
                            ? 'bg-[#d4ff00] text-black font-semibold'
                            : 'bg-white/5 text-zinc-400 border border-white/10 hover:text-white'
                        }`}
                      >
                        {eq.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons (Back / Next) */}
          <div className="mt-8 pt-5 border-t border-white/[0.08] flex items-center justify-between">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                disabled={loading}
                className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={handleNext}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-[#d4ff00] px-5 py-2.5 text-xs font-semibold text-black hover:bg-[#bbf400] transition-all hover:shadow-[0_0_20px_rgba(212,255,0,0.3)] active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin text-black" />
              ) : currentStep === totalSteps ? (
                <>
                  <span>Complete Onboarding</span>
                  <CheckCircle2 className="w-4 h-4" />
                </>
              ) : (
                <>
                  <span>Next Step</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
