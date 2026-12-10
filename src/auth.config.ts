// Configuration Auth.js compatible Edge (utilisée par le middleware).
// Pas d'accès base de données ici : la vérification du mot de passe est dans auth.ts.
import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  pages: { signIn: "/connexion" },
  session: { strategy: "jwt" },
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const isLoginPage = request.nextUrl.pathname.startsWith("/connexion");
      if (isLoginPage) {
        if (isLoggedIn) return Response.redirect(new URL("/", request.nextUrl));
        return true;
      }
      return isLoggedIn; // false → redirection vers /connexion
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.orgId = user.orgId;
        token.role = user.role;
        token.jobTitle = user.jobTitle;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.orgId = token.orgId as string;
      session.user.role = token.role as "ADMIN" | "MANAGER" | "MEMBER";
      session.user.jobTitle = (token.jobTitle as string | null) ?? null;
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
