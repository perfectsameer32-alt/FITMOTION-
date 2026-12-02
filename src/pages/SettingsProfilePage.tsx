import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, 
  User, 
  Target, 
  Dumbbell, 
  Save, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  ShieldCheck,
  Activity,
  Globe,
  Sliders
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeToggle } from '../components/ThemeToggle';
import type { SupportedLanguage } from '../i18n';
import { FitnessGoalType, FitnessLevel } from '../types/database';

export const SettingsProfilePage: React.FC = () => {
  const { user, profile, updateProfile, refreshProfile } = useAuth();
  const { language, setLanguage, t, options: languageOptions } = useLanguage();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [age, setAge] = useState<number | ''>(profile?.age ?? '');
  const [heightCm, setHeightCm] = useState<number | ''>(profile?.height_cm ?? '');
  const [weightKg, setWeightKg] = useState<number | ''>(profile?.weight_kg ?? '');
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoalType>(profile?.fitness_goal || 'build_muscle');
  const [fitnessLevel, setFitnessLevel] = useState<FitnessLevel>(profile?.fitness_level || 'beginner');
  const [preferredWorkout, setPreferredWorkout] = useState(profile?.preferred_workout || 'home, gym');

  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setUsername(profile.username || '');
      setAge(profile.age ?? '');
      setHeightCm(profile.height_cm ?? '');
      setWeightKg(profile.weight_kg ?? '');
      if (profile.fitness_goal) setFitnessGoal(profile.fitness_goal);
      if (profile.fitness_level) setFitnessLevel(profile.fitness_level);
      if (profile.preferred_workout) setPreferredWorkout(profile.preferred_workout);
    }
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!fullName.trim()) {
      setErrorMessage('Full name cannot be empty.');
      return;
    }
    if (!username.trim()) {
      setErrorMessage('Username cannot be empty.');
      return;
    }
    if (age && (Number(age) < 12 || Number(age) > 110)) {
      setErrorMessage('Please enter an age between 12 and 110.');
      return;
    }
    if (heightCm && (Number(heightCm) < 80 || Number(heightCm) > 250)) {
      setErrorMessage('Please enter a height between 80 and 250 cm.');
      return;
    }
    if (weightKg && (Number(weightKg) < 30 || Number(weightKg) > 300)) {
      setErrorMessage('Please enter a weight between 30 and 300 kg.');
      return;
    }

    setLoading(true);
    const { error } = await updateProfile({
      full_name: fullName.trim(),
      username: username.trim().toLowerCase(),
      age: age ? Number(age) : null,
      height_cm: heightCm ? Number(heightCm) : null,
      weight_kg: weightKg ? Number(weightKg) : null,
      fitness_goal: fitnessGoal,
      fitness_level: fitnessLevel,
      preferred_workout: preferredWorkout,
    });
    setLoading(false);

    if (error) {
      setErrorMessage(error);
    } else {
      setSuccessMessage('Your athlete profile has been saved successfully.');
      await refreshProfile();
      setTimeout(() => setSuccessMessage(null), 4000);
    }
  };

  return (
    <div className="min-h-screen bg-[#080808] text-[#f4f4f5] py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background glow */}
      <div className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-[#d4ff00]/[0.025] rounded-full blur-[160px]" />

      <div className="max-w-3xl mx-auto w-full relative z-10">
        
        {/* Navigation Breadcrumb */}
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('settings.backToDashboard')}</span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <div className="text-xs font-mono text-zinc-500">
              Account ID: {user?.id.slice(0, 8)}...
            </div>
          </div>
        </div>

        {/* Settings Container */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-3xl border border-white/10 bg-[#0e0e12]/90 p-7 sm:p-9 shadow-2xl backdrop-blur-2xl"
        >
          <div className="flex items-center justify-between pb-6 mb-6 border-b border-white/[0.08]">
            <div>
              <h1 className="text-2xl font-black text-white font-display">
                {t('settings.title')}
              </h1>
              <p className="mt-1 text-xs text-zinc-400">
                {t('settings.subtitle')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-[#d4ff00]">
              <User className="w-5 h-5" />
            </div>
          </div>

          {successMessage && (
            <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-green-500/30 bg-green-500/10 p-3.5 text-xs text-green-300">
              <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Identity Group */}
            <div>
              <h2 className="text-xs uppercase font-mono tracking-wider text-[#d4ff00] mb-3">
                01. Identity & Handle
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Full name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Athlete handle / Username</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Account email (immutable)</label>
                  <input
                    type="email"
                    disabled
                    value={user?.email || ''}
                    className="w-full rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-2.5 text-sm text-zinc-400 cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            {/* Biometrics Group */}
            <div className="pt-4 border-t border-white/[0.06]">
              <h2 className="text-xs uppercase font-mono tracking-wider text-[#d4ff00] mb-3">
                02. Physical Dimensions
              </h2>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Age</label>
                  <input
                    type="number"
                    min={12}
                    max={110}
                    value={age}
                    onChange={(e) => setAge(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#d4ff00]"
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
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Weight (kg)</label>
                  <input
                    type="number"
                    min={30}
                    max={300}
                    step="0.1"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>
              </div>
            </div>

            {/* Fitness Objectives Group */}
            <div className="pt-4 border-t border-white/[0.06]">
              <h2 className="text-xs uppercase font-mono tracking-wider text-[#d4ff00] mb-3">
                03. Target & Discipline
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Primary Fitness Goal</label>
                  <select
                    value={fitnessGoal}
                    onChange={(e) => setFitnessGoal(e.target.value as FitnessGoalType)}
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#d4ff00]"
                  >
                    <option value="lose_weight">Lose Weight & Fat</option>
                    <option value="build_muscle">Build Muscle (Hypertrophy)</option>
                    <option value="improve_endurance">Improve Endurance & Stamina</option>
                    <option value="improve_flexibility">Mobility & Flexibility</option>
                    <option value="general_fitness">General Longevity & Health</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Experience Tier</label>
                  <select
                    value={fitnessLevel}
                    onChange={(e) => setFitnessLevel(e.target.value as FitnessLevel)}
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#d4ff00]"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Preferred Workout Disciplines</label>
                  <input
                    type="text"
                    value={preferredWorkout}
                    onChange={(e) => setPreferredWorkout(e.target.value)}
                    placeholder="home, gym, yoga"
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#d4ff00]"
                  />
                  <span className="text-[10px] text-zinc-500 mt-1 block">Comma-separated list (e.g. home, gym, yoga)</span>
                </div>
              </div>
            </div>

            {/* Section 3: Preferences (Language & Theme) */}
            <div className="pt-6 border-t border-white/[0.08] space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#d4ff00]">
                <Sliders className="w-3.5 h-3.5" />
                <span>{t('settings.preferences')}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="settings-language-select" className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#d4ff00]" />
                    <span>{t('settings.language')}</span>
                  </label>
                  <select
                    id="settings-language-select"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                    className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#d4ff00] cursor-pointer"
                  >
                    {languageOptions.map((opt) => (
                      <option key={opt.code} value={opt.code} className="bg-[#0e0e12] text-white">
                        {opt.nativeLabel} ({opt.label})
                      </option>
                    ))}
                  </select>
                  <span className="text-[10px] text-zinc-500 mt-1 block">
                    {t('settings.languageHint')}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    {t('settings.theme')}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        theme === 'dark'
                          ? 'bg-[#d4ff00] text-black border-[#d4ff00]'
                          : 'bg-black/40 text-zinc-300 border-white/10 hover:bg-white/[0.06]'
                      }`}
                    >
                      {t('settings.themeDark')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        theme === 'light'
                          ? 'bg-[#d4ff00] text-black border-[#d4ff00]'
                          : 'bg-black/40 text-zinc-300 border-white/10 hover:bg-white/[0.06]'
                      }`}
                    >
                      {t('settings.themeLight')}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Submit */}
            <div className="pt-6 border-t border-white/[0.08] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-xs font-semibold text-zinc-300 hover:text-white transition-colors"
              >
                {t('common.cancel')}
              </button>

              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 rounded-xl bg-[#d4ff00] px-6 py-2.5 text-xs font-semibold text-black hover:bg-[#bbf400] transition-all hover:shadow-[0_0_20px_rgba(212,255,0,0.3)] active:scale-[0.99] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{t('common.saveChanges')}</span>
                  </>
                )}
              </button>
            </div>

          </form>
        </motion.div>
      </div>
    </div>
  );
};
