import { redirect } from "next/navigation";
import { AdminPageHeading } from "@/components/admin-data-ui";
import { FounderGuard } from "@/components/founder-guard";
import { verifyFounderSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await verifyFounderSession();
  if (!session.ok) {
    redirect(session.reason === "unauthorized" ? "/unauthorized" : "/sign-in?redirect=%2Faccount");
  }

  return (
    <FounderGuard sectionTitle="My Account" redirectPath="/account">
      <div className="space-y-5">
        <AdminPageHeading
          title="Admin account"
          description="Identity details for the founder account currently signed in to this console."
        />
        <section className="max-w-2xl rounded-[10px] border border-[#ECEBE5] bg-white p-5">
          <dl className="divide-y divide-[#F2F1EB]">
            <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
              <dt className="font-sans text-[12px] font-semibold text-[#747878]">Name</dt>
              <dd className="font-sans text-[13px] text-[#1B1C18]">
                {session.displayName || "Not provided by sign-in"}
              </dd>
            </div>
            <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
              <dt className="font-sans text-[12px] font-semibold text-[#747878]">Email</dt>
              <dd className="font-sans text-[13px] text-[#1B1C18]">{session.email}</dd>
            </div>
            <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
              <dt className="font-sans text-[12px] font-semibold text-[#747878]">Access</dt>
              <dd className="font-sans text-[13px] text-[#1B1C18]">Founder administrator</dd>
            </div>
          </dl>
          <p className="mt-4 rounded-[8px] bg-[#FAF9F5] p-3 font-sans text-[12px] leading-5 text-[#747878]">
            Admin access is controlled by the founder allowlist. Sign-in credentials are managed by the configured authentication provider.
          </p>
        </section>
      </div>
    </FounderGuard>
  );
}
