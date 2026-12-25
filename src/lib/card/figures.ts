/** Wrapped's own figures. Each is one continuous line, 60 wide and 100 high, and `hip` is where its legs meet it. */
export const FIGURES: Record<string, { line: string; hip: number; middle?: number }> = {
  0: { line: "M30 0C49 0 60 13 60 34V66C60 87 49 100 30 100C11 100 0 87 0 66V34C0 13 11 0 30 0Z", hip: 30 },
  1: { line: "M12 22L38 0V100", hip: 38, middle: 25 },
  2: { line: "M1 31C1 12 13 0 30 0C48 0 59 12 59 29C59 55 2 66 1 100H60", hip: 28 },
  3: { line: "M3 25C5 9 16 0 30 0C46 0 57 9 57 24C57 39 46 47 28 47C48 47 60 57 60 73C60 90 48 100 30 100C14 100 3 91 0 75", hip: 30 },
  4: { line: "M46 100V0L0 69H62", hip: 46 },
  5: { line: "M55 0H9L5 47C12 40 21 36 31 36C49 36 60 49 60 67C60 87 48 100 29 100C14 100 4 92 0 79", hip: 30 },
  6: { line: "M49 0C22 12 0 40 0 69C0 88 12 100 30 100C48 100 60 88 60 69C60 50 48 38 30 38C14 38 2 49 0 66", hip: 30 },
  7: { line: "M0 0H60C41 28 28 60 24 100", hip: 24 },
  8: { line: "M30 47C15 47 5 38 5 23.5C5 9 15 0 30 0C45 0 55 9 55 23.5C55 38 45 47 30 47C12 47 0 57 0 73.5C0 90 12 100 30 100C48 100 60 90 60 73.5C60 57 48 47 30 47Z", hip: 30 },
  9: { line: "M11 100C38 88 60 60 60 31C60 12 48 0 30 0C12 0 0 12 0 31C0 50 12 62 30 62C46 62 58 51 60 34", hip: 18 },
};

const paths = new Map<string, Path2D>();

/** The line of a figure with its top left corner at the origin. `size` is the height of 100, and `tall` stretches it upwards. */
export function figurePath(figure: string, size: number, tall = 1): Path2D {
  const key = `${figure}|${size}|${tall}`;
  let path = paths.get(key);
  if (!path) {
    if (paths.size > 400) paths.clear();
    path = new Path2D();
    path.addPath(new Path2D(FIGURES[figure].line), { a: size / 100, d: (size / 100) * tall });
    paths.set(key, path);
  }
  return path;
}
