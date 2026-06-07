import { Star } from "lucide-react";

interface ReviewsProps {
  totalReviews: number;
  averageRating: number;
  totalMembers: number;
}

export default function Reviews({
  totalReviews,
  averageRating,
  totalMembers,
}: ReviewsProps) {
  return (
    <section id="reviews" className="py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-card mx-auto max-w-3xl p-8 text-center">
          <div className="flex items-center justify-center gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className={`h-6 w-6 ${
                  i < Math.floor(averageRating)
                    ? "fill-neon text-neon"
                    : "text-cyber-border"
                }`}
              />
            ))}
          </div>
          <p className="mt-4 font-display text-3xl font-bold text-white">
            {averageRating} / 5.0
          </p>
          <p className="mt-2 text-cyber-silver">
            Based on <span className="text-neon font-mono">{totalReviews.toLocaleString()}+</span> verified member reviews
          </p>
          <p className="mt-4 text-sm text-cyber-silver/70">
            Join <span className="text-neon font-mono">{totalMembers.toLocaleString()}+</span> active traders worldwide
          </p>
        </div>
      </div>
    </section>
  );
}
