import Link from "next/link";
import { redirect } from "next/navigation";
import { MessagesSquare, Plus } from "lucide-react";

import { auth } from "@/lib/auth/auth";
import { listConversations } from "@/lib/tutor/conversations";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function AppHomePage({
  searchParams,
}: {
  searchParams: Promise<{ topicId?: string }>;
}) {
  const { topicId } = await searchParams;
  if (topicId) {
    redirect(`/app/chat/new?topicId=${topicId}`);
  }

  const session = await auth();
  const conversations = await listConversations(session!.user.id);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Tutor</h1>
          <p className="text-muted-foreground text-sm">
            Pick up a conversation or start a new one.
          </p>
        </div>
        <Button asChild className="self-start sm:self-auto">
          <Link href="/app/chat/new">
            <Plus /> New chat
          </Link>
        </Button>
      </div>

      {conversations.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-full">
              <MessagesSquare className="size-6" />
            </span>
            <p className="text-muted-foreground max-w-sm text-sm">
              No conversations yet. Start one and Athena will teach you
              through whatever you&apos;re working on.
            </p>
            <Button asChild>
              <Link href="/app/chat/new">
                <Plus /> Start studying
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {conversations.map((conversation) => (
            <Link key={conversation.id} href={`/app/chat/${conversation.id}`}>
              <Card className="hover:bg-accent/50 transition-colors">
                <CardContent className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium">{conversation.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {conversation.topic?.name ?? "General"} ·{" "}
                      {conversation.updatedAt.toLocaleDateString()}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
