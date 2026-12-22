import { describe, expect, it } from "vitest";
import { MAX_TOKEN_ID_LENGTH } from "./constants";
import { suggestTokenId, tokenIdProblem } from "./tokenId";

describe("suggestTokenId", () => {
  it.each([
    ["My First Pixel", "my-first-pixel"],
    ["  Snek: v1.2 (final)! ", "snek-v1-2-final"],
    ["Über Schön", "uber-schon"],
    ["", ""],
    ["雪", ""]
  ])("turns %j into %j", (name, id) => {
    expect(suggestTokenId(name)).toBe(id);
  });
  it("stays within the contract's length limit without a trailing dash", () => {
    const id = suggestTokenId(`${"a".repeat(MAX_TOKEN_ID_LENGTH - 1)} b`);
    expect(id).toBe("a".repeat(MAX_TOKEN_ID_LENGTH - 1));
  });
});

describe("tokenIdProblem", () => {
  it("accepts an id at the length limit", () => {
    expect(tokenIdProblem("a".repeat(MAX_TOKEN_ID_LENGTH))).toBeNull();
  });
  it("explains why an id is refused", () => {
    expect(tokenIdProblem("")).toMatch(/enter/i);
    expect(tokenIdProblem("a:b")).toMatch(/":" or "\."/);
    expect(tokenIdProblem("a.b")).toMatch(/":" or "\."/);
    expect(tokenIdProblem("a".repeat(MAX_TOKEN_ID_LENGTH + 1))).toMatch(/128/);
  });
});
