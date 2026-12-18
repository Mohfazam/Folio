import Link from "next/link";
import { Suspense } from "react";

type AuthErrorPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

async function AuthErrorMessage({ searchParams }: AuthErrorPageProps) {
  const { error } = await searchParams;
  const message = typeof error === "string"
    ? error
    : "Sign-in could not be completed. Please try again.";

  return (
    <p role="alert" className="mt-2 max-w-full [overflow-wrap:anywhere] font-['Space_Grotesk'] text-[14px] text-[#525552]">
      {message}
    </p>
  );
}

export default function AuthErrorPage({ searchParams }: AuthErrorPageProps) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2 text-left">
      <h1 className="font-['Newsreader'] text-[38px] font-normal leading-[1.08] tracking-tight text-[#1B1C18]">
        Sign-in could not be completed.
      </h1>
      <Suspense
        fallback={
          <p className="mt-2 font-['Space_Grotesk'] text-[14px] text-[#525552]">
            Please try again.
          </p>
        }
      >
        <AuthErrorMessage searchParams={searchParams} />
      </Suspense>
      <Link href="/sign-in" className="fo-button fo-button--primary mt-5">
        Return to Sign In
      </Link>
    </div>
  );
}