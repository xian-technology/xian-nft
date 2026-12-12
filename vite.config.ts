import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { previewRpcProxy } from "./scripts/preview-rpc.ts";

export default defineConfig(({ mode }) => {
  const previewRpc = loadEnv(mode, process.cwd(), "XIAN_NFT_PREVIEW_").XIAN_NFT_PREVIEW_RPC_URL?.trim();
  return {
    plugins: [react(), tailwindcss(), previewRpc ? previewRpcProxy(previewRpc) : undefined],
    define: { "import.meta.env.VITE_XIAN_PREVIEW_RPC_ENABLED": JSON.stringify(Boolean(previewRpc)) },
    resolve: { dedupe: ["react", "react-dom"] },
    server: { port: 5180 }
  };
});
