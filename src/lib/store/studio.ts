import { create } from "zustand";
import { persist } from "zustand/middleware";
import { NO_EDIT } from "@/lib/card/paint";
import { PLAIN, WATERMARK, type Style } from "@/lib/card/style";
import { TEMPLATES, templateIds, type TemplateId } from "@/lib/card/templates";
import type { Edits, Extra, FormatId, LayerEdit, Wording } from "@/lib/card/types";
import { findLook, type LookId } from "@/lib/engine/grade";
import type { ReviewLength } from "@/lib/film/excerpt";
import type { DiaryEntry } from "@/lib/film/types";
import { deviceStorage } from "./storage";

export type Subject =
  | { kind: "film"; entry: DiaryEntry }
  | { kind: "set"; title: string; films: DiaryEntry[] };

/** The part of a style that suits any film, so it can be saved and used again. */
export interface Look extends Pick<Style, "voice" | "show" | "rating" | "treatment" | "grade" | "frame"> {
  /** Null follows the poster. */
  tint: string | null;
  /** The look `grade` was adjusted from. */
  look: LookId;
}

export interface Design extends Look, Pick<Style, "words" | "extras" | "ground" | "watermark"> {
  template: TemplateId;
  format: FormatId;
  /** Null uses the film's main picture. */
  poster: string | null;
  still: string | null;
  /** The title in the film's own lettering, or null for type. */
  logo: string | null;
  /** How much of the review is shown until it is edited by hand. */
  length: ReviewLength;
  /** Edits are kept per layout and format, since a move only makes sense in one of them. */
  edits: Record<string, Edits>;
}

export interface SavedLook extends Look {
  name: string;
}

interface Snapshot {
  subject: Subject | null;
  design: Design;
}

interface StudioState extends Snapshot {
  ready: boolean;
  /** Goes up with every card that is opened, so the studio can tell a new card from a changed one. */
  opened: number;
  past: Snapshot[];
  future: Snapshot[];
  looks: SavedLook[];
  /** Opens a new card with every setting at its default, whatever the last card looked like. */
  start: (subject: Subject, design?: Partial<Pick<Design, "template" | "poster" | "still" | "ground">>) => void;
  /** Changes sharing a `merge` key collapse into one undo step, so a drag is undone at once. */
  update: (patch: Partial<Design>, merge?: string) => void;
  editLayer: (id: string, patch: Partial<LayerEdit>, merge?: string) => void;
  /** Shows or hides the review, moving to a layout that suits when this one does not. */
  showReview: (on: boolean) => void;
  putBack: (id: string) => void;
  resetEdits: () => void;
  setWording: (id: string, patch: Wording) => void;
  add: (kind: Extra["kind"]) => string;
  remove: (id: string) => void;
  setFilmPoster: (id: string, poster: string, merge?: string) => void;
  undo: () => void;
  redo: () => void;
  saveLook: (name: string) => void;
  applyLook: (look: SavedLook) => void;
  removeLook: (name: string) => void;
}

const FRESH: Design = { ...PLAIN, tint: null, look: "original", template: "marquee", format: "story", poster: null, still: null, logo: null, length: "short", edits: {} };
/** What a reviewed film opens in. */
const WITH_REVIEW: TemplateId = "floating";

const hasPlace = (template: TemplateId) => ["quote", "review"].includes(TEMPLATES[template].kind);

const HISTORY = 60;
const MERGE_WINDOW = 900;
let lastMerge = { key: "", at: 0 };

export const editsKey = ({ template, format }: Pick<Design, "template" | "format">) => `${template}:${format}`;

export const nameOf = (subject: Subject, design: Design) => (subject.kind === "film" ? subject.entry.title : (design.words.title?.text ?? subject.title));

const lookOf = ({ voice, show, rating, treatment, grade, frame, tint, look }: Look): Look => ({ voice, show, rating, treatment, grade, frame, tint, look });

/** Settings saved before a look was noted beside its grade. */
const withLook = <T extends Partial<Look>>(saved: T) => ({ look: findLook(saved.grade ?? FRESH.grade), ...saved });

export const useStudio = create<StudioState>()(
  persist(
    (set, get) => {
      const commit = (next: Partial<Snapshot>, merge = "") => {
        const { subject, design, past } = get();
        const now = Date.now();
        const merged = merge !== "" && merge === lastMerge.key && now - lastMerge.at < MERGE_WINDOW;
        lastMerge = { key: merge, at: now };
        set({ ...next, future: [], past: merged ? past : [...past.slice(1 - HISTORY), { subject, design }] });
      };
      const travel = (from: "past" | "future", to: "past" | "future") => {
        const state = get();
        const target = state[from].at(-1);
        if (!target) return;
        lastMerge = { key: "", at: 0 };
        set({ ...target, [from]: state[from].slice(0, -1), [to]: [...state[to], { subject: state.subject, design: state.design }] });
      };
      const change = (patch: Partial<Design>, merge?: string) => commit({ design: { ...get().design, ...patch } }, merge);
      const setLayers = (edit: (layers: Edits) => Edits, merge?: string) => {
        const { design } = get();
        const key = editsKey(design);
        change({ edits: { ...design.edits, [key]: edit(design.edits[key] ?? {}) } }, merge);
      };

      return {
        subject: null,
        design: FRESH,
        ready: false,
        opened: 0,
        past: [],
        future: [],
        looks: [],
        start: (subject, wanted) => {
          const template = wanted?.template ?? (subject.kind === "set" ? templateIds("set")[0] : subject.entry.review ? WITH_REVIEW : FRESH.template);
          set({ subject, opened: get().opened + 1, past: [], future: [], design: { ...FRESH, ...wanted, template, show: { ...FRESH.show, review: hasPlace(template) } } });
        },
        update: change,
        editLayer: (id, patch, merge) => {
          if (id === WATERMARK && patch.hidden !== undefined) return change({ watermark: !patch.hidden });
          setLayers((layers) => ({ ...layers, [id]: { ...(layers[id] ?? NO_EDIT), ...patch } }), merge && `${id}:${merge}`);
        },
        showReview: (on) => {
          const { template, show } = get().design;
          const { kind } = TEMPLATES[template];
          change({ show: { ...show, review: on }, template: on && kind === "film" ? WITH_REVIEW : !on && kind === "quote" ? FRESH.template : template });
        },
        putBack: (id) => setLayers((layers) => Object.fromEntries(Object.entries(layers).filter(([key]) => key !== id))),
        resetEdits: () => change({ watermark: true, edits: { ...get().design.edits, [editsKey(get().design)]: {} } }),
        setWording: (id, patch) => {
          const { words } = get().design;
          change({ words: { ...words, [id]: { ...words[id], ...patch } } }, `words-${id}`);
        },
        add: (kind) => {
          const { extras } = get().design;
          const id = `extra-${Date.now().toString(36)}`;
          change({ extras: [...extras, { id, kind }] });
          return id;
        },
        remove: (id) => change({ extras: get().design.extras.filter((extra) => extra.id !== id) }),
        setFilmPoster: (id, poster, merge) => {
          const { subject } = get();
          if (subject?.kind !== "set") return;
          commit({ subject: { ...subject, films: subject.films.map((film) => (film.id === id ? { ...film, poster } : film)) } }, merge);
        },
        undo: () => travel("past", "future"),
        redo: () => travel("future", "past"),
        saveLook: (name) => set({ looks: [...get().looks.filter((look) => look.name !== name), { name, ...lookOf(get().design) }] }),
        // Whether the review shows belongs to the layout, not to a saved look.
        applyLook: (look) => change({ ...lookOf(look), show: { ...look.show, review: get().design.show.review } }),
        removeLook: (name) => set({ looks: get().looks.filter((look) => look.name !== name) }),
      };
    },
    {
      name: "reelroom.studio",
      version: 1,
      storage: deviceStorage<Pick<StudioState, "subject" | "design" | "looks">>(),
      partialize: ({ subject, design, looks }) => ({ subject, design, looks }),
      // Designs from the first version know nothing of looks, frames or lettering, and held pictures inline.
      migrate: (saved) => {
        const { subject, design, looks } = saved as { subject: Subject | null; design: Partial<Design>; looks: SavedLook[] };
        const { template, format, tint, show, voice } = { ...FRESH, ...design };
        return { subject, design: { ...FRESH, template, format, tint, show, voice }, looks: looks.map((look) => ({ ...lookOf(FRESH), ...look })) };
      },
      // Anything added to a design since it was saved starts from its usual value.
      merge: (saved, state) => {
        const kept = saved as Pick<StudioState, "subject" | "design" | "looks"> | undefined;
        const design = { ...FRESH, ...withLook(kept?.design ?? {}) };
        return { ...state, ...kept, looks: (kept?.looks ?? []).map(withLook), design: { ...design, show: { ...design.show, review: design.show.review ?? hasPlace(design.template) } } };
      },
      onRehydrateStorage: () => () => useStudio.setState({ ready: true }),
      skipHydration: true,
    },
  ),
);
