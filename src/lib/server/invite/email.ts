import { MAKER } from "@/lib/maker";

/** Mail apps ignore stylesheets, so the ticket is built from tables, with its colours on every cell. No pictures, as many apps hide those. */
export function inviteEmail(code: string, site: string, sent = new Date()) {
  // The code sits after the #, which browsers keep to themselves, so it is not written to any server's log.
  const link = `${site}/invite#${code}`;
  const host = site.replace(/^https?:\/\//, "");
  const date = sent.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

  const text = `Your seat is saved.

Your invite code: ${code}

Open ${link}
and press "Let me in". The code works once, and that browser stays unlocked afterwards.

If you did not ask for this, ignore it and nothing happens.

Made by ${MAKER.name}. Privacy: ${site}/privacy`;

  const ui = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  const poster = "Antonio,Oswald,Impact,'Arial Narrow Bold','Arial Narrow',Arial,sans-serif";
  const mono = "'SF Mono',Menlo,Consolas,'Courier New',monospace";
  const [ink, tint, paper] = ["#000000", "#ff6a4d", "#ffffff"];
  const fact = (label: string, value: string, align = "left") =>
    `<td align="${align}" style="padding:18px 28px 26px;font-family:${ui};color:${ink}"><span style="font-size:14px">${label}</span><br><strong style="font-size:17px;white-space:nowrap">${value}</strong></td>`;
  const notch = (side: "left" | "right") =>
    `<td width="14" bgcolor="${tint}" style="width:14px;font-size:0;line-height:0"><div style="width:14px;height:28px;background:${ink};border-radius:${side === "left" ? "0 14px 14px 0" : "14px 0 0 14px"}">&nbsp;</div></td>`;

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>Your Storied IT invite</title></head>
<body bgcolor="${ink}" style="margin:0;padding:0;background:${ink}">
<div style="display:none;max-height:0;overflow:hidden;color:${ink}">Your code is ${code}. It works once.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${ink}"><tr><td align="center" style="padding:44px 18px 52px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px">
<tr><td style="font-family:${ui};font-size:19px;font-weight:700;color:${paper};padding-bottom:36px">Storied IT</td></tr>
<tr><td style="font-family:${poster};font-size:54px;line-height:57px;font-weight:700;color:${paper};text-transform:uppercase;padding-bottom:18px">Your seat<br>is saved</td></tr>
<tr><td style="font-family:${ui};font-size:17px;line-height:26px;color:#bdbdc2;padding-bottom:32px">Turn your Letterboxd diary into posters, short videos and a year in film.</td></tr>
<tr><td>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${tint}" style="background:${tint};border-radius:22px">
<tr><td style="padding:28px 28px 6px;font-family:${poster};font-size:34px;line-height:38px;font-weight:700;color:${ink};text-transform:uppercase">Admit one</td></tr>
<tr><td style="padding:14px 28px 26px;font-family:${ui};font-size:14px;color:${ink}">Your invite code<br><span style="display:inline-block;padding-top:8px;font-family:${mono};font-size:29px;line-height:36px;font-weight:700;white-space:nowrap">${code}</span></td></tr>
<tr><td style="padding:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${notch("left")}<td style="padding:0 8px"><div style="border-top:2px dashed #7d2a1a;font-size:0;line-height:0">&nbsp;</div></td>${notch("right")}</tr></table></td></tr>
<tr><td style="padding:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${fact("Good for", "One browser")}${fact("Issued", date, "right")}</tr></table></td></tr>
</table>
</td></tr>
<tr><td align="center" style="padding:32px 0 26px"><a href="${link}" style="display:block;background:${paper};color:${ink};border-radius:999px;padding:18px 24px;font-family:${ui};font-size:17px;font-weight:700;text-decoration:none">Open Storied IT</a></td></tr>
<tr><td style="font-family:${ui};font-size:15px;line-height:24px;color:#bdbdc2;padding-bottom:36px">The button fills in your code, so all you do is press “Let me in”. Your code works once, and that browser stays unlocked. You can also type it at <a href="${site}/invite" style="color:${paper}">${host}/invite</a>.</td></tr>
<tr><td style="border-top:1px solid #2c2c2e;padding-top:22px;font-family:${ui};font-size:13px;line-height:21px;color:#98989d">If you did not ask for this, ignore it and nothing happens.<br>Made by <a href="${MAKER.url}" style="color:#d1d1d6">${MAKER.name}</a>. <a href="${site}/privacy" style="color:#d1d1d6">Privacy</a></td></tr>
</table></td></tr></table>
</body></html>`;

  return { subject: "Your Storied IT invite", text, html };
}
