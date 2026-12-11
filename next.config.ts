import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Envoi de pièces jointes : 10 Mo par fichier, 25 Mo par envoi (voir src/lib/storage.ts).
      bodySizeLimit: "26mb",
    },
    // Le middleware (authentification) lit aussi le corps des requêtes : même limite.
    middlewareClientMaxBodySize: "26mb",
  },
};

export default nextConfig;
