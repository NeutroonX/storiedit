/** The address set by hand, else the one Vercel gives the site. Link previews and emails need it in full. */
export function siteAddress(): string {
  const { NEXT_PUBLIC_SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  return NEXT_PUBLIC_SITE_URL || (VERCEL_PROJECT_PRODUCTION_URL ? `https://${VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
}
