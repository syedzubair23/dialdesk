import { Separator } from "@/components/ui/separator";
import { AuthCard } from "@/features/auth/components/auth-card";
import { GoogleButton } from "@/features/auth/components/google-button";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { authErrorMessage } from "@/features/auth/messages";
import { googleEnabled } from "@/lib/google";

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { error } = await searchParams;
  const initialError = typeof error === "string" ? authErrorMessage(error) : null;
  return (
    <AuthCard title="Sign in" subtitle="Only invited accounts can sign in.">
      {googleEnabled() && (
        <>
          <GoogleButton />
          <div className="flex items-center gap-3 text-subtle-foreground">
            <Separator className="flex-1" /> or <Separator className="flex-1" />
          </div>
        </>
      )}
      <SignInForm initialError={initialError} />
    </AuthCard>
  );
}
