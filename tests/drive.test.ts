import { createVerify, generateKeyPairSync } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { addressFor, validDate, validYear } from "@/features/gallery/details";
import { fetchPicture, folderIn, isOpen, readAccount, readFolder } from "@/server/drive";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
let turn = 0;
/** A new address each time, so no test sees a token or picture address kept from another. */
let account: { email: string; key: string };
let file: string;
const folder = "f".repeat(33);
beforeEach(() => {
  turn++;
  account = { email: `site${turn}@example.iam.gserviceaccount.com`, key: privateKey };
  file = `file-${turn}-`.padEnd(33, "x");
});

type Asked = { url: URL; auth: string | null; body: URLSearchParams | null };
/** Google, played by the test. Each answer is looked up by the start of its address; anything else is closed. */
function google(answers: Record<string, (asked: Asked) => Response>) {
  const asked: Asked[] = [];
  const get = (async (input: string | URL, init: RequestInit = {}) => {
    const one = { url: new URL(input), auth: new Headers(init.headers).get("authorization"), body: init.body instanceof URLSearchParams ? init.body : null };
    asked.push(one);
    if (one.url.href === "https://oauth2.googleapis.com/token") return Response.json({ access_token: "token", expires_in: 3600 });
    const found = Object.entries(answers).find(([start]) => one.url.href.startsWith(start));
    return found ? found[1](one) : new Response("sign in", { status: 404, headers: { "content-type": "text/html" } });
  }) as typeof fetch;
  return { get, asked };
}
const image = () => new Response("x", { headers: { "content-type": "image/jpeg" } });
const api = "https://www.googleapis.com/drive/v3/files";
const view = "https://drive.google.com/embeddedfolderview";
const entry = (id: string, name: string) => `<div class="flip-entry" id="entry-${id}"><div class="flip-entry-title">${name}</div></div>`;

describe("the service account", () => {
  it("is off when unset, and refuses a broken key without repeating it", () => {
    expect(readAccount("")).toBeNull();
    for (const raw of ["secret-ish", "{}", '{"client_email":"a@b","private_key":"nope"}'])
      try {
        readAccount(raw);
        expect.unreachable();
      } catch (error) {
        expect(String(error)).toMatch(/GOOGLE_SERVICE_ACCOUNT/);
        expect(String(error)).not.toMatch(/secret-ish|nope/);
      }
    expect(readAccount(JSON.stringify({ client_email: account.email, private_key: privateKey }))).toEqual(account);
  });

  it("reads a closed photo with a signed, read-only token, and reuses both", async () => {
    const { get, asked } = google({ [`${api}/${file}`]: () => Response.json({ thumbnailLink: "https://lh3.googleusercontent.com/drive-storage/abc=s220" }), "https://lh3.googleusercontent.com/": image });
    expect(await fetchPicture(file, 1600, get, account)).not.toBeNull();
    expect(asked.map((a) => a.url.host)).toEqual(["oauth2.googleapis.com", "www.googleapis.com", "lh3.googleusercontent.com"]);
    expect(asked[2]!.url.href).toBe("https://lh3.googleusercontent.com/drive-storage/abc=w1600");
    expect(asked[2]!.auth).toBe("Bearer token");
    const [head, claims, mark] = asked[0]!.body!.get("assertion")!.split(".");
    expect(createVerify("RSA-SHA256").update(`${head}.${claims}`).verify(publicKey, mark!, "base64url")).toBe(true);
    expect(JSON.parse(Buffer.from(claims!, "base64url").toString())).toMatchObject({ iss: account.email, scope: "https://www.googleapis.com/auth/drive.readonly" });
    await fetchPicture(file, 640, get, account);
    expect(asked).toHaveLength(4);
  });

  it("never sends its token outside Google", async () => {
    const { get, asked } = google({ [`${api}/${file}`]: () => Response.json({ thumbnailLink: "https://googleusercontent.com.example.com/x=s220" }) });
    expect(await fetchPicture(file, 640, get, account)).toBeNull();
    expect(asked.some((a) => a.url.host.endsWith("example.com"))).toBe(false);
  });

  it("still shows an open photo that isn't shared with it", async () => {
    const { get } = google({ "https://drive.google.com/thumbnail": image });
    expect(await fetchPicture(file, 640, get, account)).not.toBeNull();
  });

  it("tries once more when Drive is busy, and not when the photo is closed", async () => {
    let tries = 0;
    const busy = google({ "https://drive.google.com/thumbnail": () => (tries++ ? image() : new Response("", { status: 429 })) });
    expect(await fetchPicture(file, 640, busy.get, null)).not.toBeNull();
    expect(busy.asked).toHaveLength(2);
    const closed = google({ "https://drive.google.com/thumbnail": () => new Response("Sign in", { headers: { "Content-Type": "text/html" } }) });
    expect(await fetchPicture(file, 640, closed.get, null)).toBeNull();
    expect(closed.asked).toHaveLength(1);
  });
});

describe("reading a folder", () => {
  it("follows every page, keeps photos only, and orders them by name", async () => {
    const { get } = google({
      [`${api}/${folder}`]: () => Response.json({ id: folder }),
      [`${api}?`]: ({ url }) =>
        url.searchParams.get("pageToken")
          ? Response.json({ files: [{ id: "b", name: "IMG_2.JPG" }, { id: "raw", name: "IMG_3.NEF" }] })
          : Response.json({ files: [{ id: "c", name: "IMG_10.jpg" }, { id: "sub", name: "Day 2" }], nextPageToken: "more" }),
    });
    expect(await readFolder(folder, get, account)).toEqual(["b", "c"]);
  });

  it("reads sub-folders after the folder's own photos, and skips one it can't open", async () => {
    const [faculty, closed, day] = ["s", "c", "d"].map((c) => c.repeat(33)) as [string, string, string];
    const sub = (id: string, name: string) => `<div class="flip-entry" id="entry-${id}"><a href="https://drive.google.com/drive/folders/${id}"></a><div class="flip-entry-title">${name}</div></div>`;
    const pages: Record<string, string> = {
      [folder]: sub(faculty, "Faculty") + sub(closed, "Closed.jpg") + entry("top", "Z.jpg"),
      [faculty]: entry("b", "2.JPG") + sub(day, "Day 1") + entry("a", "1.JPG") + sub(folder, "A loop"),
      [day]: entry("c", "3.HEIC") + entry("film", "4.MOV"),
    };
    const { get } = google({ [view]: ({ url }) => (pages[url.searchParams.get("id")!] ? new Response(`<div class="flip-entries">${pages[url.searchParams.get("id")!]}</div>`) : new Response("Sign in")) });
    expect(await readFolder(folder, get, null)).toEqual(["top", "a", "b", "c"]);
    const inside = google({
      [`${api}/`]: ({ url }) => Response.json({ id: url.pathname.split("/").pop() }),
      [`${api}?`]: ({ url }) => Response.json({ files: url.searchParams.get("q")!.includes(faculty) ? [{ id: "a", name: "1.JPG", mimeType: "image/jpeg" }] : [{ id: faculty, name: "Faculty", mimeType: "application/vnd.google-apps.folder" }] }),
    });
    expect(await readFolder(folder, inside.get, account)).toEqual(["a"]);
  });

  it("gives up rather than take half a list", async () => {
    const { get } = google({ [`${api}/${folder}`]: () => Response.json({ id: folder }), [`${api}?`]: () => Response.json({ files: [], incompleteSearch: true }) });
    await expect(readFolder(folder, get, account)).rejects.toThrow(/incomplete/);
  });

  it("reads an open folder without an account, and says when one is closed", async () => {
    const open = google({ [view]: () => new Response(`<div class="flip-entries">${entry("one", "B.jpg")}${entry("two", "A.png")}${entry("film", "C.mp4")}</div>`) });
    expect(await readFolder(folder, open.get, null)).toEqual(["two", "one"]);
    expect(await isOpen(folder, undefined, open.get)).toBe(true);
    const closed = google({});
    expect(await readFolder(folder, closed.get, null)).toBeNull();
    expect(await isOpen(folder, file, closed.get)).toBe(false);
  });

  it("notices a photo that is open in a closed folder, and never calls a folder closed when Drive is down", async () => {
    expect(await isOpen(folder, file, google({ "https://drive.google.com/thumbnail": image }).get)).toBe(true);
    await expect(isOpen(folder, file, google({ [view]: () => new Response("", { status: 503 }) }).get)).rejects.toThrow();
  });
});

describe("what the team types", () => {
  it("finds the folder in a link", () => {
    for (const text of [folder, `https://drive.google.com/drive/folders/${folder}?usp=sharing`, ` https://drive.google.com/drive/u/0/folders/${folder} `, `https://drive.google.com/open?id=${folder}&x=1`]) expect(folderIn(text)).toBe(folder);
    for (const text of ["", "https://drive.google.com/drive/my-drive", `https://example.com/drive/folders/${folder}`, `https://drive.google.com/file/d/${folder}/view`]) expect(folderIn(text)).toBeNull();
  });
  it("makes an address from a name", () => {
    expect(addressFor("  Director\u2019s Caf\u00e9 & Talk, Day 2! ")).toBe("directors-cafe-talk-day-2");
    expect(addressFor("\u0c2c\u0c24\u0c41\u0c15\u0c2e\u0c4d\u0c2e")).toBe("");
    expect(addressFor(`${"a".repeat(59)} b`)).toBe("a".repeat(59));
  });
  it("checks years and dates", () => {
    expect([validYear("2026-27"), validYear("2099-00"), validYear("2026-28"), validYear("26-27")]).toEqual([true, true, false, false]);
    expect([validDate("2026-12-25"), validDate("2026-02-30"), validDate("25/12/2026")]).toEqual([true, false, false]);
  });
});
