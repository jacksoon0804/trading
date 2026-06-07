import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import PerformanceStats from "@/components/PerformanceStats";
import Features from "@/components/Features";
import PricingCards from "@/components/PricingCards";
import Reviews from "@/components/Reviews";
import TestimonialChat from "@/components/TestimonialChat";
import {
  getPerformanceStats,
  getPricing,
  getSocialProof,
  getTestimonials,
} from "@/lib/config";

export default function HomePage() {
  const performance = getPerformanceStats();
  const pricing = getPricing();
  const social = getSocialProof();
  const testimonials = getTestimonials();

  return (
    <>
      <Navbar />
      <main>
        <Hero onlineMin={social.onlineUsersMin} onlineMax={social.onlineUsersMax} />
        <PerformanceStats
          monthlyRange={performance.monthlyRange}
          monthlyLabel={performance.monthlyLabel}
          yearlyRange={performance.yearlyRange}
          yearlyLabel={performance.yearlyLabel}
          period={performance.period}
        />
        <Features />
        <PricingCards monthly={pricing.monthly} yearly={pricing.yearly} />
        <Reviews
          totalReviews={social.totalReviews}
          averageRating={social.averageRating}
          totalMembers={social.totalMembers}
        />

        <section className="py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-2">
              <TestimonialChat testimonials={testimonials} />
              <div className="glass-card flex flex-col justify-center p-8">
                <h3 className="font-display text-2xl font-bold text-white">
                  Ready to <span className="neon-text">amplify</span> your trading?
                </h3>
                <p className="mt-4 text-cyber-silver">
                  Join thousands of traders receiving real-time AI signals.
                  Fastest reaction times. Professional-grade analysis.
                </p>
                <a href="/register" className="btn-primary mt-8 w-fit">
                  Get Started Now
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
