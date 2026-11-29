import { LoginClient } from "@/components/landing/LoginClient";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [params, existingUser] = await Promise.all([
    searchParams,
    getSessionUser().catch(() => null),
  ]);

  const rawNext = typeof params.next === "string" ? params.next : "/dashboard";
  const nextPath =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/dashboard";

  return <LoginClient nextPath={nextPath} existingUser={existingUser} />;
}
