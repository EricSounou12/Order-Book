import Link from "next/link";
import { GraduationCap } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-noise text-muted-foreground/[0.06] relative flex min-h-svh flex-col items-center justify-center gap-8 p-6">
      <Link
        href="/"
        className="text-foreground flex items-center gap-2 text-lg font-semibold"
      >
        <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg">
          <GraduationCap className="size-5" />
        </span>
        Athena
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
