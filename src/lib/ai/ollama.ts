const DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434";

export function getOllamaBaseUrl(): string {
  return process.env.OLLAMA_BASE_URL || DEFAULT_OLLAMA_URL;
}

export type OllamaModel = {
  name: string;
  size: number;
  parameterSize?: string;
};

/** Pings the local Ollama daemon; returns null if it isn't running. */
export async function listInstalledOllamaModels(): Promise<OllamaModel[] | null> {
  try {
    const res = await fetch(`${getOllamaBaseUrl()}/api/tags`, {
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      models?: { name: string; size: number; details?: { parameter_size?: string } }[];
    };

    return (data.models ?? []).map((m) => ({
      name: m.name,
      size: m.size,
      parameterSize: m.details?.parameter_size,
    }));
  } catch {
    return null;
  }
}

export async function isOllamaRunning(): Promise<boolean> {
  const models = await listInstalledOllamaModels();
  return models !== null;
}
