import type { NextConfig } from "next";

/**
 * Exportação estática: `npm run build` gera a pasta `out/`, que o Apache
 * serve como arquivos comuns (sem Node no servidor). Os dados virão do motor
 * pelo proxy /motor/ do próprio Apache, como nos painéis.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
