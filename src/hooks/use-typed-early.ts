import { useCallback } from "react";

/**
 * Picks up what was typed or filled in before the page's code had loaded, which React does not report.
 * Goes on the `ref` of a field that is part of the first page.
 */
export const useTypedEarly = (set: (value: string) => void) =>
  useCallback((field: HTMLInputElement | null) => void (field?.value && set(field.value)), [set]);
