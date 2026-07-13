"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Link2, Loader2, Type, Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";

export function DocumentUpload({ topicId }: { topicId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  async function submit(formData: FormData) {
    formData.set("topicId", topicId);
    const res = await fetch("/api/documents", { method: "POST", body: formData });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || "Upload failed");
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    startTransition(async () => {
      try {
        for (const file of Array.from(files)) {
          const formData = new FormData();
          formData.set("file", file);
          await submit(formData);
        }
        toast.success(`Uploading ${files.length} file(s) — indexing in the background.`);
        router.refresh();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Upload failed");
      }
    });
  }

  return (
    <Tabs defaultValue="file">
      <TabsList>
        <TabsTrigger value="file">
          <Upload className="size-3.5" /> File
        </TabsTrigger>
        <TabsTrigger value="camera">
          <Camera className="size-3.5" /> Camera
        </TabsTrigger>
        <TabsTrigger value="url">
          <Link2 className="size-3.5" /> URL
        </TabsTrigger>
        <TabsTrigger value="text">
          <Type className="size-3.5" /> Paste text
        </TabsTrigger>
      </TabsList>

      <TabsContent value="file" className="mt-3">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
            dragOver ? "border-primary bg-primary/5" : "border-border"
          }`}
        >
          {pending ? (
            <Loader2 className="text-muted-foreground size-6 animate-spin" />
          ) : (
            <Upload className="text-muted-foreground size-6" />
          )}
          <p className="text-sm font-medium">Drop files here or click to browse</p>
          <p className="text-muted-foreground text-xs">
            PDF, DOCX, PPTX, images, code, text, markdown, CSV — 25MB max
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
      </TabsContent>

      <TabsContent value="camera" className="mt-3">
        <div
          onClick={() => cameraInputRef.current?.click()}
          className="border-border flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors hover:border-primary hover:bg-primary/5"
        >
          {pending ? (
            <Loader2 className="text-muted-foreground size-6 animate-spin" />
          ) : (
            <Camera className="text-muted-foreground size-6" />
          )}
          <p className="text-sm font-medium">Take a photo of handwritten or printed text</p>
          <p className="text-muted-foreground text-xs">
            Notes, textbook pages, whiteboards — text is extracted automatically (OCR)
          </p>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
      </TabsContent>

      <TabsContent value="url" className="mt-3">
        <form
          action={(formData) => {
            startTransition(async () => {
              try {
                await submit(formData);
                toast.success("Fetching and indexing the page.");
                router.refresh();
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Failed to add URL");
              }
            });
          }}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="url">Web page or YouTube URL</Label>
            <Input id="url" name="url" type="url" required placeholder="https://..." />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="url-title">Title (optional)</Label>
            <Input id="url-title" name="title" placeholder="Lecture 3 slides" />
          </div>
          <Button type="submit" disabled={pending} className="self-start">
            {pending && <Loader2 className="animate-spin" />}
            Add source
          </Button>
        </form>
      </TabsContent>

      <TabsContent value="text" className="mt-3">
        <form
          action={(formData) => {
            startTransition(async () => {
              try {
                await submit(formData);
                toast.success("Indexing pasted text.");
                router.refresh();
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Failed to add text");
              }
            });
          }}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="text-title">Title</Label>
            <Input id="text-title" name="title" placeholder="Lecture transcript" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="text">Content</Label>
            <Textarea
              id="text"
              name="text"
              required
              rows={6}
              placeholder="Paste a transcript, your notes, or any text..."
            />
          </div>
          <Button type="submit" disabled={pending} className="self-start">
            {pending && <Loader2 className="animate-spin" />}
            Add source
          </Button>
        </form>
      </TabsContent>
    </Tabs>
  );
}
