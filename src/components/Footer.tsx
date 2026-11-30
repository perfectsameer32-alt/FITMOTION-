import React from 'react';
import { ArrowUp, Activity } from 'lucide-react';

interface FooterProps {
  onOpenAuth: (mode: 'signin' | 'signup') => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenAuth }) => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navLinks = [
    { label: 'Features', href: '#features' },
    { label: 'How it works', href: '#how-it-works' },
    { label: 'Product Showcase', href: '#showcase' },
    { label: 'Workouts', href: '#workouts' },
    { label: 'Dashboard', href: '#dashboard' },
    { label: 'AI Coach', href: '#ai-coach' },
    { label: 'Privacy Architecture', href: '#privacy' },
    { label: 'FAQ', href: '#faq' },
  ];

  const handleSmoothScroll = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    const target = document.querySelector(href);
    if (target) {
      const top = target.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  return (
    <footer id="about" className="relative bg-[#060607] border-t border-white/[0.08] text-zinc-400 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12 pb-14 border-b border-white/[0.06]">
          
          {/* Brand Column (5 cols) */}
          <div className="md:col-span-5 flex flex-col justify-between">
            <div>
              {/* Logo */}
              <div className="flex items-center gap-2.5 mb-4">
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
                <span className="text-lg font-extrabold tracking-tight text-white font-display">
                  FIT<span className="text-[#d4ff00]">MOTION</span>
                </span>
              </div>

              <p className="text-sm text-zinc-400 leading-relaxed max-w-sm mb-4">
                Train smarter. Move better. Live stronger. <br />
                The edge computer vision personal coach engineered to elevate your technique with zero friction.
              </p>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.03] border border-white/10 text-[11px] text-zinc-400">
                <span className="w-2 h-2 rounded-full bg-[#d4ff00] animate-pulse" />
                <span>Phase 1 Design Preview · Phase 2 Beta Launching Soon</span>
              </div>
            </div>

            {/* Back to top button */}
            <div className="mt-8">
              <button
                onClick={scrollToTop}
                className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-300 hover:text-[#d4ff00] transition-colors"
              >
                <span>Back to top</span>
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Links Column 1: Product Navigation (3 cols) */}
          <div className="md:col-span-3">
            <h4 className="text-xs uppercase font-bold tracking-wider text-white mb-4 font-mono">
              Product
            </h4>
            <ul className="space-y-2.5">
              {navLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    onClick={(e) => handleSmoothScroll(e, link.href)}
                    className="hover:text-white transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Links Column 2: Legal & Company (2 cols) */}
          <div className="md:col-span-2">
            <h4 className="text-xs uppercase font-bold tracking-wider text-white mb-4 font-mono">
              Company
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a 
                  href="#about"
                  onClick={(e) => handleSmoothScroll(e, '#about')}
                  className="hover:text-white transition-colors"
                >
                  About FITMOTION
                </a>
              </li>
              <li>
                <button
                  onClick={() => onOpenAuth('signup')}
                  className="hover:text-[#d4ff00] transition-colors text-left"
                >
                  Beta Access
                </button>
              </li>
              <li>
                <a
                  href="#privacy"
                  onClick={(e) => handleSmoothScroll(e, '#privacy')}
                  className="hover:text-white transition-colors"
                >
                  Privacy Policy (Local-First)
                </a>
              </li>
              <li>
                <button
                  onClick={() => onOpenAuth('signup')}
                  className="hover:text-[#d4ff00] transition-colors text-left"
                >
                  Terms of Service (Beta)
                </button>
              </li>
            </ul>
          </div>

          {/* Social Channels Column (2 cols) */}
          <div className="md:col-span-2">
            <h4 className="text-xs uppercase font-bold tracking-wider text-white mb-4 font-mono">
              Community
            </h4>
            <ul className="space-y-2.5">
              <li>
                <button
                  onClick={() => onOpenAuth('signup')}
                  className="text-zinc-400 hover:text-[#d4ff00] transition-colors text-left flex items-center gap-1.5"
                >
                  <span>X / Twitter</span>
                  <span className="text-[10px] text-zinc-600">(Soon)</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenAuth('signup')}
                  className="text-zinc-400 hover:text-[#d4ff00] transition-colors text-left flex items-center gap-1.5"
                >
                  <span>GitHub</span>
                  <span className="text-[10px] text-zinc-600">(Soon)</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenAuth('signup')}
                  className="text-zinc-400 hover:text-[#d4ff00] transition-colors text-left flex items-center gap-1.5"
                >
                  <span>YouTube</span>
                  <span className="text-[10px] text-zinc-600">(Soon)</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => onOpenAuth('signup')}
                  className="text-zinc-400 hover:text-[#d4ff00] transition-colors text-left flex items-center gap-1.5"
                >
                  <span>Instagram</span>
                  <span className="text-[10px] text-zinc-600">(Soon)</span>
                </button>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom copyright & disclaimer */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left text-[11px] text-zinc-500">
          <div>
            © {new Date().getFullYear()} FITMOTION Technologies, Inc. All rights reserved.
          </div>
          <div>
            Designed with precision · Edge AI Fitness Ecosystem
          </div>
        </div>

      </div>
    </footer>
  );
};
