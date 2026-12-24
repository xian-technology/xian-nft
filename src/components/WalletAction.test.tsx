import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

const confirm = (busy: boolean) => renderToString(
  <ConfirmDialog title="Burn One" description="It is gone for good." action="Burn" busy={busy} onConfirm={vi.fn()} onClose={vi.fn()} />
);

describe("an action the wallet approves", () => {
  it("is named on its button", () => {
    expect(confirm(false)).toContain("Burn</button>");
    expect(confirm(false)).not.toContain("Check your wallet");
  });
  it("sends the user to the wallet, which may be on a phone", () => {
    expect(confirm(true)).toContain("Check your wallet</button>");
  });
});
