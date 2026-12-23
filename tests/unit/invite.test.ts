import { describe, expect, it, vi } from "vitest";
import { digest, hashCode, newCode } from "@/lib/server/invite/code";
import { OWNER } from "@/lib/owner";
import { join, nameOf, redeem } from "@/lib/server/invite/invites";
import { checkPass, issuePass } from "@/lib/server/invite/pass";
import type { Store } from "@/lib/server/invite/store";

function memory() {
  const files = new Map<string, { json: string; tag: string }>();
  let version = 0;
  const store: Store = {
    async read(path) {
      const file = files.get(path);
      return file ? { data: JSON.parse(file.json), tag: file.tag } : null;
    },
    async write(path, data, tag) {
      if (files.get(path)?.tag !== tag) return null;
      const next = String(++version);
      files.set(path, { json: JSON.stringify(data), tag: next });
      return next;
    },
    async remove(path) {
      files.delete(path);
    },
  };
  return { store, files, paths: (folder: string) => [...files.keys()].filter((path) => path.startsWith(folder)) };
}

const at = (minutes: number) => new Date(Date.UTC(2026, 0, 1, 0, minutes));

function mailbox() {
  const codes: string[] = [];
  return { codes, send: async (_email: string, code: string) => void codes.push(code) };
}

describe("invite codes", () => {
  it("are hard to guess, and forgive how they are typed", () => {
    const codes = Array.from({ length: 500 }, () => newCode());
    expect(new Set(codes).size).toBe(500);
    for (const code of codes) expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){2}$/);
    expect(hashCode(" 1abc-0def 2345")).toBe(hashCode("IABCODEF2345"));
  });

  it("work once, even when used twice at the same moment", async () => {
    const { store } = memory();
    const { codes, send } = mailbox();
    expect(await join(store, "a@example.com", send)).toBe("sent");
    const answers = await Promise.all(Array.from({ length: 8 }, () => redeem(store, codes[0], [])));
    expect(answers.filter((answer) => answer.status === "in")).toHaveLength(1);
    expect(await redeem(store, codes[0], [])).toEqual({ status: "used" });
    expect(await redeem(store, "AAAA-BBBB-CCCC", [])).toEqual({ status: "unknown" });
  });

  it("are never stored, only their hashes", async () => {
    const { store, files } = memory();
    const { codes, send } = mailbox();
    await join(store, "a@example.com", send);
    expect(JSON.stringify([...files])).not.toContain(codes[0]);
    expect(JSON.stringify([...files])).not.toContain(codes[0].replaceAll("-", ""));
  });

  it("are sent once per five minutes, and a new one ends the old one", async () => {
    const { store, paths } = memory();
    const { codes, send } = mailbox();
    await Promise.all([join(store, "a@example.com", send, at(0)), join(store, "a@example.com", send, at(0))]);
    await join(store, "a@example.com", send, at(4));
    expect(codes).toHaveLength(1);
    await join(store, "a@example.com", send, at(6));
    expect(codes).toHaveLength(2);
    expect(paths("people/")).toHaveLength(1);
    expect(await redeem(store, codes[0], [])).toEqual({ status: "unknown" });
    expect(await redeem(store, codes[1], [])).toEqual({ status: "in", who: nameOf(digest("a@example.com")) });
  });

  it("can be asked for again straight away when the email fails", async () => {
    const { store, paths } = memory();
    await expect(join(store, "a@example.com", async () => Promise.reject(new Error("refused")), at(0))).rejects.toThrow("refused");
    expect(paths("codes/")).toHaveLength(0);
    const { codes, send } = mailbox();
    await join(store, "a@example.com", send, at(1));
    expect(await redeem(store, codes[0], [])).toMatchObject({ status: "in" });
  });

  it("keep the address when there is no way to send email, and send later", async () => {
    const { store, paths } = memory();
    expect(await join(store, "a@example.com", null, at(0))).toBe("listed");
    expect(await join(store, "a@example.com", null, at(1))).toBe("listed");
    expect(paths("codes/")).toHaveLength(0);
    const { codes, send } = mailbox();
    expect(await join(store, "a@example.com", send, at(2))).toBe("sent");
    expect(codes).toHaveLength(1);
  });

  it("from the owner work any number of times, without the store", async () => {
    const down = new Proxy({} as Store, { get: () => vi.fn().mockRejectedValue(new Error("down")) });
    const masters = [hashCode("ABCD-EFGH-JKMN-PQRS")];
    for (let i = 0; i < 3; i++) expect(await redeem(down, "abcd efgh jkmn pqrs", masters)).toEqual({ status: "in", who: OWNER });
  });
});

describe("the pass", () => {
  const day = 86_400;
  it("lets its holder in, is renewed with use, and ends in time", () => {
    const pass = issuePass("secret", "someone", 0);
    expect(checkPass("secret", pass, day)).toEqual({ state: "good", who: "someone" });
    expect(checkPass("secret", pass, 31 * day)).toEqual({ state: "renew", who: "someone" });
    expect(checkPass("secret", pass, 401 * day).state).toBe("none");
    expect(checkPass("secret", issuePass("secret", null, 0), day)).toEqual({ state: "good", who: null });
  });

  it("cannot be made up or changed", () => {
    const [, nonce, , signature] = issuePass("secret", "someone", 0).split(".");
    for (const pass of [undefined, "", "x", "1.2.3", `${day}.${nonce}.${signature}`, `0.${nonce}.master-1.${signature}`, `0.${nonce}.`, issuePass("other", "someone", 0)]) expect(checkPass("secret", pass, day).state).toBe("none");
  });
});
