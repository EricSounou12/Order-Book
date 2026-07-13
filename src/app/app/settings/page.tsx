import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { listApiKeys } from "@/lib/ai/api-keys";
import { listInstalledOllamaModels } from "@/lib/ai/ollama";
import { ApiKeysSection } from "@/components/settings/api-keys-section";
import { ModelRoutingSection } from "@/components/settings/model-routing-section";
import { LocalModeSection } from "@/components/settings/local-mode-section";

export default async function SettingsPage() {
  const session = await auth();
  const userId = session!.user.id;

  const [apiKeys, preferences, ollamaModels] = await Promise.all([
    listApiKeys(userId),
    prisma.modelTaskPreference.findMany({ where: { userId } }),
    listInstalledOllamaModels(),
  ]);

  const availableProviderIds = [
    ...new Set([...apiKeys.map((k) => k.provider), "OLLAMA" as const]),
  ];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-muted-foreground text-sm">
          Manage providers, models, and how Athena runs.
        </p>
      </div>

      <ApiKeysSection apiKeys={apiKeys} />
      <ModelRoutingSection
        availableProviderIds={availableProviderIds}
        preferences={preferences}
      />
      <LocalModeSection
        initialRunning={ollamaModels !== null}
        initialModels={ollamaModels ?? []}
      />
    </div>
  );
}
