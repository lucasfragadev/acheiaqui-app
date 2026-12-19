import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { PanelActionDialog } from "../components/PanelActionDialog";
import { PanelNotice, type PanelNoticeState } from "../components/PanelNotice";

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel: string;
  tone?: "danger" | "default";
};

type Feedback = {
  success: (message: string) => void;
  error: (message: string) => void;
  /** Opens the confirmation dialog; resolves true if the person confirms. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const FeedbackContext = createContext<Feedback | null>(null);

/**
 * The app's notices (toast) and confirmations, in place of alert() and confirm().
 * Sits at the top of the tree: the notice stays visible even when the screen
 * that triggered it closes right after (for example, a saved form).
 */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<PanelNoticeState | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmOptions | null>(null);
  const resolveConfirm = useRef<((confirmed: boolean) => void) | null>(null);

  const closeNotice = useCallback(() => setNotice(null), []);

  const settleConfirm = useCallback((confirmed: boolean) => {
    resolveConfirm.current?.(confirmed);
    resolveConfirm.current = null;
    setPendingConfirm(null);
  }, []);

  const feedback = useMemo<Feedback>(
    () => ({
      success: (message) => setNotice({ message, type: "success" }),
      error: (message) => setNotice({ message, type: "error" }),
      confirm: (options) =>
        new Promise<boolean>((resolve) => {
          // a new request cancels the previous one, which would be left hanging
          resolveConfirm.current?.(false);
          resolveConfirm.current = resolve;
          setPendingConfirm(options);
        }),
    }),
    [],
  );

  return (
    <FeedbackContext.Provider value={feedback}>
      {children}
      <PanelNotice notice={notice} onClose={closeNotice} />
      <PanelActionDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ""}
        description={pendingConfirm?.description}
        confirmLabel={pendingConfirm?.confirmLabel ?? "Confirmar"}
        tone={pendingConfirm?.tone}
        onCancel={() => settleConfirm(false)}
        onConfirm={() => settleConfirm(true)}
      />
    </FeedbackContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFeedback() {
  const feedback = useContext(FeedbackContext);
  if (!feedback) {
    throw new Error("useFeedback precisa estar dentro do FeedbackProvider.");
  }
  return feedback;
}
