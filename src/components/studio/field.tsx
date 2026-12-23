import { Slider } from "@/components/slider";
import { t } from "@/lib/words";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2.5 text-sm text-quiet">{t(label)}</p>
      {children}
    </div>
  );
}

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (value: number) => void;
}

/** A slider with its name and value above it. */
export function SliderField({ label, value, min, max, unit = "%", onChange }: SliderFieldProps) {
  return (
    <div>
      <p className="mb-2 flex justify-between text-sm">
        <span className="text-quiet">{t(label)}</span>
        <span className="tabular-nums">{Math.round(value)}{unit}</span>
      </p>
      <Slider label={t(label)} min={min} max={max} value={Math.round(value)} format={(shown) => `${Math.round(shown)}${unit}`} onValueChange={([next]) => onChange(next)} />
    </div>
  );
}
