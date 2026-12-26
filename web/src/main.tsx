import { typeCommasAsPoints } from "@xian-tech/client";
import { enableWalletConnect } from "@xian-tech/web-kit";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { LINKS } from "./lib/constants";
import { getClient } from "./lib/xian";
import "./styles/app.css";

// The project ID is public. An empty VITE_WALLETCONNECT_PROJECT_ID leaves only the browser extension.
enableWalletConnect({
  projectId: import.meta.env.VITE_WALLETCONNECT_PROJECT_ID ?? "5b4c41698ebed6e52ba745b9111eada9",
  name: "PixelSnek",
  description: "Art on the Xian blockchain",
  network: getClient,
  walletUrl: LINKS.walletDocs
});

typeCommasAsPoints(document);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
