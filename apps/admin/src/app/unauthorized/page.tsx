import Image from "next/image";
import { getAdminAuthContext } from "@/lib/auth/session";
import { mainAppBaseUrl } from "@/lib/auth/founders";
import { signOutAction } from "@/app/actions/auth";

export default async function UnauthorizedPage() {
  const auth = await getAdminAuthContext();
  const appUrl = mainAppBaseUrl();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBF9F2] px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5">
        <Image src="/Foolioo.svg" alt="" width={28} height={28} className="h-7 w-7" priority />
        <span className="font-['Newsreader'] text-[28px] font-medium italic tracking-[-1px] text-[#1B1C18]">
          foolioo<span className="text-[#FD7032]">.</span>
        </span>
      </div>

      <section className="w-full max-w-[440px] rounded-2xl border border-[#E9E8E1] bg-white p-8 text-center shadow-[0_2px_16px_rgba(27,28,24,0.04)]">
        <span className="inline-flex rounded-full border border-[#F0D8D4] bg-[#FFF8F7] px-3 py-1 font-['Space_Grotesk'] text-[11px] font-bold uppercase tracking-[1.1px] text-[#A33A32]">
          Restricted · Founder Access Only
        </span>

        <h1 className="mt-4 font-['Newsreader'] text-[32px] leading-tight tracking-[-0.6px] text-[#1B1C18]">
          Access not authorized
        </h1>

        <p className="mt-2.5 font-['Space_Grotesk'] text-[13.5px] leading-[20px] text-[#525552]">
          {auth?.email ? (
            <>
              Signed in as <strong className="font-semibold text-[#1B1C18]">{auth.email}</strong>, which
              is not on the founder allowlist for{" "}
              <span className="font-medium text-[#1B1C18]">admin.foolioo.app</span>.
            </>
          ) : (
            "Your current account is not on the founder allowlist for admin.foolioo.app."
          )}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <form action={signOutAction}>
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center rounded-md bg-[#1B1C18] px-5 font-['Space_Grotesk'] text-[13.5px] font-semibold text-white transition hover:bg-[#34352F]"
            >
              Sign Out &amp; Switch Account
            </button>
          </form>

          <a
            href={appUrl}
            className="inline-flex h-10 items-center justify-center rounded-md border border-[#DCD8CC] bg-white px-5 font-['Space_Grotesk'] text-[13.5px] font-semibold text-[#1B1C18] transition hover:bg-[#F5F3EC]"
          >
            Go to foolioo.app
          </a>
        </div>
      </section>
    </div>
  );
}
