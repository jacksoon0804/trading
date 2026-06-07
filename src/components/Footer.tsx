import Link from "next/link";
import { getDisclaimer } from "@/lib/config";

export default function Footer() {
  const disclaimer = getDisclaimer();

  return (
    <footer className="border-t border-cyber-border bg-cyber-dark/50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <h3 className="font-display text-lg font-bold text-neon">AI TRADEIFY</h3>
            <p className="mt-2 text-sm text-cyber-silver">
              AI Powered. Trading Amplified.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-white">Quick Links</h4>
            <ul className="mt-3 space-y-2 text-sm text-cyber-silver">
              <li><Link href="/#features" className="hover:text-neon">Features</Link></li>
              <li><Link href="/#pricing" className="hover:text-neon">Pricing</Link></li>
              <li><Link href="/login" className="hover:text-neon">Login</Link></li>
              <li><Link href="/register" className="hover:text-neon">Register</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white">Legal</h4>
            <ul className="mt-3 space-y-2 text-sm text-cyber-silver">
              <li><Link href="/#disclaimer" className="hover:text-neon">Risk Disclaimer</Link></li>
              <li>Terms of Service</li>
              <li>Privacy Policy</li>
            </ul>
          </div>
        </div>

        <div
          id="disclaimer"
          className="mt-10 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4"
        >
          <p className="text-xs leading-relaxed text-amber-200/80">
            <strong className="text-amber-300">Risk Disclaimer:</strong> {disclaimer}
          </p>
        </div>

        <p className="mt-8 text-center text-xs text-cyber-silver/60">
          &copy; {new Date().getFullYear()} AI Tradeify. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
