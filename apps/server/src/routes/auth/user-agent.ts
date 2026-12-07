/**
 * Minimal User-Agent summary for the sessions list ("Chrome on macOS", "iPhone").
 *
 * The Node server used ua-parser-js for this. That dependency is not in this package's
 * manifest yet, so this covers the common browsers and systems. Unknown values fall back to
 * the same strings the old endpoint sent.
 */
export interface UserAgentSummary {
  deviceModel: string;
  browser: string;
  os: string;
}

const UNKNOWN_DEVICE = "Unknown device";
const UNKNOWN_BROWSER = "Unknown browser";
const UNKNOWN_OS = "Unknown OS";

function parseBrowser(ua: string): string {
  if (/Edg(e|A|iOS)?\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser\//.test(ua)) return "Samsung Internet";
  if (/Firefox\/|FxiOS\//.test(ua)) return "Firefox";
  if (/CriOS\/|Chrome\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua) && /Version\//.test(ua)) return "Safari";
  if (/MSIE |Trident\//.test(ua)) return "Internet Explorer";
  return UNKNOWN_BROWSER;
}

function parseOs(ua: string): string {
  if (/Windows/.test(ua)) return "Windows";
  if (/iPhone|iPad|iPod/.test(ua)) return "iOS";
  if (/Android/.test(ua)) return "Android";
  if (/CrOS/.test(ua)) return "Chrome OS";
  if (/Mac OS X|Macintosh/.test(ua)) return "macOS";
  if (/Linux/.test(ua)) return "Linux";
  return UNKNOWN_OS;
}

function parseDeviceModel(ua: string): string {
  const apple = /\b(iPhone|iPad|iPod)\b/.exec(ua);
  if (apple?.[1]) return apple[1];
  const android = /Android [\d.]+; ([^;)]+?)(?: Build\/|\))/.exec(ua);
  if (android?.[1]) return android[1].trim();
  return UNKNOWN_DEVICE;
}

export function summarizeUserAgent(userAgent: string | null | undefined): UserAgentSummary {
  if (!userAgent) {
    return { deviceModel: UNKNOWN_DEVICE, browser: UNKNOWN_BROWSER, os: UNKNOWN_OS };
  }
  return {
    deviceModel: parseDeviceModel(userAgent),
    browser: parseBrowser(userAgent),
    os: parseOs(userAgent),
  };
}
