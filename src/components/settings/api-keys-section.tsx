"use client";

import { useRef, useState, useTransition } from "react";
import { ExternalLink, KeyRound, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import type { AiProvider } from "@prisma/client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DeleteIconButton } from "@/components/workspace/delete-icon-button";
import { addApiKeyAction, deleteApiKeyAction } from "@/lib/ai/actions";
import { PROVIDER_LIST } from "@/lib/ai/registry";
import type { ApiKeySummary } from "@/lib/ai/api-keys";

const REMOTE_PROVIDERS = PROVIDER_LIST.filter((p) => p.requiresApiKey);

export function ApiKeysSection({ apiKeys }: { apiKeys: ApiKeySummary[] }) {
  const [provider, setProvider] = useState<AiProvider>(REMOTE_PROVIDERS[0].id);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const providerInfo = REMOTE_PROVIDERS.find((p) => p.id === provider)!;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="size-4" /> API keys
        </CardTitle>
        <CardDescription>
          Stored encrypted at rest (AES-256-GCM). Add a key for any provider
          you already pay for — Athena works fully free without one.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <form
          ref={formRef}
          action={(formData) => {
            startTransition(async () => {
              try {
                await addApiKeyAction(formData);
                formRef.current?.reset();
                toast.success(`${providerInfo.label} key saved`);
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Failed to save key");
              }
            });
          }}
          className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end"
        >
          <div className="flex flex-col gap-1.5">
            <Label>Provider</Label>
            <Select
              value={provider}
              onValueChange={(v) => setProvider(v as AiProvider)}
              name="provider"
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REMOTE_PROVIDERS.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="apiKey">API key</Label>
            <Input
              id="apiKey"
              name="apiKey"
              type="password"
              placeholder="sk-..."
              required
              minLength={8}
            />
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Plus />}
            Add
          </Button>
          {providerInfo.apiKeyUrl && (
            <a
              href={providerInfo.apiKeyUrl}
              target="_blank"
              rel="noreferrer"
              className="text-muted-foreground col-span-full flex items-center gap-1 text-xs hover:underline"
            >
              Get a {providerInfo.label} key <ExternalLink className="size-3" />
            </a>
          )}
        </form>

        <div className="flex flex-col gap-2">
          {apiKeys.length === 0 ? (
            <p className="text-muted-foreground text-sm">No keys added yet.</p>
          ) : (
            apiKeys.map((key) => {
              const info = PROVIDER_LIST.find((p) => p.id === key.provider);
              return (
                <div
                  key={key.id}
                  className="border-border flex items-center justify-between rounded-lg border px-3 py-2"
                >
                  <div className="flex items-center gap-2 text-sm">
                    <Badge variant="secondary">{info?.label ?? key.provider}</Badge>
                    <span className="text-muted-foreground font-mono text-xs">
                      •••• {key.lastFour}
                    </span>
                  </div>
                  <DeleteIconButton action={deleteApiKeyAction} id={key.id} label={info?.label ?? key.provider} />
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
