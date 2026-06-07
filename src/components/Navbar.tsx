"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import LogoutButton from "./LogoutButton";

interface NavbarProps {
  isLoggedIn?: boolean;
  userName?: string;
}

export default function Navbar({ isLoggedIn = false, userName }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const links = isLoggedIn
    ? [{ href: "/dashboard", label: "Dashboard" }]
    : [
        { href: "/#features", label: "Features" },
        { href: "/#pricing", label: "Pricing" },
        { href: "/#reviews", label: "Reviews" },
      ];

  return (
    <nav className="fixed top-0 z-50 w-full border-b border-cyber-border/50 bg-cyber-black/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/logo.png"
            alt="AI Tradeify"
            width={40}
            height={40}
            className="rounded-lg"
          />
          <span className="font-display text-lg font-bold tracking-wider text-white sm:text-xl">
            AI<span className="text-neon">TRADEIFY</span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition-colors hover:text-neon ${
                pathname === link.href ? "text-neon" : "text-cyber-silver"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {isLoggedIn ? (
            <>
              <span className="text-sm text-cyber-silver">
                Welcome, <span className="text-neon">{userName}</span>
              </span>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm font-medium text-cyber-silver hover:text-neon">
                Login
              </Link>
              <Link href="/register" className="btn-primary px-4 py-2 text-sm">
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          className="text-white md:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-cyber-border bg-cyber-dark/95 px-4 py-4 md:hidden">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="block py-2 text-cyber-silver hover:text-neon"
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-4 flex flex-col gap-2">
            {isLoggedIn ? (
              <LogoutButton />
            ) : (
              <>
                <Link href="/login" className="btn-secondary w-full text-center text-sm">
                  Login
                </Link>
                <Link href="/register" className="btn-primary w-full text-center text-sm">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
