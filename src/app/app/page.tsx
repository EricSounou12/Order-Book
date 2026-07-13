import Link from "next/link";
import { MessagesSquare, Plus } from "lucide-react";

import { auth } from "@/lib/auth/auth";
import { listConversations } from "@/lib/tutor/conversations";
import { startConversationAction } from "@/lib/tutor/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function AppHomePage() {
  const session = await auth();
  const conversations = await listConversations(session!.user.id);
  const startGeneralConversation = startConversationAction.bind(null, null);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Tutor</h1>
          <p className="text-muted-foreground text-sm">
            Pick up a conversation or start a new one.
          </p>
        </div>
        <form action={startGeneralConversation} className="self-start sm:self-auto">
          <Button type="submit">
            <Plus /> New chat
          </Button>
        </form>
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
            <form action={startGeneralConversation}>
              <Button type="submit">
                <Plus /> Start studying
              </Button>
            </form>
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
