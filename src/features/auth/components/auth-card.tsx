import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/logo-mark";

type Props = { title: string; subtitle?: string; footer?: React.ReactNode; children: React.ReactNode };

export function AuthCard({ title, subtitle, footer, children }: Props) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="w-full max-w-[360px]">
        <CardHeader>
          <div className="mb-4"><Logo size={24} /></div>
          <CardTitle role="heading" aria-level={1} className="text-xl font-semibold tracking-tight">{title}</CardTitle>
          {subtitle && <CardDescription>{subtitle}</CardDescription>}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">{children}</CardContent>
        {footer && <CardFooter className="justify-center text-sm">{footer}</CardFooter>}
      </Card>
    </main>
  );
}
