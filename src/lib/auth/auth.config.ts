import type { NextAuthConfig } from "next-auth";

/**
 * Split out from auth.ts because middleware (edge runtime) can't load the
 * Prisma/bcrypt-dependent Credentials provider. Only the pieces middleware
 * needs (pages, authorized callback) live here.
 */
export const authConfig = {
  // Self-hosted deployment: the Host header comes from our own server /
  // reverse proxy. Without this, Auth.js rejects every request outside of
  // Vercel with UntrustedHost and sign-in is entirely broken in production.
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const isOnApp = request.nextUrl.pathname.startsWith("/app");
      if (isOnApp) return isLoggedIn;
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
