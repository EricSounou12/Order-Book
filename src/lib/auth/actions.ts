"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { z } from "zod";

import { signIn } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";

const signUpSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  /**
   * Submitted (non-secret) field values, echoed back on failure. React resets
   * uncontrolled form inputs after a server action, so without these the user
   * would have to retype everything after one validation error.
   */
  values?: Record<string, string>;
};

export async function signUpAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
  };

  const parsed = signUpSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors, values };
  }

  const { name, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "An account with that email already exists.", values };
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      memory: { create: {} },
    },
  });

  await signIn("credentials", {
    email,
    password,
    redirectTo: "/app",
  });

  return {};
}

/**
 * Middleware-set callbackUrl values are absolute; reduce anything we get to a
 * same-app path (never a foreign origin or protocol-relative URL).
 */
function safeRedirectTarget(raw: FormDataEntryValue | null): string {
  if (typeof raw !== "string" || raw.length === 0) return "/app";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const url = new URL(raw);
    return url.pathname + url.search;
  } catch {
    return "/app";
  }
}

export async function signInAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: safeRedirectTarget(formData.get("redirectTo")),
    });
    return {};
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        error: "Invalid email or password.",
        values: { email: String(formData.get("email") ?? "") },
      };
    }
    throw error;
  }
}
