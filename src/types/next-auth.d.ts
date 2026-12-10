import type { DefaultSession } from "next-auth";

type AppRole = "ADMIN" | "MANAGER" | "MEMBER";

declare module "next-auth" {
  interface User {
    orgId: string;
    role: AppRole;
    jobTitle: string | null;
  }
  interface Session {
    user: {
      id: string;
      orgId: string;
      role: AppRole;
      jobTitle: string | null;
    } & DefaultSession["user"];
  }
}
