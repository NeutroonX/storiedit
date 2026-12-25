import { called, type Show, type WrappedSlide } from "@/lib/card/templates/wrapped";
import { slugify } from "@/lib/film/slug";

/** What a video or a set of pictures is called. */
export const setName = (show: Show) => slugify(`${called(show.who) ?? ""} wrapped ${show.w.year}`);

/** What a saved slide is called. The number keeps a set of them in order. */
export const fileName = (show: Show, index: number, { id }: WrappedSlide) => `${setName(show)}-${String(index + 1).padStart(2, "0")}-${id}.png`;
