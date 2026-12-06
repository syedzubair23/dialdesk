import { requireUser } from "@/lib/guard";
import { hasPassword } from "@/features/profile/queries";
import { NameForm } from "@/features/profile/components/name-form";
import { PasswordForm } from "@/features/profile/components/password-form";
import { GooglePassword } from "@/features/profile/components/google-password";
import { TruncatedText } from "@/components/truncated-text";

export default async function ProfilePage() {
  const user = await requireUser();
  const withPassword = await hasPassword(user.id);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Profile</h1>
      <div>
        <p className="text-sm text-muted-foreground">Email</p>
        <TruncatedText text={user.email} className="font-medium" />
      </div>
      <NameForm name={user.name} />
      {withPassword ? <PasswordForm /> : <GooglePassword email={user.email} />}
    </div>
  );
}
