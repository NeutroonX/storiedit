import { useState } from "react";
import { cn } from "cn";
import { PosterImage } from "@/components/app/poster-image";
import { useT } from "@/hooks/use-t";
import { BACKGROUND_IDS, BACKGROUNDS, COVER_IDS, COVERS, nameMade, readMade } from "@/lib/card/made/name";
import type { Message } from "@/lib/i18n";
import { Field } from "./field";
import { CLASSICS, Swatches } from "./swatches";

interface Props {
  label: Message;
  /** The artwork in use, whether or not it was drawn here. */
  current: string | null;
  tints: string[];
  /** Changes sharing a `merge` key undo together. */
  onPick: (name: string, merge?: string) => void;
}

/** Colours to start with: the film's own, then a few that suit any. */
const coloursFor = (tints: string[]) => [...new Set([...tints.slice(0, 4), ...CLASSICS.slice(2)])];

function useColour({ current, tints, onPick }: Omit<Props, "label">) {
  const [picked, setPicked] = useState<string | null>(null);
  const made = current ? readMade(current) : null;
  const color = made?.color ?? picked ?? tints[0];
  const change = (next: string) => {
    setPicked(next);
    if (made) onPick(nameMade({ ...made, color: next }), "made-colour");
  };
  return { made, color, picker: <Swatches colours={coloursFor(tints)} current={color} onPick={change} /> };
}

function Choice({ name, src, active, onPick }: { name: string; src: string; active: boolean; onPick: () => void }) {
  return (
    <li className="min-w-0">
      <button type="button" aria-pressed={active} onClick={onPick} className="block w-full rounded-2xl text-left">
        <PosterImage src={src} title="" className={cn("border outline-offset-2", active && "outline-2 outline-white")} />
        <span className={cn("mt-2 block truncate text-sm font-medium", !active && "text-quiet")}>{name}</span>
      </button>
    </li>
  );
}

/** Posters designed from a film's own stills, title and colours. */
export function CoverPicker({ title, credit, pictures, ...props }: Props & { title: string; credit: string; pictures: string[] }) {
  const t = useT();
  const { made, color, picker } = useColour(props);
  const [inside, setInside] = useState<string | null>(null);
  const picture = made?.picture ?? inside ?? pictures[0] ?? null;
  const name = (style: (typeof COVER_IDS)[number]) => nameMade({ style, color, title, credit, picture });
  return (
    <Field label={props.label}>
      <div className="space-y-5">
        {picker}
        {pictures.length > 1 && (
          <ul aria-label={t("Picture inside the poster")} className="no-scrollbar -mx-1 flex gap-2.5 overflow-x-auto p-1">
            {pictures.map((src, i) => (
              <li key={src} className="w-20 shrink-0">
                <button
                  type="button"
                  aria-label={t("Picture {n}", { n: i + 1 })}
                  aria-pressed={src === picture}
                  onClick={() => {
                    setInside(src);
                    if (made) props.onPick(nameMade({ ...made, picture: src }));
                  }}
                  className={cn("block w-full rounded-xl", src === picture ? "outline-2 outline-offset-2 outline-white" : "opacity-60")}
                >
                  <PosterImage src={src} title="" detail={240} className="aspect-video rounded-xl" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4">
          {COVER_IDS.map((id) => <Choice key={id} name={COVERS[id]} src={name(id)} active={made?.style === id} onPick={() => props.onPick(name(id))} />)}
        </ul>
      </div>
    </Field>
  );
}

/** Backgrounds drawn in any colour, which need no picture at all. */
export function BackgroundPicker(props: Props) {
  const { made, color, picker } = useColour(props);
  const name = (style: (typeof BACKGROUND_IDS)[number]) => nameMade({ style, color });
  return (
    <Field label={props.label}>
      <div className="space-y-5">
        {picker}
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4">
          {BACKGROUND_IDS.map((id) => <Choice key={id} name={BACKGROUNDS[id]} src={name(id)} active={made?.style === id} onPick={() => props.onPick(name(id))} />)}
        </ul>
      </div>
    </Field>
  );
}
