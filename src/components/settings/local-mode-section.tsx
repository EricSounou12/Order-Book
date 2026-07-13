"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Cpu, RefreshCw, XCircle } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { OllamaModel } from "@/lib/ai/ollama";

export function LocalModeSection({
  initialRunning,
  initialModels,
}: {
  initialRunning: boolean;
  initialModels: OllamaModel[];
}) {
  const [running, setRunning] = useState(initialRunning);
  const [models, setModels] = useState(initialModels);
  const [pending, startTransition] = useTransition();

  function refresh() {
    startTransition(async () => {
      const res = await fetch("/api/ollama/status", { cache: "no-store" });
      const data = await res.json();
      setRunning(data.running);
      setModels(data.models);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Cpu className="size-4" /> Free / local mode
        </CardTitle>
        <CardDescription>
          Athena works fully free with no API keys by running open models
          through Ollama on your machine.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm">
            {running ? (
              <>
                <CheckCircle2 className="text-success size-4" />
                Ollama is running
              </>
            ) : (
              <>
                <XCircle className="text-destructive size-4" />
                Ollama not detected
              </>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={refresh} disabled={pending}>
            <RefreshCw className={pending ? "animate-spin" : ""} /> Re-check
          </Button>
        </div>

        {running ? (
          models.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {models.map((m) => (
                <Badge key={m.name} variant="secondary">
                  {m.name}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              Ollama is running but has no models installed yet. Try:{" "}
              <code className="bg-muted rounded px-1 py-0.5 text-xs">ollama pull llama3.1</code>
            </p>
          )
        ) : (
          <div className="text-muted-foreground flex flex-col gap-2 text-sm">
            <p>To enable free mode:</p>
            <ol className="list-inside list-decimal space-y-1">
              <li>
                Install{" "}
                <a
                  href="https://ollama.com/download"
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground underline underline-offset-4"
                >
                  Ollama
                </a>
              </li>
              <li>
                Run <code className="bg-muted rounded px-1 py-0.5 text-xs">ollama pull llama3.1</code>
              </li>
              <li>Come back and click Re-check</li>
            </ol>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
