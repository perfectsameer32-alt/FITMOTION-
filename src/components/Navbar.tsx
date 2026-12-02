import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, ArrowUpRight, Activity, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ThemeToggle } from './ThemeToggle';

interface NavbarProps {
  onOpenAuth?: (mode: 'signin' | 'signup') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenAuth }) => {
  const { user, profile } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: t('nav.features'), href: '#features' },
    { label: t('nav.howItWorks'), href: '#how-it-works' },
    { label: 'Showcase', href: '#showcase' },
    { label: 'Workouts', href: '#workouts' },
    { label: t('nav.dashboard'), href: '#dashboard' },
    { label: t('nav.coach'), href: '#ai-coach' },
    { label: t('nav.privacy'), href: '#privacy' },
    { label: t('nav.faq'), href: '#faq' },
  ];

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const target = document.querySelector(href);
    if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-[#080808]/85 backdrop-blur-xl border-b border-white/[0.08] shadow-[0_10px_30px_rgba(0,0,0,0.5)] py-3.5'
            : 'bg-transparent py-5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <a
              href="#"
              className="flex items-center gap-2.5 group focus:outline-none"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-white/[0.04] border border-white/10 group-hover:border-[#d4ff00]/50 transition-colors shadow-inner overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-[#d4ff00]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <svg
                  className="w-5 h-5 text-[#d4ff00] transform transition-transform group-hover:scale-110"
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
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-base sm:text-lg font-extrabold tracking-tight text-white font-display">
                    FIT<span className="text-[#d4ff00]">MOTION</span>
                  </span>
                  <span className="hidden sm:inline-block text-[9px] uppercase tracking-wider font-semibold text-zinc-400 bg-white/5 border border-white/10 px-1.5 py-0.5 rounded-full">
                    AI
                  </span>
                </div>
              </div>
            </a>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center gap-1 bg-white/[0.03] border border-white/[0.06] rounded-full px-4 py-1.5 backdrop-blur-md shadow-inner">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={(e) => handleLinkClick(e, link.href)}
                  className="relative px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors group"
                >
                  <span className="relative z-10">{link.label}</span>
                  <span className="absolute inset-0 rounded-full bg-white/[0.06] opacity-0 group-hover:opacity-100 transition-opacity" />
                </a>
              ))}
            </nav>

            {/* Right Action Buttons */}
            <div className="hidden sm:flex items-center gap-3">
              <ThemeToggle />
              {user ? (
                <Link
                  to="/dashboard"
                  className="group relative inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#d4ff00] text-black text-xs font-semibold hover:bg-[#c6f000] hover:shadow-[0_0_20px_rgba(212,255,0,0.35)] transition-all"
                >
                  <User className="w-3.5 h-3.5 text-black" />
                  <span>{t('nav.dashboard')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white transition-colors rounded-full hover:bg-white/5"
                  >
                    {t('nav.login')}
                  </Link>
                  <Link
                    to="/signup"
                    className="group relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#d4ff00] text-black text-xs font-semibold hover:bg-[#c6f000] hover:shadow-[0_0_20px_rgba(212,255,0,0.35)] transition-all active:scale-[0.98]"
                  >
                    <span>{t('nav.getStarted')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Hamburger Button */}
            <div className="flex items-center gap-2 lg:hidden">
              <ThemeToggle className="sm:hidden" />
              {user ? (
                <Link
                  to="/dashboard"
                  className="sm:hidden px-3 py-1.5 rounded-full bg-[#d4ff00] text-black text-xs font-semibold"
                >
                  Dashboard
                </Link>
              ) : (
                <Link
                  to="/signup"
                  className="sm:hidden px-3 py-1.5 rounded-full bg-[#d4ff00] text-black text-xs font-semibold"
                >
                  Start
                </Link>
              )}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-xl bg-white/[0.05] border border-white/10 text-zinc-300 hover:text-white focus:outline-none"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-x-0 top-[65px] z-30 lg:hidden px-4 pt-2 pb-6"
          >
            <div className="rounded-2xl border border-white/10 bg-[#0c0c0e]/95 backdrop-blur-2xl p-5 shadow-2xl shadow-black/80">
              <div className="flex flex-col space-y-2">
                {navLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link.href)}
                    className="flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    <span>{link.label}</span>
                    <span className="text-zinc-600 text-xs">→</span>
                  </a>
                ))}
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 flex flex-col gap-2.5">
                {user ? (
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full py-3 rounded-xl bg-[#d4ff00] text-black text-sm font-semibold hover:bg-[#c6f000] shadow-[0_0_20px_rgba(212,255,0,0.3)] transition-all flex items-center justify-center gap-1.5"
                  >
                    <User className="w-4 h-4 text-black" />
                    <span>Go to Athlete Dashboard</span>
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full text-center py-2.5 rounded-xl border border-white/10 bg-white/5 text-sm font-medium text-zinc-200 hover:bg-white/10 transition-colors"
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/signup"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full py-3 rounded-xl bg-[#d4ff00] text-black text-sm font-semibold hover:bg-[#c6f000] shadow-[0_0_20px_rgba(212,255,0,0.3)] transition-all flex items-center justify-center gap-1.5"
                    >
                      <Activity className="w-4 h-4 text-black" />
                      <span>Get started with FITMOTION</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
