// The window of `grafical view`: its size from the picture it shows, and the opening of it, in Chrome as an app
// window where Chrome is installed, else in the browser.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { BARS, MIN_WINDOW, SIDE } from "./view-page.ts";

/** The window before there is a picture, and the screen a window fits within, a small laptop's, in px. */
const NO_PICTURE = { width: 1200, height: 860 };
const SCREEN = { width: 1440, height: 900 };

/**
 * A window that fits the picture at its own size and the list of changes beside
 * it, shrunk to fit within 1440 x 900 (a small laptop screen), and never
 * smaller than 760 x 520. Without a picture yet: 1200 x 860.
 */
export function windowSize(picture?: { width: number; height: number }): {
  width: number;
  height: number;
} {
  if (picture === undefined || picture.width <= 0) return { ...NO_PICTURE };
  const room = { width: SCREEN.width - SIDE - BARS.width, height: SCREEN.height - BARS.height };
  const scale = Math.min(1, room.width / picture.width, room.height / picture.height);
  return {
    width: Math.max(MIN_WINDOW.width, Math.round(picture.width * scale + SIDE + BARS.width)),
    height: Math.max(MIN_WINDOW.height, Math.round(picture.height * scale + BARS.height)),
  };
}

/** Opens the page in a window without browser tabs where Chrome is installed, else in the browser. */
export function openWindow(url: string, size = windowSize()): void {
  const detached = (cmd: string, args: string[]) => {
    const p = spawn(cmd, args, { detached: true, stdio: "ignore" });
    p.on("error", () => {});
    p.unref();
  };
  if (process.platform === "darwin") {
    if (existsSync("/Applications/Google Chrome.app")) {
      detached("open", [
        "-na",
        "Google Chrome",
        "--args",
        `--app=${url}`,
        `--window-size=${size.width},${size.height}`,
      ]);
    } else detached("open", [url]);
  } else if (process.platform === "win32") {
    detached("cmd", ["/c", "start", "", url]);
  } else {
    detached("sh", [
      "-c",
      `google-chrome --app='${url}' --window-size=${size.width},${size.height} || chromium --app='${url}' --window-size=${size.width},${size.height} || xdg-open '${url}'`,
    ]);
  }
}
