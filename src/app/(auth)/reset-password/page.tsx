import Link from "next/link";
import { AuthCard } from "@/features/auth/components/auth-card";
import { NewPasswordForm } from "@/features/auth/components/new-password-form";
import { RequestResetForm } from "@/features/auth/components/request-reset-form";

// Reset is password-only on purpose (Google accounts have no password to reset), but there is
// always a way back to the sign-in page, where Google sign-in lives.
const backToSignIn = (
  <Link href="/sign-in" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
    Back to sign in
  </Link>
);

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  if (typeof token === "string" && !error) {
    return (
      <AuthCard title="Set a new password" subtitle="At least 10 characters." footer={backToSignIn}>
        <NewPasswordForm token={token} />
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Reset password" subtitle={error ? "That link has expired. Ask for a new one." : "We will email you a link."}
      footer={backToSignIn}>
      <RequestResetForm />
    </AuthCard>
  );
}
