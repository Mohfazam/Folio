"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getCurrentUser } from "@/lib/supabase/auth";
import { User } from "@supabase/supabase-js";

const Navbar = () => {
  const menuToggle = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const supabase = useMemo(() => createClient(), []);
  const supportHref = !isLoading && user ? "/dashboard/support" : "/support";

  const navLinks = [
    { label: "Products", href: "#products" },
    { label: "Customers", href: "#customers" },
    { label: "Resources", href: "#resources" },
    { label: "Pricing", href: "#pricing" },
  ];

  const navItem =
    "whitespace-nowrap rounded-sm font-['Space_Grotesk'] text-[13px] font-medium leading-[18px] tracking-[0.1px] text-[#4A4843] transition-colors duration-200 hover:text-[#1B1C18] hover:underline hover:decoration-[#FD7032] hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] focus-visible:ring-offset-4 focus-visible:ring-offset-[#FBF9F2]";

  const primaryButton =
    "inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#1B1C18] px-5 font-['Space_Grotesk'] text-[12px] font-semibold tracking-[0.1px] text-white shadow-[0_3px_10px_rgba(27,28,24,0.10)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#34352F] hover:shadow-[0_5px_16px_rgba(27,28,24,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F2]";

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuToggle.current?.focus();
    };
    const wide = window.matchMedia("(min-width: 64rem)");
    const close = () => setMenuOpen(false);
    document.addEventListener("keydown", closeOnEscape);
    wide.addEventListener("change", close);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      wide.removeEventListener("change", close);
    };
  }, [menuOpen]);

  const handleNavClick = () => {
    setMenuOpen(false);
  };

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let mounted = true;

    const getInitialUser = async () => {
      try {
        const currentUser = await getCurrentUser(supabase);
        if (mounted) setUser(currentUser);
      } catch (error) {
        console.error("Failed to fetch user:", error);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    getInitialUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
        setIsLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b transition-all duration-200 ${
        scrolled
          ? "border-[#E3DFD3] bg-[#FBF9F2]/92 shadow-[0_4px_20px_rgba(27,28,24,0.05)] backdrop-blur-md"
          : "border-[#EAE6DC] bg-[#FBF9F2]/85 backdrop-blur-sm"
      }`}
    >
      <nav
        aria-label="Primary navigation"
        className={`mx-auto flex w-full max-w-[1280px] items-center justify-between px-5 transition-[height] duration-200 sm:px-7 md:px-10 ${
          scrolled ? "h-16" : "h-16 lg:h-[72px]"
        }`}
      >
        {/* Brand and Desktop Navigation */}
        <div className="flex min-w-0 items-center gap-8 xl:gap-11">
          <Link
            href="/"
            onClick={handleNavClick}
            aria-label="Foolioo home"
            className="group inline-flex shrink-0 items-center gap-[9px] rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] focus-visible:ring-offset-4 focus-visible:ring-offset-[#FBF9F2]"
          >
            <Image
              src="/Foolioo.svg"
              alt=""
              aria-hidden="true"
              width={29}
              height={34}
              priority
              className="h-[34px] w-[29px] object-contain transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-[1.04]"
            />

            <span className="relative -mt-0.5 inline-flex items-baseline font-['Newsreader'] text-[31px] font-medium italic leading-none tracking-[-1.55px] text-[#24231F] transition-colors duration-200 group-hover:text-[#1B1C18] hover:underline hover:decoration-[#FD7032] hover:underline-offset-4">
              foolioo
              <span className="ml-[1px] not-italic text-[#FD7032]">.</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden items-center gap-6 lg:flex xl:gap-7">
            {navLinks.map((item) => (
              <a key={item.label} href={item.href} className={navItem}>
                {item.label}
              </a>
            ))}
          </div>
        </div>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-5 lg:flex xl:gap-7">
          {!isLoading && !user && (
            <Link href="/sign-in" className={navItem}>
              Log in
            </Link>
          )}

          {!isLoading && user && (
            <Link href="/live-demo" className={navItem}>
              Try a call
            </Link>
          )}

          <Link href={supportHref} className={navItem}>
            Support
          </Link>

          {!isLoading &&
            (user ? (
              <Link href="/dashboard" className={primaryButton}>
                Dashboard
              </Link>
            ) : (
              <Link href="/live-demo" target="_self" className={primaryButton}>
                Try a call
                <span aria-hidden="true" className="ml-2 text-[15px] leading-none">
                  →
                </span>
              </Link>
            ))}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          ref={menuToggle}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen((open) => !open)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#24231F] transition-colors hover:bg-[#F0EDE5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] lg:hidden"
        >
          {menuOpen ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 7h16" />
              <path d="M4 12h16" />
              <path d="M4 17h16" />
            </svg>
          )}
        </button>
      </nav>

      {/* Mobile Menu */}
      {menuOpen && (
        <div
          id="mobile-navigation"
          className="absolute left-0 top-full max-h-[calc(100dvh-64px)] w-full overflow-y-auto border-t border-[#EAE6DC] bg-[#FBF9F2]/[0.98] px-6 py-6 shadow-[0_16px_35px_rgba(34,30,20,0.09)] backdrop-blur-xl md:px-10 lg:hidden"
        >
          <div className="flex flex-col gap-5">
            {navLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={handleNavClick}
                className={`${navItem} w-full text-[14px]`}
              >
                {item.label}
              </a>
            ))}

            <div className="my-1 border-t border-[#EAE6DC]" />

            {!isLoading && !user && (
              <Link
                href="/sign-in"
                onClick={handleNavClick}
                className={`${navItem} text-left text-[14px]`}
              >
                Log in
              </Link>
            )}

            <Link
              href={supportHref}
              onClick={handleNavClick}
              className={`${navItem} text-left text-[14px]`}
            >
              Support
            </Link>

            {!isLoading && user && (
              <Link
                href="/live-demo"
                onClick={handleNavClick}
                className={`${navItem} text-left text-[14px]`}
              >
                Try a call
              </Link>
            )}

            {!isLoading &&
              (user ? (
                <Link
                  href="/dashboard"
                  onClick={handleNavClick}
                  className={`${primaryButton} w-full`}
                >
                  Dashboard
                </Link>
              ) : (
                <Link
                  href="/live-demo"
                  target="_self"
                  onClick={handleNavClick}
                  className={`${primaryButton} w-full`}
                >
                  Try a call
                  <span aria-hidden="true" className="ml-2 text-[15px] leading-none">
                    →
                  </span>
                </Link>
              ))}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
