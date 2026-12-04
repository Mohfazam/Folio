import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { verifyFounderSession } from "@/lib/auth/session";
import { AdminShell } from "@/components/admin-shell";

export async function FounderGuard({
  sectionTitle,
  redirectPath,
  children,
}: {
  sectionTitle: string;
  redirectPath: string;
  children: ReactNode;
}) {
  const session = await verifyFounderSession();

  if (!session.ok) {
    if (session.reason === "unauthorized") {
      redirect("/unauthorized");
    }
    const target = redirectPath === "/" ? "/sign-in" : `/sign-in?redirect=${encodeURIComponent(redirectPath)}`;
    redirect(target);
  }

  return (
    <AdminShell
      founderEmail={session.email}
      founderName={session.displayName}
      sectionTitle={sectionTitle}
    >
      {children}
    </AdminShell>
  );
}
