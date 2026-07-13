import { NextResponse } from "next/server";

import { listInstalledOllamaModels } from "@/lib/ai/ollama";

export async function GET() {
  const models = await listInstalledOllamaModels();
  return NextResponse.json({
    running: models !== null,
    models: models ?? [],
  });
}
