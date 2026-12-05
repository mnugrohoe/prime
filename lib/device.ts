import "server-only";
import { cookies, headers } from "next/headers";
import { detectDevice, isDevice, DEVICE_COOKIE, type Device } from "./device-detect";

// Which UX a request gets (owner decision 2026-12-05, DESIGN.md §5): the server picks phone or desktop
// from the device, never from the window width, and sends only that one. Tablets get the phone UX.
// The owner can pin one in Settings → Profile; the choice is a cookie on that device.

export { DEVICE_COOKIE, type Device };

export async function getDevice(): Promise<Device> {
  const [jar, list] = await Promise.all([cookies(), headers()]);
  const pinned = jar.get(DEVICE_COOKIE)?.value;
  if (isDevice(pinned)) return pinned;
  return detectDevice(list.get("user-agent"), list.get("sec-ch-ua-mobile"));
}

/** The pinned choice, or "auto" when the device decides. */
export async function getDevicePreference(): Promise<Device | "auto"> {
  const pinned = (await cookies()).get(DEVICE_COOKIE)?.value;
  return isDevice(pinned) ? pinned : "auto";
}
