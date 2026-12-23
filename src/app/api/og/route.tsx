import { ImageResponse } from "next/og";
import { buildPalette } from "@/lib/card/color";
import { foundPicture } from "@/lib/card/made/name";
import { decodeCard } from "@/lib/card/share-link";
import { errorResponse } from "@/lib/server/http";

/** Link preview. The card itself is drawn on a canvas, which the server has none of, so this is a simpler cousin. */
export async function GET(request: Request) {
  const card = decodeCard(new URL(request.url).searchParams.get("c") ?? "");
  if (!card) return errorResponse("That card link is not valid.", 400);

  const { tint, ink, dim } = buildPalette(card.tint);
  const posters = card.films.flatMap((film) => foundPicture(film.p) ?? []).slice(0, card.film ? 1 : 4);
  const width = posters.length > 1 ? 210 : 340;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: "#000", padding: 60, gap: 56 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, width: posters.length > 1 ? width * 2 + 14 : width }}>
          {posters.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn to an image, not a page
            <img key={src} src={src} width={posters.length > 1 ? 160 : width} height={posters.length > 1 ? 240 : width * 1.5} style={{ borderRadius: 12, objectFit: "cover" }} />
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", fontSize: card.title.length > 28 ? 68 : 96, lineHeight: 1.02, letterSpacing: "-0.03em", color: tint }}>{card.title}</div>
          {card.handle && <div style={{ display: "flex", marginTop: 26, fontSize: 34, color: ink }}>{`@${card.handle}`}</div>}
          <div style={{ display: "flex", marginTop: 10, fontSize: 28, color: dim }}>Storied IT</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "cache-control": "public, max-age=604800, s-maxage=604800, immutable" } },
  );
}
