export type NotificationPermissionState = "granted" | "denied" | "default" | "unsupported";

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export function dispatchWebNotification(
  title: string,
  body: string,
  focusMode: "off" | "chill" | "deep",
  isImportantMention = false
): boolean {
  if (focusMode === "deep") return false;
  if (focusMode === "chill" && !isImportantMention) return false;
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission !== "granted") return false;

  try {
    new Notification(title, {
      body,
      icon: "/artwork/kris-mascot.jpg",
      badge: "/artwork/kris-mascot.jpg"
    });
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(isImportantMention ? [60, 40, 60] : 40);
    }
    return true;
  } catch {
    return false;
  }
}

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
};

let activeWakeLock: WakeLockSentinelLike | null = null;

export async function setScreenFocusWakeLock(enabled: boolean): Promise<boolean> {
  if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
    return false;
  }
  try {
    if (enabled) {
      if (!activeWakeLock || activeWakeLock.released) {
        const nav = navigator as unknown as {
          wakeLock: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
        };
        activeWakeLock = await nav.wakeLock.request("screen");
      }
      return true;
    }
    if (activeWakeLock && !activeWakeLock.released) {
      await activeWakeLock.release();
      activeWakeLock = null;
    }
    return false;
  } catch {
    return false;
  }
}

export async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire le fichier image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format image non reconnu."));
      img.onload = () => {
        const size = 144;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas indisponible."));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        let quality = 0.78;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        while (dataUrl.length > 32000 && quality > 0.35) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }
        if (dataUrl.length > 34500) {
          reject(new Error("Photo trop volumineuse après compression."));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
