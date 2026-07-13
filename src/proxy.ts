import NextAuth from "next-auth";

import { authConfig } from "@/lib/auth/auth.config";

export const { auth: proxy } = NextAuth(authConfig);

export default proxy;

export const config = {
  matcher: ["/app/:path*"],
};
