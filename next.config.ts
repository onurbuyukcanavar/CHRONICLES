import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  // Masaüstü paketi (npm run package:win) bağımsız sunucu çıktısı kullanır; geliştirme ve `next start` etkilenmez.
  ...(process.env.CHRONICLES_STANDALONE === "1" ? { output: "standalone" as const } : {}),
};

export default nextConfig;
