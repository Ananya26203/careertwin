export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

/** Account login is handled by CareerTwin's own email/password backend. */
export const startLogin = () => {
  if (window.location.pathname !== "/auth") window.location.assign("/auth");
};
