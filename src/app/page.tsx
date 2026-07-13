import Link from "next/link";
import {
  BookOpenCheck,
  Brain,
  GraduationCap,
  Layers,
  MessagesSquare,
  ShieldCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { auth } from "@/lib/auth/auth";

const FEATURES = [
  {
    icon: MessagesSquare,
    title: "A tutor, not an answer key",
    description:
      "Socratic questioning, hints before solutions, and difficulty that adapts to you — every conversation teaches instead of just answering.",
  },
  {
    icon: Layers,
    title: "Upload anything, cited answers",
    description:
      "PDFs, slides, handwriting, code, and lecture transcripts become a searchable knowledge base with real citations back to your source material.",
  },
  {
    icon: Brain,
    title: "Remembers how you learn",
    description:
      "Weak topics, mastery scores, and your preferred explanations persist across every session so studying compounds instead of resetting.",
  },
  {
    icon: ShieldCheck,
    title: "Your keys, your models, your data",
    description:
      "Bring your own API keys for OpenAI, Claude, Gemini, and more — or run entirely free on local models with Ollama. Nothing is locked in.",
  },
];

export default async function Home() {
  const session = await auth();

  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2 font-semibold">
          <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg">
            <GraduationCap className="size-5" />
          </span>
          Athena
        </div>
        <nav className="flex items-center gap-2">
          {session?.user ? (
            <Button asChild>
              <Link href="/app">Go to app</Link>
            </Button>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/signup">Get started free</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-24 px-6 pb-24">
        <section className="flex flex-col items-center gap-6 pt-16 text-center">
          <div className="border-border bg-secondary/50 text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium">
            <BookOpenCheck className="size-3.5" />
            Your private AI professor, study coach & second brain
          </div>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Study with an AI that teaches you, not one that just answers.
          </h1>
          <p className="text-muted-foreground max-w-xl text-lg text-balance">
            Upload your course material, chat with a Socratic tutor grounded
            in your own documents, and let Athena track what you actually
            know. Free with local models, or bring the API keys you already
            pay for.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" asChild>
              <Link href="/signup">Start studying free</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">I have an account</Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map((feature) => (
            <Card key={feature.title}>
              <CardHeader>
                <div className="bg-primary/10 text-primary mb-2 flex size-10 items-center justify-center rounded-lg">
                  <feature.icon className="size-5" />
                </div>
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription>{feature.description}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          ))}
        </section>
      </main>

      <footer className="border-border text-muted-foreground border-t px-6 py-8 text-center text-sm">
        Built for students who want to actually learn.
      </footer>
    </div>
  );
}
