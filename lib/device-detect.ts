// Pure device detection, kept apart from lib/device.ts so tests and the client can use it.

export type Device = "phone" | "desktop";
export const devices = ["phone", "desktop"] as const;
export const DEVICE_COOKIE = "prime_device";

export const isDevice = (value: unknown): value is Device => value === "phone" || value === "desktop";

// phones and tablets: Android tablets omit "Mobile" but keep "Android"; iPadOS Safari reports a Mac
// and so gets the desktop UX unless pinned to phone in Settings → Profile
const TOUCH_DEVICE = /Mobi|Android|iPhone|iPad|iPod|Tablet|Kindle|Silk|PlayBook|Opera Mini|IEMobile/i;

/** Phone for a phone or tablet, desktop otherwise. `mobileHint` is the `Sec-CH-UA-Mobile` header. */
export function detectDevice(userAgent: string | null, mobileHint: string | null): Device {
  if (mobileHint === "?1") return "phone";
  return userAgent && TOUCH_DEVICE.test(userAgent) ? "phone" : "desktop";
}
