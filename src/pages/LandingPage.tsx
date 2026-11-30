import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Hero } from '../components/Hero';
import { ProductShowcase } from '../components/ProductShowcase';
import { HowItWorks } from '../components/HowItWorks';
import { Features } from '../components/Features';
import { DashboardPreview } from '../components/DashboardPreview';
import { AIAssistantPreview } from '../components/AIAssistantPreview';
import { WorkoutCategories } from '../components/WorkoutCategories';
import { PrivacySection } from '../components/PrivacySection';
import { FAQ } from '../components/FAQ';
import { FinalCTA } from '../components/FinalCTA';
import { Footer } from '../components/Footer';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();

  const handleOpenAuth = (mode: 'signin' | 'signup') => {
    if (mode === 'signin') {
      navigate('/login');
    } else {
      navigate('/signup');
    }
  };

  return (
    <div className="min-h-screen bg-[#080808] text-[#f4f4f5] overflow-x-hidden selection:bg-[#d4ff00]/25 selection:text-[#d4ff00]">
      {/* Navigation */}
      <Navbar onOpenAuth={handleOpenAuth} />

      <main>
        {/* 1. Full Screen Hero */}
        <Hero onOpenAuth={handleOpenAuth} />

        {/* 2. Interactive Product Showcase */}
        <ProductShowcase />

        {/* 3. How It Works */}
        <HowItWorks />

        {/* 4. Deep Feature Breakdown */}
        <Features onOpenAuth={handleOpenAuth} />

        {/* 5. Dashboard Preview */}
        <DashboardPreview />

        {/* 6. AI Assistant Dialogue */}
        <AIAssistantPreview />

        {/* 7. Workout Categories */}
        <WorkoutCategories onOpenAuth={handleOpenAuth} />

        {/* 8. Camera Privacy & Architecture Section */}
        <PrivacySection />

        {/* 9. Frequently Asked Questions */}
        <FAQ />

        {/* 10. Final Dramatic CTA */}
        <FinalCTA onOpenAuth={handleOpenAuth} />
      </main>

      {/* 11. Footer */}
      <Footer onOpenAuth={handleOpenAuth} />
    </div>
  );
};
