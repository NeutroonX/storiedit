import { fromHex } from "@/lib/card/color";

/** How a picture is developed. The Rust engine in `engine/` does the work. */
export interface Grade {
  /** -1 to 1, like the next three. */
  exposure: number;
  contrast: number;
  saturation: number;
  warmth: number;
  /** 0 to 1 from here on. */
  fade: number;
  vignette: number;
  grain: number;
  fringe: number;
  halftone: number;
  blur: number;
  duotone: number;
  /** Colours of the duotone. */
  shadow: string;
  light: string;
}

export const NEUTRAL: Grade = {
  exposure: 0, contrast: 0, saturation: 0, warmth: 0, fade: 0, vignette: 0, grain: 0, fringe: 0, halftone: 0, blur: 0,
  duotone: 0, shadow: "#000000", light: "#ffffff",
};

/** Blur at full strength, as a share of the picture's longest side. Only broad shapes of colour are left. */
const WIDEST_BLUR = 0.14;

/** Settings in the order `Grade::from_slice` reads them. */
export function toSettings(grade: Grade, longest: number): Float32Array {
  return Float32Array.of(
    grade.exposure, grade.contrast, grade.saturation, grade.warmth, grade.fade, grade.vignette,
    grade.grain, grade.fringe, grade.halftone, grade.blur * longest * WIDEST_BLUR, grade.duotone,
    ...fromHex(grade.shadow), ...fromHex(grade.light),
  );
}

/** The colours only matter once there is some duotone. */
export const isNeutral = (grade: Grade) => Object.values(grade).every((value) => typeof value === "string" || value === 0);

/** Ways of printing a picture, after the film stocks and processes they recall. */
export const LOOKS = {
  original: { name: "Original", grade: {} },
  noir: { name: "Noir", grade: { saturation: -1, contrast: 0.7, grain: 0.35, vignette: 0.55 } },
  silver: { name: "Silver", grade: { saturation: -1, fade: 0.4, grain: 0.25 } },
  threeStrip: { name: "Three-strip", grade: { saturation: 0.6, contrast: 0.4, warmth: 0.15 } },
  bleach: { name: "Bleach", grade: { saturation: -0.6, contrast: 0.85, grain: 0.25 } },
  seventies: { name: "Seventies", grade: { warmth: 0.6, fade: 0.55, grain: 0.35, saturation: -0.12 } },
  nitrate: { name: "Nitrate", grade: { duotone: 0.88, shadow: "#2a1608", light: "#e2b98a", grain: 0.45, vignette: 0.7 } },
  midnight: { name: "Midnight", grade: { warmth: -0.85, exposure: -0.35, saturation: -0.2, vignette: 0.45 } },
  neon: { name: "Neon", grade: { duotone: 0.8, shadow: "#27106b", light: "#ff4f9a", contrast: 0.25 } },
  newsprint: { name: "Newsprint", grade: { halftone: 1, contrast: 0.35, saturation: 0.2 } },
  tape: { name: "Tape", grade: { fringe: 1, fade: 0.3, saturation: 0.35, grain: 0.55 } },
} as const satisfies Record<string, { name: string; grade: Partial<Grade> }>;
export type LookId = keyof typeof LOOKS;

export const gradeOf = (id: LookId): Grade => ({ ...NEUTRAL, ...LOOKS[id].grade });

const sameIn = (a: Grade, b: Grade) => (key: string) => a[key as keyof Grade] === b[key as keyof Grade];
export const sameGrade = (a: Grade, b: Grade) => Object.keys(a).every(sameIn(a, b));

/** Changes the look beneath a grade and keeps whatever was adjusted by hand. */
export function relook(grade: Grade, from: LookId, to: LookId): Grade {
  const same = sameIn(grade, gradeOf(from));
  return { ...gradeOf(to), ...Object.fromEntries(Object.entries(grade).filter(([key]) => !same(key))) };
}

/** The look a grade is, for grades saved before their look was. */
export const findLook = (grade: Grade): LookId => (Object.keys(LOOKS) as LookId[]).find((id) => sameGrade(gradeOf(id), grade)) ?? "original";
