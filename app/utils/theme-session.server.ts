import {
  createCookieSessionStorage,
  type SessionStorage,
} from "@remix-run/cloudflare";
import { type UserPreference } from "~/routes/resources.theme.tsx";

// Created lazily so that secrets (which on Cloudflare Workers are exposed via
// `process.env` by the `nodejs_compat` flag) are read at request time.
let sessionStorage: SessionStorage | undefined;
function getSessionStorage() {
  sessionStorage ??= createCookieSessionStorage({
    cookie: {
      name: "theme",
      sameSite: "lax",
      path: "/",
      httpOnly: true,
      secrets: [process.env.SESSION_SECRET],
      secure: process.env.NODE_ENV === "production",
    },
  });
  return sessionStorage;
}

export const getSession: SessionStorage["getSession"] = (...args) =>
  getSessionStorage().getSession(...args);
export const commitSession: SessionStorage["commitSession"] = (...args) =>
  getSessionStorage().commitSession(...args);
export const destroySession: SessionStorage["destroySession"] = (...args) =>
  getSessionStorage().destroySession(...args);

type Session = Awaited<ReturnType<typeof getSession>>;

const themeKey = "theme";

export async function getTheme(request: Request): Promise<UserPreference> {
  const session = await getSession(request.headers.get("Cookie"));
  const theme = session.get(themeKey);
  if (theme === "dark" || theme === "light") return theme;
  return null;
}

type NonNullUserPreference = Exclude<UserPreference, null>;
export function setTheme(session: Session, theme: NonNullUserPreference) {
  session.set(themeKey, theme);
}

export function deleteTheme(session: Session) {
  session.unset(themeKey);
}
