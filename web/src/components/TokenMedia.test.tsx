import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import type { ContractMetadata, TokenMetadata } from "../lib/nft";
import { allowCollection, askAgain, showOnce } from "../lib/pictures";
import { CollectionImage } from "./CollectionImage";
import { Media, TokenMedia, useIsStillArt } from "./TokenMedia";

const token = (changes: Partial<TokenMetadata>) =>
  ({ contract: "con_art", tokenId: "1", name: "Art", mimeType: "image/png", encoding: "utf8", content: "", uri: "", pixelGrid: null, ...changes }) as TokenMetadata;
const show = (changes: Partial<TokenMetadata>, preview = false) =>
  renderToStaticMarkup(<MemoryRouter><TokenMedia token={token(changes)} preview={preview} /></MemoryRouter>);
const WEB = "https://pics.example/1.png";

afterEach(askAgain);

describe("the media of a token", () => {
  it.each([
    ["a picture", { uri: WEB }],
    ["a picture named in the content", { content: WEB }],
    ["a picture on IPFS", { uri: "ipfs://bafy/1.png" }],
    ["a video", { mimeType: "video/mp4", uri: "https://pics.example/1.mp4" }],
    ["a sound", { mimeType: "audio/mpeg", uri: "https://pics.example/1.mp3" }]
  ])("loads %s from another server only when the visitor wants it", (_, changes) => {
    for (const preview of [true, false]) expect(show(changes, preview)).not.toMatch(/src="http/);
    const asked = show(changes);
    expect(asked).toMatch(/would see your internet address/);
    expect(asked).toMatch(/Load it once[\s\S]*Always for this collection[\s\S]*Always, for all/);
    allowCollection("con_art");
    expect(show(changes)).toMatch(/src="https:/);
  });

  it("shows art on the chain at once", () => {
    expect(show({ encoding: "base64", content: "aGk=" })).toContain('src="data:image/png;base64,aGk="');
  });

  it("shows what the visitor has just typed", () => {
    const media = { mimeType: "image/png", encoding: "utf8", content: "", uri: WEB };
    expect(renderToStaticMarkup(<Media media={media} seed="new" label="New" />)).toContain(`src="${WEB}"`);
  });

  it("holds the question still, which has buttons", () => {
    const Tilts = () => String(useIsStillArt(token({ uri: WEB })));
    expect(renderToStaticMarkup(<Tilts />)).toBe("false");
    allowCollection("con_art");
    expect(renderToStaticMarkup(<Tilts />)).toBe("true");
  });

  it("loads one picture for this visit", () => {
    showOnce(WEB);
    expect(show({ uri: WEB }, true)).toContain(`src="${WEB}"`);
    expect(show({ uri: "https://pics.example/2.png" }, true)).not.toMatch(/src="http/);
  });
});

it("keeps the picture of a collection back as well", () => {
  const collection = { contract: "con_art", image: WEB } as ContractMetadata;
  const html = () => renderToStaticMarkup(<CollectionImage collection={collection} />);
  expect(html()).not.toContain("http://pics");
  expect(html()).not.toContain(WEB);
  allowCollection("con_art");
  expect(html()).toContain(WEB);
});
