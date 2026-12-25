import { deflateSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { buildPalette, contrast, fromHex, oklchToRgb, rgbToOklch } from "@/lib/card/color";
import { FORMATS, safeArea } from "@/lib/card/format";
import { foundPicture, holdsPhoto, nameMade, readMade } from "@/lib/card/made/name";
import { layerAt, stacked } from "@/lib/card/paint";
import { watermark } from "@/lib/card/scene";
import { decodeCard, encodeCard, type SharedCard } from "@/lib/card/share-link";
import { filmCard, isSetTemplate, setCard, showsPoster, showsStill, stylesFor, TEMPLATES, type TemplateId } from "@/lib/card/templates";
import { recapSlides } from "@/lib/card/templates/recap";
import { balance, fitPassage } from "@/lib/card/text";
import { PLAIN, WATERMARK, withWatermark } from "@/lib/card/style";
import type { FormatId, Layer, Logo, RatingStyle, Stage, Typesetter } from "@/lib/card/types";
import { VOICES, type VoiceId } from "@/lib/card/voices";
import { findLook, gradeOf, isNeutral, LOOKS, NEUTRAL, relook, toSettings, type LookId } from "@/lib/engine/grade";
import { recapOf } from "@/lib/film/stats";
import { filmKey } from "@/lib/film/types";
import { details, entry } from "../fixtures";

/** Fixed-width type: every character is half its size wide. */
const type: Typesetter = { width: (text, _face, size) => text.length * size * 0.5, cap: () => 0.72 };

function stage(format: FormatId, voice: VoiceId = "poster", rating: RatingStyle = "stars", logo: Logo | null = null): Stage {
  const face = { family: "Test", weight: 700 };
  return {
    w: FORMATS[format].w, h: FORMATS[format].h, format, safe: safeArea(format), palette: buildPalette("#ff5a46"), type,
    head: VOICES[voice].caps ? { ...face, caps: true } : face, body: { ...face }, strong: { ...face }, faceOf: () => face, handle: "someone_long_nam",
    show: PLAIN.show, rating, logo, words: {}, drawn: false,
  };
}

const TITLES = ["Her", "Mr. Irrelevant", "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb", "Supercalifragilisticexpialidocious"];
const formats = Object.keys(FORMATS) as FormatId[];

function build(template: TemplateId, on: Stage, title: string): Layer[] {
  const film = entry({ title, rewatch: true, review: "Down the stairs. ".repeat(60) });
  const films = Array.from({ length: 9 }, (_, i) => entry({ id: String(i), title }));
  const layers = isSetTemplate(template)
    ? setCard(template, { title: "Watching lately", films })(on)
    : filmCard(template, { entry: film, details: details(), poster: film.poster, still: "https://a.ltrbxd.com/b.jpg", quote: film.review })(on);
  return layers.filter((layer) => layer !== null);
}

/** The space a layer covers once turned. Slight tilts are left as they are, or neighbours would seem to touch. */
function covers({ box: { x, y, w, h }, rotate = 0 }: Layer) {
  if (Math.abs(rotate) < 45) return { x, y, w, h };
  const [cx, cy] = [x + w / 2, y + h / 2];
  return { x: cx - h / 2, y: cy - w / 2, w: h, h: w };
}

function expectInside(layers: Layer[], { w, h }: Stage) {
  for (const layer of layers) {
    if (layer.type !== "text" && layer.type !== "stars") continue;
    const space = covers(layer);
    const name = `${layer.id} at ${JSON.stringify(space)}`;
    expect(space.x, name).toBeGreaterThanOrEqual(-1);
    expect(space.x + space.w, name).toBeLessThanOrEqual(w + 1);
    expect(space.y, name).toBeGreaterThanOrEqual(0);
    expect(space.y + space.h, name).toBeLessThanOrEqual(h + 1);
    if (layer.type !== "text" || layer.rotate) continue;
    for (const line of layer.lines) {
      expect(layer.box.x + line.x, name).toBeGreaterThanOrEqual(-1);
      expect(layer.box.x + line.x + type.width(line.text, layer.face, layer.size), name).toBeLessThanOrEqual(w + 1);
    }
  }
}

/** Print over print is unreadable. Boxes may touch, since they include the space around the letters. */
function expectClear(layers: Layer[]) {
  const print = layers.filter((layer) => layer.type === "text" || layer.type === "stars").map((layer) => ({ id: layer.id, box: covers(layer) }));
  print.forEach((a, i) => {
    for (const b of print.slice(i + 1)) {
      const across = Math.min(a.box.x + a.box.w, b.box.x + b.box.w) - Math.max(a.box.x, b.box.x);
      const down = Math.min(a.box.y + a.box.h, b.box.y + b.box.h) - Math.max(a.box.y, b.box.y);
      const depth = down / Math.min(a.box.h, b.box.h);
      if (across > 2) expect(depth, `${a.id} over ${b.id}`).toBeLessThan(0.2);
    }
  });
}

describe("templates", () => {
  for (const template of Object.keys(TEMPLATES) as TemplateId[]) {
    it(`${template} keeps its text on the card in every shape`, () => {
      for (const format of formats) for (const title of TITLES) for (const voice of ["poster", "system"] as const) {
        const on = stage(format, voice);
        const layers = [...build(template, on, title), watermark(on, null)];
        expectInside(layers, on);
        expectClear(layers);
        expectClear(build(template, stage(format, "poster", "outlined", { src: "x", w: 800, h: 310 }), title));
        expect(new Set(layers.map((layer) => layer.id)).size, `${template} repeats a layer id`).toBe(layers.length);
      }
    });
  }

  it("put a review in quotation marks once, also after it was edited on the card", () => {
    const film = entry({ review: "The stairs." });
    const quoteOn = (template: "classic" | "wrapped", text?: string) => {
      const on: Stage = { ...stage("story"), words: text === undefined ? {} : { quote: { text } } };
      const layer = filmCard(template, { entry: film, details: details(), poster: null, still: null, quote: film.review })(on).find((item) => item?.id === "quote");
      return layer?.type === "text" ? layer.lines.map((line) => line.text).join(" ") : null;
    };
    for (const text of [undefined, "The stairs.", "“The stairs.”", "The stairs.”"]) expect(quoteOn("classic", text)).toBe("“The stairs.”");
    expect(quoteOn("wrapped", "“The stairs.”")).toBe("The stairs.");
    expect(quoteOn("classic", "")).toBeNull();
  });

  it("say truly which pictures they show", () => {
    for (const template of (Object.keys(TEMPLATES) as TemplateId[]).filter((id) => !isSetTemplate(id))) {
      const sources = new Set(formats.flatMap((format) => build(template, stage(format), "Her")).flatMap((layer) => (layer.type === "art" ? [layer.src] : [])));
      expect([...sources].some((src) => src.endsWith("/p.jpg")), `${template} poster`).toBe(showsPoster(template));
      expect([...sources].some((src) => src.endsWith("/b.jpg")), `${template} still`).toBe(showsStill(template));
    }
  });

  it("show a review only when asked to, and are all found in one list or the other", () => {
    const listed = (review: boolean) => stylesFor(review).flatMap(({ ids }) => ids);
    expect(new Set([...listed(true), ...listed(false)]).size).toBe(Object.keys(TEMPLATES).filter((id) => !isSetTemplate(id as TemplateId)).length);
    for (const [review, ids] of [[true, listed(true)], [false, listed(false)]] as const) for (const id of ids) {
      const on = { ...stage("story"), show: { ...PLAIN.show, review } };
      expect(build(id, on, "Her").some((layer) => layer.id === "quote"), id).toBe(review);
    }
  });

  it("rail and contact sheet show every film of a set", () => {
    for (const template of ["rail", "contact"] as const) for (const format of formats) {
      const drawn = build(template, stage(format), "Heat").filter((layer) => layer.id.startsWith("film-"));
      expect(drawn, `${template} ${format}`).toHaveLength(9);
    }
  });

  it("survive a film with nothing known about it", () => {
    const bare = entry({ rating: null, watchedOn: null, poster: null, year: null });
    for (const template of Object.keys(TEMPLATES) as TemplateId[]) {
      const on = stage("story");
      const card = isSetTemplate(template) ? setCard(template, { title: "Two", films: [bare, bare] }) : filmCard(template, { entry: bare, details: null, poster: null, still: null, quote: null });
      expect(() => card(on)).not.toThrow();
    }
  });

  it("keep recap slides inside every shape", () => {
    const films = Array.from({ length: 12 }, (_, i) => entry({ id: String(i), title: `Film number ${i}`, year: 1970 + i * 5, rating: ((i % 10) + 1) / 2, watchedOn: `2025-${String(i + 1).padStart(2, "0")}-10` }));
    const known = new Map(films.map((film, i) => [filmKey(film), details({ directors: [`Director ${i % 4}`], genres: [`Genre ${i % 4}`] })]));
    const slides = recapSlides(recapOf(films, { label: "2025", from: "2025-01-01", to: "2025-12-31" }, known));
    expect(slides.map((slide) => slide.id)).toEqual(["opening", "watches", "hours", "ratings", "months", "directors", "genres", "decades", "favourites"]);
    for (const format of formats) for (const voice of ["poster", "system"] as const) {
      const on = stage(format, voice);
      for (const slide of slides) expectInside(slide.build(on).filter((layer) => layer !== null), on);
    }
  });
});

describe("type fitting", () => {
  it("breaks lines so the widest is as narrow as it can be", () => {
    expect(balance([50, 20, 20, 50], 10, 2)).toEqual([0, 2]);
    expect(balance([10, 10, 100], 10, 2)).toEqual([0, 2]);
  });

  it("ends a review that cannot fit with a whole sentence, inside its marks", () => {
    const { lines } = fitPassage(type, `“${"One two three. ".repeat(60).trim()}”`, { family: "Test", weight: 400 }, { w: 400, h: 300 }, { max: 60, min: 30, leading: 1.3 });
    expect(lines.at(-1)).toMatch(/three\.”$/);
  });

  it("ends a passage that cannot fit with an ellipsis", () => {
    const { lines, size } = fitPassage(type, "word ".repeat(400), { family: "Test", weight: 400 }, { w: 400, h: 300 }, { max: 60, min: 30, leading: 1.3 });
    expect(size).toBe(30);
    expect(lines.length * size * 1.3).toBeLessThanOrEqual(300);
    expect(lines.at(-1)).toMatch(/…$/);
  });
});

describe("colour", () => {
  it("round-trips through OKLCH", () => {
    for (const rgb of [[255, 90, 70], [12, 200, 160], [128, 128, 128]] as const) {
      oklchToRgb(rgbToOklch([...rgb])).forEach((value, i) => expect(Math.abs(value - rgb[i])).toBeLessThanOrEqual(1));
    }
  });

  it("keeps text readable on black and on the tint, whatever the colour", () => {
    for (let hue = 0; hue < 360; hue += 15) for (const l of [0.66, 0.82]) {
      const tint = `#${oklchToRgb({ l, c: 0.2, h: hue }).map((v) => v.toString(16).padStart(2, "0")).join("")}`;
      const palette = buildPalette(tint);
      expect(contrast(fromHex(tint), [0, 0, 0])).toBeGreaterThan(4.5);
      expect(contrast(fromHex(palette.onTint), fromHex(tint))).toBeGreaterThan(4.5);
      expect(contrast(fromHex(palette.dim), [0, 0, 0])).toBeGreaterThan(7);
    }
  });
});

describe("editing", () => {
  const layers = build("marquee", stage("story"), "Her");
  const title = layers.find((layer) => layer.id === "title")!;
  const middle = [title.box.x + 5, title.box.y + title.box.h / 2] as const;

  it("finds the layer under the pointer, following where it was moved", () => {
    expect(layerAt(layers, {}, ...middle)?.id).toBe("title");
    const moved = { title: { dx: 0, dy: 900, scale: 1 } };
    expect(layerAt(layers, moved, ...middle)?.id).not.toBe("title");
    expect(layerAt(layers, { title: { dx: 0, dy: 0, scale: 1, hidden: true } }, ...middle)).toBeNull();
  });

  it("follows a layer that was turned", () => {
    const { x, y, w, h } = title.box;
    const [cx, cy] = [x + w / 2, y + h / 2];
    const above = [cx, cy - w / 2 + 10] as const;
    expect(layerAt([title], {}, ...above)).toBeNull();
    expect(layerAt([title], { title: { dx: 0, dy: 0, scale: 1, rotate: 90 } }, ...above)?.id).toBe("title");
  });

  it("sends layers back and brings them forward, but never beneath the ground", () => {
    const order = (depth: -1 | 1) => stacked(layers, { title: { dx: 0, dy: 0, scale: 1, depth } }).map((layer) => layer.id);
    expect(order(1).at(-1)).toBe("title");
    expect(order(-1).indexOf("title")).toBe(layers.findIndex((layer) => !layer.fixed));
  });
});

describe("looks", () => {
  it("send the engine as many settings as it reads", () => {
    // Grade::LEN in engine/src/grade.rs
    expect(toSettings(NEUTRAL, 1000)).toHaveLength(17);
    expect(isNeutral(NEUTRAL)).toBe(true);
    for (const id of Object.keys(LOOKS) as LookId[]) expect(isNeutral(gradeOf(id)), id).toBe(id === "original");
  });

  it("keep what was adjusted by hand when the look changes", () => {
    const tuned = { ...gradeOf("noir"), blur: 0.6, contrast: 0.1 };
    expect(relook(tuned, "noir", "silver")).toEqual({ ...gradeOf("silver"), blur: 0.6, contrast: 0.1 });
    expect(relook(gradeOf("noir"), "noir", "silver")).toEqual(gradeOf("silver"));
    expect(findLook(gradeOf("neon"))).toBe("neon");
  });
});

describe("the watermark", () => {
  const frame = { width: 44, radius: 48, color: "#f1ece1" };
  it("stays in the margin below the layout, or on the frame", () => {
    for (const format of formats) {
      const on = stage(format);
      const { y, h } = watermark(on, null).box;
      expect(y).toBeGreaterThanOrEqual(on.safe.y + on.safe.h);
      expect(y + h).toBeLessThan(on.h);
      const framed = watermark(on, frame);
      expect(framed.box.y).toBeGreaterThan(on.h - frame.width);
      expect(framed.color).toBe("#000000");
    }
  });
  it("is drawn last, unless it was sent back", () => {
    const layers = [...build("marquee", stage("story"), "Her"), watermark(stage("story"), null)];
    expect(stacked(layers, { title: { dx: 0, dy: 0, scale: 1, depth: 1 } }).at(-1)?.id).toBe(WATERMARK);
    expect(stacked(layers, { [WATERMARK]: { dx: 0, dy: 0, scale: 1, depth: -1 } }).at(-1)?.id).not.toBe(WATERMARK);
  });
  it("can be hidden without losing its other edits", () => {
    const edits = { [WATERMARK]: { dx: 5, dy: 0, scale: 2 } };
    expect(withWatermark(edits, true)).toBe(edits);
    expect(withWatermark(edits, false)[WATERMARK]).toEqual({ dx: 5, dy: 0, scale: 2, hidden: true });
  });
});

describe("share links", () => {
  const card: SharedCard = {
    ...PLAIN, extras: [{ id: "extra-1", kind: "stamp" }], words: { title: { text: "Amélie!", voice: "script" } }, grade: gradeOf("nitrate"),
    frame: { width: 40, radius: 30, color: "#ffffff" }, logo: { src: "https://images.metahub.space/logo/medium/tt1/img", w: 800, h: 310 },
    template: "marquee", format: "story", tint: "#ff5a46", handle: "someone", title: "Amélie “2001” 中",
    films: [{ t: "Amélie", y: 2001, r: 4.5, p: "https://a.ltrbxd.com/p.jpg" }],
    film: { still: null, quote: null, watchedOn: "2026-01-02", rewatch: false, directors: [], cast: [], genres: ["Romance"], runtime: 122, tagline: null },
    edits: { title: { dx: 10, dy: -4, scale: 1.2, rotate: -8, opacity: 0.5, color: "#ffffff", depth: 1 } },
  };

  it("carry a card there and back", () => expect(decodeCard(encodeCard(card))).toEqual(card));

  it("still open when made before looks, frames and lettering existed", () => {
    const { rating, treatment, grade, frame, logo, words, extras, watermark: mark, ...old } = card;
    void [rating, treatment, grade, frame, logo, words, extras, mark];
    const code = btoa(String.fromCharCode(...deflateSync(strToU8(JSON.stringify(old))))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(decodeCard(code)).toMatchObject({ ...old, rating: "stars", grade: NEUTRAL, logo: null, words: {}, watermark: false });
  });

  it("refuse art from other hosts", () => {
    expect(() => encodeCard({ ...card, films: [{ ...card.films[0], p: "https://evil.example/x.jpg" }] })).toThrow();
  });

  it("return null for damaged or oversized codes", () => {
    for (const code of ["", "!!!", encodeCard(card).slice(0, 30), "A".repeat(7000)]) expect(decodeCard(code)).toBeNull();
  });
});

describe("artwork the app draws", () => {
  const cover = { style: "gallery" as const, color: "#e2443a", title: "Amélie & \"friends\"", credit: "Someone, 2001", picture: "https://a.ltrbxd.com/b.jpg?v=1&w=2" };

  it("keeps everything needed to draw it in its name", () => {
    expect(readMade(nameMade(cover))).toEqual(cover);
    expect(readMade(nameMade({ style: "curtain", color: "#112233" }))).toMatchObject({ style: "curtain", picture: null });
  });

  it("refuses names that are not its own", () => {
    for (const name of ["made:s=nothing&c=%23112233", "made:s=curtain&c=red", "made:s=toString&c=%23112233", `made:${new URLSearchParams({ s: "gallery", c: "#112233", p: nameMade(cover) })}`]) {
      expect(readMade(name), name).toBeNull();
    }
  });

  it("knows the found picture inside, and whether it lives on this device only", () => {
    expect(foundPicture(nameMade(cover))).toBe(cover.picture);
    expect(foundPicture("https://a.ltrbxd.com/p.jpg")).toBe("https://a.ltrbxd.com/p.jpg");
    expect(holdsPhoto(nameMade({ ...cover, picture: "photo:1" }))).toBe(true);
    expect(holdsPhoto(nameMade(cover))).toBe(false);
  });
});
