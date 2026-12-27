import { UnconfirmedError } from "@xian-tech/web-kit";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { errorMessage, useTransaction, type Transactions } from "./useTransaction";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("./useWallet", () => ({ useWallet: () => ({ account: null }) }));
vi.mock("./useToasts", () => ({ useToasts: () => ({ push }) }));

describe("a purchase", () => {
  const buyThatEndsWith = async (error: Error) => {
    let hook!: Transactions<"buy">;
    renderToString(createElement(() => ((hook = useTransaction<"buy">()), null)));
    await hook.run("buy", () => Promise.reject(error), { done: "Bought", failed: "Purchase failed" });
    return push.mock.lastCall![0].title;
  };

  it("is not called failed while it may still have run", async () => {
    expect(await buyThatEndsWith(new UnconfirmedError("It may have been sent."))).toBe("Not confirmed yet");
    expect(await buyThatEndsWith(new Error("Token is not listed."))).toBe("Purchase failed");
  });
});

describe("errorMessage", () => {
  it("explains a request that was declined in the wallet", () => {
    expect(errorMessage(new Error("user rejected the request"))).toBe("You declined this in your wallet.");
  });
  it("says how to go on when the wallet is locked", () => {
    expect(errorMessage(new Error("wallet is locked"))).toContain("Unlock it");
  });
  it("passes on what else went wrong", () => {
    expect(errorMessage(new Error("Token is not listed."))).toBe("Token is not listed.");
    expect(errorMessage("odd")).toBe("odd");
  });
});
