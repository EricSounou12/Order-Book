"use client";

import { useState, useTransition } from "react";
import type { AiProvider, AiTask } from "@prisma/client";
import { Loader2, RotateCcw, Save, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  PROVIDER_LIST,
  TASK_LABELS,
  getProvider,
} from "@/lib/ai/registry";
import { clearModelPreferenceAction, setModelPreferenceAction } from "@/lib/ai/actions";

type Preference = { task: AiTask; provider: AiProvider; model: string };

export function ModelRoutingSection({
  availableProviderIds,
  preferences,
}: {
  availableProviderIds: AiProvider[];
  preferences: Preference[];
}) {
  const tasks = Object.keys(TASK_LABELS) as AiTask[];
  const availableProviders = PROVIDER_LIST.filter((p) =>
    availableProviderIds.includes(p.id),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <SlidersHorizontal className="size-4" /> Model routing
        </CardTitle>
        <CardDescription>
          Pick which provider and model handles each kind of task — a cheap
          model for flashcards, Claude for reasoning, local Ollama for
          everything when you&apos;re offline.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col divide-y">
        {tasks.map((task) => (
          <TaskRow
            key={task}
            task={task}
            providers={
              task === "EMBEDDING"
                ? availableProviders.filter((p) => p.supportsEmbeddings)
                : availableProviders
            }
            current={preferences.find((p) => p.task === task)}
          />
        ))}
      </CardContent>
    </Card>
  );
}

function TaskRow({
  task,
  providers,
  current,
}: {
  task: AiTask;
  providers: (typeof PROVIDER_LIST)[number][];
  current?: Preference;
}) {
  const [provider, setProvider] = useState<AiProvider | "">(current?.provider ?? "");
  const [model, setModel] = useState(current?.model ?? "");
  const [pending, startTransition] = useTransition();

  const providerInfo = provider ? getProvider(provider) : undefined;
  const modelOptions = providerInfo
    ? task === "EMBEDDING"
      ? providerInfo.embeddingModel
        ? [{ id: providerInfo.embeddingModel, label: providerInfo.embeddingModel }]
        : []
      : providerInfo.chatModels
    : [];

  const dirty = provider !== (current?.provider ?? "") || model !== (current?.model ?? "");

  function save() {
    if (!provider || !model) return;
    const formData = new FormData();
    formData.set("task", task);
    formData.set("provider", provider);
    formData.set("model", model);
    startTransition(async () => {
      try {
        await setModelPreferenceAction(formData);
        toast.success(`${TASK_LABELS[task]} → ${model}`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to save");
      }
    });
  }

  function reset() {
    startTransition(async () => {
      await clearModelPreferenceAction(task);
      setProvider("");
      setModel("");
      toast.success(`${TASK_LABELS[task]} reset to Auto`);
    });
  }

  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <span className="w-48 shrink-0 text-sm font-medium">{TASK_LABELS[task]}</span>

      <div className="flex flex-1 items-center gap-2">
        <Select
          value={provider}
          onValueChange={(v) => {
            setProvider(v as AiProvider);
            setModel("");
          }}
        >
          <SelectTrigger className="w-40" size="sm">
            <SelectValue placeholder="Auto" />
          </SelectTrigger>
          <SelectContent>
            {providers.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={model} onValueChange={setModel} disabled={!provider}>
          <SelectTrigger className="w-56" size="sm">
            <SelectValue placeholder="Model" />
          </SelectTrigger>
          <SelectContent>
            {modelOptions.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          size="icon"
          variant="ghost"
          className="size-8"
          disabled={!dirty || pending || !provider || !model}
          onClick={save}
          aria-label="Save"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
        </Button>
        {current && (
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            onClick={reset}
            disabled={pending}
            aria-label="Reset to auto"
          >
            <RotateCcw className="size-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
