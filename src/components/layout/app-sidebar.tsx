"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FolderKanban,
  GraduationCap,
  MessagesSquare,
  Plus,
  Settings,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { startConversationAction } from "@/lib/tutor/actions";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { WorkspaceTree } from "@/lib/workspace/queries";

const NAV = [
  { href: "/app", label: "Tutor", icon: MessagesSquare },
  { href: "/app/workspace", label: "Workspace", icon: FolderKanban },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function SidebarContent({
  tree,
  onNavigate,
}: {
  tree: WorkspaceTree;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 py-4 font-semibold">
        <span className="bg-sidebar-primary text-sidebar-primary-foreground flex size-7 items-center justify-center rounded-lg">
          <GraduationCap className="size-4" />
        </span>
        Athena
      </div>

      <nav className="flex flex-col gap-1 px-2">
        {NAV.map((item) => {
          const active =
            item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 flex items-center justify-between px-4">
        <span className="text-sidebar-foreground/60 text-xs font-semibold tracking-wide uppercase">
          Workspace
        </span>
        <Button asChild variant="ghost" size="icon" className="size-6">
          <Link href="/app/workspace" onClick={onNavigate}>
            <Plus className="size-3.5" />
          </Link>
        </Button>
      </div>

      <ScrollArea className="flex-1 px-2 py-2">
        {tree.length === 0 ? (
          <p className="text-sidebar-foreground/50 px-3 py-2 text-xs">
            No semesters yet. Add one in Workspace.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {tree.map((semester) => (
              <details key={semester.id} className="group" open>
                <summary className="hover:bg-sidebar-accent flex cursor-pointer list-none items-center rounded-md px-3 py-1.5 text-sm font-medium">
                  {semester.name}
                </summary>
                <div className="ml-3 flex flex-col gap-0.5 border-l pl-2">
                  {semester.courses.map((course) => (
                    <details key={course.id} className="group">
                      <summary className="hover:bg-sidebar-accent flex cursor-pointer list-none items-center rounded-md px-2 py-1 text-sm">
                        {course.name}
                      </summary>
                      <div className="ml-3 flex flex-col gap-0.5 border-l pl-2">
                        {course.notebooks.map((notebook) => (
                          <details key={notebook.id} className="group">
                            <summary className="hover:bg-sidebar-accent text-sidebar-foreground/80 flex cursor-pointer list-none items-center rounded-md px-2 py-1 text-xs">
                              {notebook.name}
                            </summary>
                            <div className="ml-3 flex flex-col gap-0.5 border-l pl-2">
                              {notebook.topics.map((topic) => (
                                <form
                                  key={topic.id}
                                  action={startConversationAction.bind(null, topic.id)}
                                  className="flex"
                                >
                                  <button
                                    type="submit"
                                    onClick={onNavigate}
                                    className="hover:bg-sidebar-accent text-sidebar-foreground/70 w-full cursor-pointer rounded-md px-2 py-1 text-left text-xs"
                                  >
                                    {topic.name}
                                  </button>
                                </form>
                              ))}
                            </div>
                          </details>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </details>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

export function AppSidebar({ tree }: { tree: WorkspaceTree }) {
  return (
    <aside className="bg-sidebar text-sidebar-foreground border-sidebar-border hidden h-full w-64 shrink-0 flex-col border-r md:flex">
      <SidebarContent tree={tree} />
    </aside>
  );
}
