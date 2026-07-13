"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Document } from "@prisma/client";
import { AlertCircle, FileText, Loader2, RotateCw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeleteIconButton } from "@/components/workspace/delete-icon-button";
import { deleteDocumentAction, retryIngestionAction } from "@/lib/rag/actions";

const STATUS_LABEL: Record<Document["status"], string> = {
  PENDING: "Queued",
  EXTRACTING: "Extracting text",
  CHUNKING: "Chunking",
  EMBEDDING: "Embedding",
  READY: "Ready",
  FAILED: "Failed",
};

export function DocumentList({ documents }: { documents: Document[] }) {
  const router = useRouter();
  const isProcessing = documents.some((d) => !["READY", "FAILED"].includes(d.status));

  useEffect(() => {
    if (!isProcessing) return;
    const interval = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(interval);
  }, [isProcessing, router]);

  if (documents.length === 0) {
    return (
      <p className="text-muted-foreground py-6 text-center text-sm">
        No sources yet. Upload material above to ground the tutor in it.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {documents.map((doc) => (
        <div
          key={doc.id}
          className="border-border flex items-center gap-3 rounded-lg border p-3"
        >
          <FileText className="text-muted-foreground size-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{doc.title}</p>
            {doc.status === "FAILED" && doc.errorMessage && (
              <p className="text-destructive flex items-center gap-1 text-xs">
                <AlertCircle className="size-3" /> {doc.errorMessage}
              </p>
            )}
          </div>
          <StatusBadge status={doc.status} />
          {doc.status === "FAILED" && <RetryButton documentId={doc.id} />}
          <DeleteIconButton action={deleteDocumentAction} id={doc.id} label={doc.title} />
        </div>
      ))}
    </div>
  );
}

function RetryButton({ documentId }: { documentId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-6"
      aria-label="Retry"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            await retryIngestionAction(documentId);
            router.refresh();
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to retry");
          }
        })
      }
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <RotateCw className="size-3.5" />
      )}
    </Button>
  );
}

function StatusBadge({ status }: { status: Document["status"] }) {
  if (status === "READY") return <Badge variant="success">Ready</Badge>;
  if (status === "FAILED") return <Badge variant="destructive">Failed</Badge>;
  return (
    <Badge variant="secondary" className="gap-1">
      <Loader2 className="size-3 animate-spin" />
      {STATUS_LABEL[status]}
    </Badge>
  );
}
