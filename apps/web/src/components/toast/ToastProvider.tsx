import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";

type ToastTone = "success" | "error";
type ToastMessage = {
  id: string;
  message: string;
  tone: ToastTone;
};
type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const api = useMemo<ToastApi>(() => {
    function show(message: string, tone: ToastTone): void {
      const id = crypto.randomUUID();
      setToasts((current) => [...current, { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 4_000);
    }
    return {
      success: (message) => show(message, "success"),
      error: (message) => show(message, "error"),
    };
  }, []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region" aria-live="polite" aria-label="Notifications">
        {toasts.map((toast) => (
          <div className={`toast toast-${toast.tone}`} key={toast.id} role={toast.tone === "error" ? "alert" : "status"}>
            <span>{toast.tone === "success" ? <Check /> : <X />}</span>
            <p>{toast.message}</p>
            <button aria-label="Dismiss notification" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}>
              <X />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
