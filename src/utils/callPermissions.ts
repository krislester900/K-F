export interface CallStreamResult {
  stream: MediaStream | null;
  audioGranted: boolean;
  videoGranted: boolean;
  /** User-facing explanation when something was denied/unavailable. */
  error?: string;
}

export function describeCallPermissionError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Permission micro/caméra refusée. Autorise l'accès dans les réglages du navigateur (icône cadenas) ou du téléphone, puis réessaie.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "Aucun micro ou caméra détecté sur cet appareil.";
    case "NotReadableError":
    case "AbortError":
      return "Le micro ou la caméra est déjà utilisé par une autre application. Ferme-la puis réessaie.";
    case "SecurityError":
      return "Appels impossibles ici : la page doit être en HTTPS pour accéder au micro/caméra.";
    default:
      return "Impossible d'accéder au micro/caméra pour l'appel.";
  }
}

/** Current permission state when the browser exposes it ("prompt" is fine: getUserMedia will ask). */
export async function queryCallPermissionState(kind: "microphone" | "camera"): Promise<PermissionState | "unknown"> {
  try {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return "unknown";
    const status = await navigator.permissions.query({ name: kind } as PermissionDescriptor);
    return status.state;
  } catch {
    return "unknown";
  }
}

/**
 * Ask for microphone (always) and camera (video calls) permissions.
 * On Android/Chrome this triggers the system permission dialog.
 * Falls back to audio-only for video calls when the camera is unavailable,
 * and returns a clear error when the microphone itself is refused.
 */
export async function acquireCallStream(mode: "audio" | "video"): Promise<CallStreamResult> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      audioGranted: false,
      videoGranted: false,
      error: "Micro/caméra non disponibles sur cet appareil ou ce navigateur."
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: mode === "video" ? { facingMode: "user" } : false
    });
    return {
      stream,
      audioGranted: stream.getAudioTracks().length > 0,
      videoGranted: stream.getVideoTracks().length > 0
    };
  } catch (error) {
    if (mode === "video") {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        return {
          stream: audioStream,
          audioGranted: audioStream.getAudioTracks().length > 0,
          videoGranted: false,
          error: `${describeCallPermissionError(error)} Appel lancé en audio uniquement.`
        };
      } catch {
        return { stream: null, audioGranted: false, videoGranted: false, error: describeCallPermissionError(error) };
      }
    }
    return { stream: null, audioGranted: false, videoGranted: false, error: describeCallPermissionError(error) };
  }
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((track) => {
    track.stop();
  });
}
