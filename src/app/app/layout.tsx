import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/auth";
import { getWorkspaceTree } from "@/lib/workspace/queries";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { MobileSidebar } from "@/components/layout/mobile-sidebar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const tree = await getWorkspaceTree(session.user.id);

  return (
    <div className="flex h-svh">
      <AppSidebar tree={tree} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4">
          <MobileSidebar tree={tree} />
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <UserMenu name={session.user.name ?? null} email={session.user.email ?? ""} />
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
