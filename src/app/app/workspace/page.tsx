import { auth } from "@/lib/auth/auth";
import { getWorkspaceTree } from "@/lib/workspace/queries";
import { WorkspaceTreeView } from "@/components/workspace/workspace-tree";

export default async function WorkspacePage() {
  const session = await auth();
  const tree = await getWorkspaceTree(session!.user.id);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Workspace</h1>
        <p className="text-muted-foreground text-sm">
          Organize your studying into semesters, courses, notebooks, and
          topics. Upload material to a topic to ground the tutor in it.
        </p>
      </div>
      <WorkspaceTreeView tree={tree} />
    </div>
  );
}
