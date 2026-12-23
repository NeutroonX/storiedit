import { useId } from "react";
import { Input } from "@/components/ui/input";
import { useT } from "@/hooks/use-t";
import { useLibrary } from "@/lib/store/library";
import { useSettings } from "@/lib/store/settings";

/** Changes the name signed on cards, without touching the diary. */
export function HandleField() {
  const t = useT();
  const id = useId();
  const username = useLibrary((state) => state.library?.username) ?? "";
  const { handle, setHandle } = useSettings();
  return (
    <div>
      <label htmlFor={id} className="mb-2.5 block text-sm text-quiet">{t("Name on your cards")}</label>
      <Input
        id={id}
        value={handle ?? username}
        maxLength={30}
        placeholder={username}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => setHandle(event.target.value.replace(/^@/, ""))}
        // An empty field goes back to the diary's own name.
        onBlur={() => !handle?.trim() && setHandle(null)}
      />
    </div>
  );
}
