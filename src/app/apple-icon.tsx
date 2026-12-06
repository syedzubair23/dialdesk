import { ImageResponse } from "next/og";
import { LogoMark } from "@/components/logo-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon for phones (callers often work from a phone). */
export default function AppleIcon() {
  return new ImageResponse(<LogoMark size={180} />, size);
}
