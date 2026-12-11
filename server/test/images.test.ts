import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_QUEST } from "../src/ai/demoContent";
import { config } from "../src/config";
import { sanitizeSvg } from "../src/lib/svg";
import { _test, findImage, pickCommons, plain } from "../src/services/images";

const ok = '<svg viewBox="0 0 240 160"><circle cx="20" cy="20" r="10" fill="#E2B340"/><text x="5" y="50" font-size="12">hi</text></svg>';

describe("sanitizeSvg", () => {
  it("accepts a plain drawing and adds the namespace an <img> needs (without duplicating single-quoted xmlns)", () => {
    expect(sanitizeSvg(ok)).toBe(ok.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'));
    const single = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 160'><circle cx='20' cy='20' r='10'/></svg>";
    expect(sanitizeSvg(single)).toBe(single);
    expect(sanitizeSvg("```svg\n" + ok + "\n```")).toContain("<circle");
  });
  it("accepts every hand-drawn demo diagram unchanged", () => {
    const svgs = DEMO_QUEST.worlds.flatMap((w) => w.topics.flatMap((t) => t.cards.map((c) => c.visual?.svg).filter(Boolean)));
    expect(svgs.length).toBe(7);
    for (const s of svgs) expect(sanitizeSvg(s)).toBe(s);
  });
  it.each([
    ["script", ok.replace("</svg>", "<script>alert(1)</script></svg>")],
    ["event handler", ok.replace("<circle", '<circle onload="alert(1)"')],
    ["link", ok.replace("<circle", '<a href="https://x.example"><circle').replace("</svg>", "</a></svg>")],
    ["external image", ok.replace("</svg>", '<image href="https://x.example/a.png"/></svg>')],
    ["foreignObject", ok.replace("</svg>", "<foreignObject><div>x</div></foreignObject></svg>")],
    ["css url", ok.replace('fill="#E2B340"', 'style="fill:url(https://x.example)"')],
    ["entity tricks", ok.replace("hi", "&#106;s")],
    ["no viewBox", ok.replace(' viewBox="0 0 240 160"', ' width="10"')],
    ["not svg", "<div>hello there, this is not a drawing</div>"],
    ["too big", ok.replace("</svg>", `${"<g/>".repeat(2000)}</svg>`)],
    ["nested svg", ok.replace("</svg>", "<svg viewBox=\"0 0 1 1\"></svg></svg>")],
  ])("rejects %s", (_, bad) => expect(sanitizeSvg(bad)).toBeNull());
});

describe("picture lookup", () => {
  afterEach(() => { vi.unstubAllGlobals(); _test.memo.clear(); config.images.unsplashKey = undefined; config.images.pexelsKey = undefined; });

  const page = (index: number, title: string, mime = "image/png") => ({
    index, title, imageinfo: [{ mime, url: `https://u/${index}`, thumburl: `https://t/${index}`, descriptionurl: `https://d/${index}`, extmetadata: {} }],
  });

  it("picks the Commons file whose name matches the concept, preferring English labels", () => {
    const pages = [page(1, "File:Animal cell cycle-en.svg"), page(2, "File:Plant cell structure fr.svg"), page(3, "File:Plant cell structure-en.svg")];
    expect(pickCommons(pages, "plant cell diagram")?.url).toBe("https://t/3");
    expect(pickCommons([page(1, "File:Mitochondrion structure.svg")], "mitochondria diagram")?.url).toBe("https://t/1");
    expect(pickCommons([page(1, "File:Sunset over a lake.jpg")], "ribosome diagram")).toBeNull();
    expect(pickCommons([page(1, "File:Ribosome talk.pdf", "application/pdf")], "ribosome")).toBeNull();
  });

  it("cleans Commons credit HTML", () => {
    expect(plain('<a href="//commons.wikimedia.org/wiki/User:X">Kelvin&nbsp;Song</a> &amp; co')).toBe("Kelvin Song & co");
  });

  it("photos try Unsplash first when there is a key, and fall back when it fails", async () => {
    config.images.unsplashKey = "k";
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      calls.push(new URL(url).host);
      if (url.includes("unsplash")) return new Response("rate limited", { status: 403 });
      return new Response(JSON.stringify({ query: { pages: [page(1, "File:Great Wall of China.jpg", "image/jpeg")] } }));
    }));
    const img = await findImage("Great Wall of China", "photo");
    expect(calls).toEqual(["api.unsplash.com", "commons.wikimedia.org"]);
    expect(img?.source).toBe("wikimedia");
  });

  it("uses an Unsplash photo with its required credit link", async () => {
    config.images.unsplashKey = "k";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ results: [{
      alt_description: "a wall", urls: { small: "https://s", regular: "https://r" },
      user: { name: "Ana", links: { html: "https://unsplash.com/@ana" } }, links: { html: "https://unsplash.com/photos/1" } }] }))));
    expect(await findImage("great wall", "photo")).toMatchObject({ source: "unsplash", url: "https://s", author: "Ana", link: expect.stringContaining("utm_source=studyquest") });
  });

  it("diagrams only use Commons; a miss is remembered, a network failure throws so it's retried later", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ query: { pages: [] } })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await findImage("obscure thing diagram", "diagram")).toBeNull();
    expect(await findImage("obscure thing diagram", "diagram")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    await expect(findImage("another thing", "diagram")).rejects.toThrow();

    config.images.unsplashKey = "k";
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("unsplash")) return new Response(JSON.stringify({ results: [] }));
      throw new Error("wikimedia offline");
    }));
    await expect(findImage("mountain ridge", "photo")).rejects.toThrow();
  });
});
