import { prisma } from "@/lib/db/prisma";

export type WorkspaceTree = Awaited<ReturnType<typeof getWorkspaceTree>>;

/** Full Semester > Course > Notebook > Topic tree for the sidebar and pickers. */
export async function getWorkspaceTree(userId: string) {
  return prisma.semester.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      courses: {
        orderBy: { createdAt: "asc" },
        include: {
          notebooks: {
            orderBy: { createdAt: "asc" },
            include: {
              topics: {
                orderBy: { createdAt: "asc" },
              },
            },
          },
        },
      },
    },
  });
}
