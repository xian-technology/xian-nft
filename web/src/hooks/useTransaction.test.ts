import { describe, expect, it } from "vitest";
import { errorMessage } from "./useTransaction";

describe("errorMessage", () => {
  it("explains a request that was declined in the wallet", () => {
    expect(errorMessage(new Error("user rejected the request"))).toBe("You declined the request in your wallet.");
  });
  it("says how to go on when the wallet is locked", () => {
    expect(errorMessage(new Error("wallet is locked"))).toContain("unlock it");
  });
  it("passes on what else went wrong", () => {
    expect(errorMessage(new Error("Token is not listed."))).toBe("Token is not listed.");
    expect(errorMessage("odd")).toBe("Unknown error");
  });
});
