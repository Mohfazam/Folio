import Image from "next/image";
import { GoogleButton } from "@/components/auth/google-button";
import { getServerSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SignInPageProps = {
  searchParams: Promise<{ error?: string | string[]; redirect?: string | string[] }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const urlError = typeof params.error === "string" ? params.error : null;
  const rawRedirect = typeof params.redirect === "string" ? params.redirect.trim() : "";
  const safeRedirect =
    rawRedirect.startsWith("/") &&
    !rawRedirect.startsWith("//") &&
    !rawRedirect.startsWith("/\\")
      ? rawRedirect
      : "/";

  const supabaseConfig = getServerSupabaseConfig();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBF9F2] px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5">
        <Image src="/Foolioo.svg" alt="" width={28} height={28} className="h-7 w-7" priority />
        <span className="font-['Newsreader'] text-[28px] font-medium italic tracking-[-1px] text-[#1B1C18]">
          foolioo<span className="text-[#FD7032]">.</span>
        </span>
      </div>

      <main className="w-full max-w-[400px] rounded-2xl border border-[#E9E8E1] bg-white p-7 shadow-[0_2px_16px_rgba(27,28,24,0.04)] sm:p-8">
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
            Sign in with your allowlisted founder Google account to access support tickets and system health.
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
          <GoogleButton redirectTo={safeRedirect} supabaseConfig={supabaseConfig} />

          <div
            role="status"
            className="rounded-lg border border-[#E6E3D8] bg-[#F8F6EF] px-3.5 py-3 font-['Space_Grotesk'] text-[12px] leading-[18px] text-[#666862]"
          >
            <p className="font-semibold text-[#1B1C18]">Google sign-in only</p>
            <p className="mt-0.5 text-[#747878]">
              Access is restricted to founder Google accounts listed in the environment allowlist.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
