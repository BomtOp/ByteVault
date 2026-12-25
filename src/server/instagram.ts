/**
 * Meta's official Instagram API, for the club's own professional account.
 * https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/messaging-api/user-profile
 */
/**
 * Meta offers two setups that both work without a Facebook Page. New apps get "Unified login", whose
 * tokens belong to graph.facebook.com. Tokens from the older "Instagram login" start with IG.
 */
export const isInstagramLogin = (token: string) => token.startsWith("IG");
const hostFor = (token: string) => `https://graph.${isInstagramLogin(token) ? "instagram" : "facebook"}.com/v26.0`;

export type Profile = { username: string; follows: boolean };
export type Instagram = {
  /** Null when Instagram can't say right now. That is never treated as following, or as not following. */
  profile(sender: string): Promise<Profile | null>;
  reply(sender: string, text: string): Promise<void>;
  /** Finds the club's account and asks Meta to send its messages here. Safe to repeat. */
  connect(): Promise<{ username: string } | { problem: string }>;
};

const settings = ["INSTAGRAM_ACCESS_TOKEN", "INSTAGRAM_ACCOUNT_ID", "INSTAGRAM_APP_SECRET", "INSTAGRAM_VERIFY_TOKEN"] as const;
export const missingInstagramSettings = () => settings.filter((name) => !process.env[name]);

/** Meta may deliver messages from the public only after App Review. Until the club has seen it work, others are approved by hand. */
export const instagramIsPublic = () => !missingInstagramSettings().length && process.env.INSTAGRAM_PUBLIC === "yes";

export function instagram(token: () => Promise<string>, get: typeof fetch = fetch): Instagram {
  let known: Promise<string> | undefined;
  const ask = async (path: string, more: RequestInit = {}) => {
    const key = await (known ??= token());
    return get(`${hostFor(key)}/${path}`, { ...more, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(6000) });
  };
  const club = () => encodeURIComponent(process.env.INSTAGRAM_ACCOUNT_ID ?? "");
  return {
    async profile(sender) {
      try {
        const answer = await ask(`${encodeURIComponent(sender)}?fields=username,is_user_follow_business`);
        if (!answer.ok) {
          console.error(`Instagram profile check failed with ${answer.status}`);
          return null;
        }
        const data = (await answer.json()) as { username?: unknown; is_user_follow_business?: unknown };
        if (typeof data.username !== "string" || !data.username || typeof data.is_user_follow_business !== "boolean") return null;
        return { username: data.username.slice(0, 60), follows: data.is_user_follow_business };
      } catch {
        console.error("Instagram did not answer the profile check");
        return null;
      }
    },
    async reply(sender, text) {
      try {
        const answer = await ask(`${club()}/messages`, { method: "POST", body: JSON.stringify({ recipient: { id: sender }, message: { text } }) });
        if (!answer.ok) console.error(`Instagram reply failed with ${answer.status}`);
      } catch {
        // The waiting page shows the same news, so a lost reply is not fatal.
        console.error("Instagram did not accept a reply");
      }
    },
    async connect() {
      // Meta's own words, for the admin who has to fix it. They name the reason, never the token.
      const reason = async (answer: Response) => {
        const error = ((await answer.json().catch(() => null)) as { error?: { message?: unknown; code?: unknown } } | null)?.error;
        return typeof error?.message === "string" ? `Meta says: ${error.message.slice(0, 300)} (code ${String(error.code)})` : `Meta answered ${answer.status}.`;
      };
      try {
        const account = await ask(`${club()}?fields=username`);
        if (!account.ok) return { problem: `The club\u2019s account can\u2019t be read. ${await reason(account)}` };
        const { username } = (await account.json()) as { username?: unknown };
        const joined = await ask(`${club()}/subscribed_apps?subscribed_fields=messages`, { method: "POST" });
        if (!joined.ok) return { problem: `The account works, but its messages can\u2019t be sent here yet. ${await reason(joined)}` };
        return { username: String(username).slice(0, 60) };
      } catch {
        return { problem: "Meta didn\u2019t answer. Try again in a moment." };
      }
    },
  };
}

export type Message = { sender: string; text: string };

/** The text messages people sent to the club, from a webhook body. Echoes of the club's own replies are left out. */
export function messagesIn(body: unknown): Message[] {
  const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
  const event = body as { object?: unknown; entry?: unknown } | null;
  if (event?.object !== "instagram") return [];
  return list(event.entry)
    .flatMap((entry) => list(entry.messaging))
    .flatMap((item) => {
      const sender = (item.sender as { id?: unknown } | undefined)?.id;
      const message = item.message as { text?: unknown; is_echo?: unknown; is_deleted?: unknown } | undefined;
      if (typeof sender !== "string" || !/^\d{1,40}$/.test(sender) || typeof message?.text !== "string") return [];
      return message.is_echo || message.is_deleted ? [] : [{ sender, text: message.text }];
    });
}
