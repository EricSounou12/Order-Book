import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MessagesSquare } from "lucide-react";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { startConversationAction } from "@/lib/tutor/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DocumentUpload } from "@/components/workspace/document-upload";
import { DocumentList } from "@/components/workspace/document-list";

export default async function TopicPage({
  params,
}: {
  params: Promise<{ topicId: string }>;
}) {
  const { topicId } = await params;
  const session = await auth();
  const userId = session!.user.id;

  const topic = await prisma.topic.findFirst({
    where: { id: topicId, notebook: { course: { semester: { userId } } } },
    include: {
      notebook: { include: { course: { include: { semester: true } } } },
      documents: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!topic) notFound();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
          <Link href="/app/workspace">
            <ArrowLeft className="size-4" /> Workspace
          </Link>
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-muted-foreground text-xs">
              {topic.notebook.course.semester.name} / {topic.notebook.course.name} /{" "}
              {topic.notebook.name}
            </p>
            <h1 className="text-2xl font-semibold">{topic.name}</h1>
          </div>
          <form
            action={startConversationAction.bind(null, topic.id)}
            className="self-start sm:self-auto"
          >
            <Button type="submit">
              <MessagesSquare /> Study this topic
            </Button>
          </form>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add material</CardTitle>
        </CardHeader>
        <CardContent>
          <DocumentUpload topicId={topic.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sources ({topic.documents.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <DocumentList documents={topic.documents} />
        </CardContent>
      </Card>
    </div>
  );
}
