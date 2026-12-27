import { beforeEach, describe, expect, it, vi } from "vitest";

/** A browser that keeps what the page stores, and a page that starts new. */
const stored = new Map<string, string>();
const start = async () => {
  vi.resetModules();
  return import("./pictures");
};
beforeEach(() => {
  stored.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value)
  });
});

const WEB = "https://pics.example/1.png";
const OTHER = "https://pics.example/2.png";

describe("pictures from other servers", () => {
  it("tells them from what is on the chain", async () => {
    const { serverOf } = await start();
    expect(serverOf(WEB)).toBe("pics.example");
    expect(serverOf("data:image/svg+xml;utf8,%3Csvg/%3E")).toBeNull();
    expect(serverOf(null)).toBeNull();
  });

  it("load only what the visitor allowed, and only this visit when it was one picture", async () => {
    const page = await start();
    const may = (url: string, contract = "con_a") => page.mayLoad(page.current(), url, contract);
    expect(may("data:image/png;base64,AA==")).toBe(true);
    expect(may(WEB)).toBe(false);
    page.showOnce(WEB);
    expect([may(WEB), may(OTHER)]).toEqual([true, false]);
    const next = await start();
    expect(next.mayLoad(next.current(), WEB, "con_a")).toBe(false);
  });

  it("tell the page when the visitor answers", async () => {
    const page = await start();
    const update = vi.fn();
    const stop = page.subscribe(update);
    page.showOnce(WEB);
    expect(update).toHaveBeenCalledOnce();
    stop();
    page.showOnce(OTHER);
    expect(update).toHaveBeenCalledOnce();
  });

  it("remembers a collection and everything, until the visitor takes it back", async () => {
    (await start()).allowCollection("con_a");
    let page = await start();
    expect(["con_a", "con_b"].map((contract) => page.mayLoad(page.current(), WEB, contract))).toEqual([true, false]);
    page.allowAll();
    page = await start();
    expect(page.mayLoad(page.current(), WEB, "con_b")).toBe(true);
    page.askAgain();
    page = await start();
    expect(["con_a", "con_b"].some((contract) => page.mayLoad(page.current(), WEB, contract))).toBe(false);
  });

  it.each(["not json", "null", "[]", '{"all":"yes","collections":"con_a"}', '{"collections":[7]}'])(
    "asks when what is stored makes no sense: %s", async (text) => {
      stored.set("pixelsnek.pictures", text);
      const page = await start();
      expect(page.current()).toEqual({ all: false, collections: [], once: [] });
    }
  );

  it("works for the visit when the browser stores nothing", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => { throw new Error("denied"); },
      setItem: () => { throw new Error("denied"); }
    });
    const page = await start();
    page.allowCollection("con_a");
    expect(page.mayLoad(page.current(), WEB, "con_a")).toBe(true);
  });
});
