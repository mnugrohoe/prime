"use client";

import { createContext, useContext } from "react";
import type { Device } from "@/lib/device-detect";

// The device the server picked (lib/device.ts), for client parts that differ by device, such as a form
// opening as a bottom sheet on a phone. Desktop when no provider is around.

const DeviceContext = createContext<Device>("desktop");

export function DeviceProvider({ device, children }: { device: Device; children: React.ReactNode }) {
  return <DeviceContext value={device}>{children}</DeviceContext>;
}

export const useDevice = () => useContext(DeviceContext);
