"use client";

import { Suspense, useActionState, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { signInWithEmailAction } from "@/app/actions/auth";
import { GoogleButton } from "@/components/auth/google-button";

function SignInForm() {
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  const rawRedirect = searchParams.get("redirect")?.trim() ?? "";
  const safeRedirect =
    rawRedirect.startsWith("/") &&
    !rawRedirect.startsWith("//") &&
    !rawRedirect.startsWith("/\\")
      ? rawRedirect
      : "/";

  const [state, formAction, isPending] = useActionState(signInWithEmailAction, null);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="w-full max-w-[400px] rounded-2xl border border-[#E9E8E1] bg-white p-7 shadow-[0_2px_16px_rgba(27,28,24,0.04)] sm:p-8">
      <div className="mb-6">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#E7DEFF] bg-[#F4F0FF] px-3 py-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#7852D6]" aria-hidden="true" />
          <span className="font-['Space_Grotesk'] text-[10.5px] font-semibold uppercase tracking-[1.2px] text-[#644ABB]">
            Founder Access Only
          </span>
        </div>

        <h1 className="font-['Newsreader'] text-[34px] font-normal leading-[1.08] tracking-[-0.8px] text-[#1B1C18]">
          Foolioo Admin
        </h1>
        <p className="mt-2 font-['Space_Grotesk'] text-[13.5px] leading-[20px] text-[#747878]">
          Sign in with an allowlisted founder account to manage support tickets and system health.
        </p>
      </div>

      {urlError ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-[#F0D8D4] bg-[#FFF8F7] px-3.5 py-2.5 font-['Space_Grotesk'] text-[12.5px] text-[#A33A32]"
        >
          {urlError}
        </div>
      ) : null}

      <div className="flex flex-col gap-4">
        <GoogleButton redirectTo={safeRedirect} />

        <div className="flex items-center gap-3" aria-hidden="true">
          <div className="h-px flex-1 bg-[#E9E8E1]" />
          <span className="font-['Space_Grotesk'] text-[10px] font-medium uppercase tracking-[1.1px] text-[#92938D]">
            Or founder email
          </span>
          <div className="h-px flex-1 bg-[#E9E8E1]" />
        </div>

        <form action={formAction} className="flex flex-col gap-3.5">
          <input type="hidden" name="redirectTo" value={safeRedirect} />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="admin-email"
              className="font-['Space_Grotesk'] text-[13px] font-medium text-[#1B1C18]"
            >
              Founder email
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="founder@foolioo.app"
              required
              className="h-11 w-full rounded-md border border-[#E9E8E1] bg-white px-3.5 font-['Space_Grotesk'] text-[13.5px] text-[#1B1C18] placeholder-[#747878] outline-none transition focus:border-[#1B1C18]"
            />
            {state?.fieldErrors?.email?.[0] ? (
              <span className="font-['Space_Grotesk'] text-[11px] text-[#A33A32]">
                {state.fieldErrors.email[0]}
              </span>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="admin-password"
              className="font-['Space_Grotesk'] text-[13px] font-medium text-[#1B1C18]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                className="h-11 w-full rounded-md border border-[#E9E8E1] bg-white px-3.5 pr-14 font-['Space_Grotesk'] text-[13.5px] text-[#1B1C18] placeholder-[#747878] outline-none transition focus:border-[#1B1C18]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-1.5 py-1 font-['Space_Grotesk'] text-[11px] font-semibold text-[#747878] hover:text-[#1B1C18]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {state?.fieldErrors?.password?.[0] ? (
              <span className="font-['Space_Grotesk'] text-[11px] text-[#A33A32]">
                {state.fieldErrors.password[0]}
              </span>
            ) : null}
          </div>

          {state?.error ? (
            <div
              role="alert"
              className="rounded-lg border border-[#F0D8D4] bg-[#FFF8F7] px-3.5 py-2.5 font-['Space_Grotesk'] text-[12.5px] text-[#A33A32]"
            >
              {state.error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#1B1C18] font-['Space_Grotesk'] text-[13.5px] font-semibold text-white transition-colors hover:bg-[#34352F] disabled:opacity-60"
          >
            {isPending ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                <span>Verifying…</span>
              </>
            ) : (
              "Sign in to Admin"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBF9F2] px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5">
        <Image src="/Foolioo.svg" alt="" width={28} height={28} className="h-7 w-7" priority />
        <span className="font-['Newsreader'] text-[28px] font-medium italic tracking-[-1px] text-[#1B1C18]">
          foolioo<span className="text-[#FD7032]">.</span>
        </span>
      </div>

      <Suspense
        fallback={
          <div className="flex h-64 w-full max-w-[400px] items-center justify-center rounded-2xl border border-[#E9E8E1] bg-white font-['Space_Grotesk'] text-[13px] text-[#747878]">
            Loading…
          </div>
        }
      >
        <SignInForm />
      </Suspense>
    </div>
  );
}
