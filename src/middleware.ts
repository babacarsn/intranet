import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

export default NextAuth(authConfig).auth;

export const config = {
  // Tout est protégé sauf les fichiers statiques et l'API d'authentification.
  matcher: ["/((?!api/auth|_next/static|_next/image|images|favicon.ico).*)"],
};
