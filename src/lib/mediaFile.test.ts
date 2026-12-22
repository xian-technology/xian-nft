import { describe, expect, it } from "vitest";
import { readMediaFile } from "./mediaFile";

describe("readMediaFile", () => {
  it("keeps text formats readable", async () => {
    expect(await readMediaFile(new File(["<svg/>"], "a.svg", { type: "image/svg+xml" })))
      .toEqual({ mimeType: "image/svg+xml", encoding: "utf8", content: "<svg/>" });
    expect(await readMediaFile(new File(["grüße"], "a.txt", { type: "text/plain" })))
      .toEqual({ mimeType: "text/plain", encoding: "utf8", content: "grüße" });
  });
  it("encodes binary formats as base64", async () => {
    expect(await readMediaFile(new File([new Uint8Array([0, 255, 16])], "a.png", { type: "image/png" })))
      .toEqual({ mimeType: "image/png", encoding: "base64", content: "AP8Q" });
  });
  it.each([
    ["a.SVG", "image/svg+xml"], ["my.first.art.svg", "image/svg+xml"], ["a.json", "application/json"], ["a.txt", "text/plain"], ["a.bin", "application/octet-stream"]
  ])("uses the name of %s when the browser does not know the type", async (name, mimeType) => {
    expect((await readMediaFile(new File(["x"], name))).mimeType).toBe(mimeType);
  });
  it("handles files larger than one conversion step", async () => {
    const bytes = new Uint8Array(100_000).fill(7);
    const { content } = await readMediaFile(new File([bytes], "a.png", { type: "image/png" }));
    expect(atob(content)).toBe("\x07".repeat(bytes.length));
  });
});
