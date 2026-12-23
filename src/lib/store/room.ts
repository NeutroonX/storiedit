import { create } from "zustand";

/** The film the room is lit by: its picture, blurred, fills the space behind every page. */
export const useRoomLight = create<{ art: string | null }>()(() => ({ art: null }));
