import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: ""
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "Erreur inattendue"
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Boundary error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let parsedReason = this.state.message;
      try {
        const obj = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (obj && obj.error) {
          parsedReason = `${obj.operationType ?? "op"} (${obj.path ?? "firestore"}): ${obj.error}`;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="min-h-screen w-full bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 pop-shadow flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="font-headline text-xl font-bold">kris&amp;her · Incident</span>
              <span className="font-label text-xs uppercase px-2.5 py-0.5 rounded-full bg-pop-pink text-light-on-background border border-light-on-background">
                Sécurité / Réseau
              </span>
            </div>
            <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
              {parsedReason}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
            >
              Recharger l&apos;atelier
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
