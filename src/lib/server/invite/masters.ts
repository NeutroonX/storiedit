/** Hashes of the codes that never run out. The first also opens the owner's page. */
export const masterHashes = () => (process.env.MASTER_CODE_HASHES ?? "").split(",").map((hash) => hash.trim()).filter(Boolean);
