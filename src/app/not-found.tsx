import Link from "next/link";
import { GraduationCap } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-full">
        <GraduationCap className="size-6" />
      </span>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground max-w-sm text-sm">
        This page doesn&apos;t exist — it may have been deleted, or the link is
        wrong.
      </p>
      <Button asChild>
        <Link href="/app">Back to Athena</Link>
      </Button>
    </div>
  );
}
