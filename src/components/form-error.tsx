import { Alert, AlertDescription } from "@/components/ui/alert";

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Alert variant="destructive" className="border-destructive/30 bg-destructive-tint">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
