import { getSafeInternalRedirect } from "./safeUrls";

// Google OAuth always returns to /auth/callback; the requested destination crosses the redirect through here.
const AUTH_REDIRECT_KEY = "acheiaqui:auth-redirect";

export function rememberAuthRedirect(path: string | null) {
  try {
    if (path) sessionStorage.setItem(AUTH_REDIRECT_KEY, path);
    else sessionStorage.removeItem(AUTH_REDIRECT_KEY);
  } catch {
    // Without sessionStorage, login goes back to the home page.
  }
}

export function readAuthRedirect() {
  try {
    return getSafeInternalRedirect(sessionStorage.getItem(AUTH_REDIRECT_KEY));
  } catch {
    return "/";
  }
}
