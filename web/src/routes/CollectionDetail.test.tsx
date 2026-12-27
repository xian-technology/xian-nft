import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { Footer } from "../components/Footer";
import type { ContractMetadata, TokenMetadata } from "../lib/nft";
import { allowCollection, askAgain } from "../lib/pictures";
import CollectionDetail from "./CollectionDetail";

const collection: Partial<ContractMetadata> = { contract: "con_art", name: "Art", description: "", image: "", website: "", operator: "a".repeat(64) };
const page = vi.hoisted(() => ({ uri: "" }));
vi.mock("../hooks/useWallet", () => ({ useWallet: () => ({ account: null }) }));
vi.mock("../hooks/useCollection", () => ({
  useCollection: () => {
    const metadata = { contract: "con_art", tokenId: "1", name: "One", mimeType: "image/png", uri: page.uri, pixelGrid: null, attributes: {} };
    return { metadata: collection, tokens: [{ metadata: metadata as unknown as TokenMetadata, listing: null }], totalIds: 1 };
  }
}));
const open = () => renderToString(
  <MemoryRouter initialEntries={["/collections/con_art"]}>
    <Routes><Route path="/collections/:contract" element={<><CollectionDetail /><Footer /></>} /></Routes>
  </MemoryRouter>
);
afterEach(askAgain);

it("explains pictures that wait, loads them once allowed, and lets the visitor take it back", () => {
  page.uri = "data:image/png;base64,AA==";
  expect(open()).not.toMatch(/Load them|Ask again/);
  page.uri = "https://pics.example/1.png";
  expect(open()).toContain("Load them");
  expect(open()).not.toMatch(/https:\/\/pics|Ask again/);
  allowCollection("con_art");
  expect(open()).toContain("https://pics.example/1.png");
  expect(open()).toContain("Ask again before loading pictures");
  expect(open()).not.toContain("Load them");
});
