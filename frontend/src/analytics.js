import { API } from "./api.js";
const preferenceKey = "gmp-usage-statistics";
let observing = false;

export function statisticsAllowed() {
  try {
    return (
      localStorage.getItem(preferenceKey) === "yes" &&
      navigator.doNotTrack !== "1" &&
      !navigator.globalPrivacyControl
    );
  } catch {
    return false;
  }
}
export function setStatisticsAllowed(allowed) {
  try {
    localStorage.setItem(preferenceKey, allowed ? "yes" : "no");
  } catch {
    return;
  }
  if (allowed) observeVitals();
}
export function track(event, reference, extra = {}) {
  if (!statisticsAllowed() || !globalThis.crypto?.randomUUID) return;
  const pathname = location.pathname;
  const page = pathname.startsWith("/propiedades/")
    ? "property"
    : pathname === "/propietarios"
      ? "owners"
      : pathname.startsWith("/zonas/")
        ? "zone"
        : pathname === "/favoritos"
          ? "favorites"
          : "home";
  if (pathname === "/admin") return;
  const payload = {
    id: crypto.randomUUID(),
    event,
    page,
    device: innerWidth < 851 ? "mobile" : "desktop",
    ...(reference ? { reference } : {}),
    ...extra,
  };
  // No free text, contact information, full URLs, cookies or user identifiers.
  fetch(`${API}/api/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
    credentials: "omit",
  }).catch(() => {});
}
export async function observeVitals() {
  if (observing || !statisticsAllowed() || location.pathname === "/admin")
    return;
  observing = true;
  try {
    const { onCLS, onINP, onLCP } = await import("web-vitals");
    const send = ({ name, value }) =>
      track("web_vital", undefined, { metric: name, value });
    onCLS(send);
    onINP(send);
    onLCP(send);
  } catch {
    observing = false;
  }
}
