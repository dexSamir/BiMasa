import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

export const dialogChange = "bimasa:dialogchange";

export function Dialog({
  title,
  onClose,
  children,
  className = "",
  animated = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  animated?: boolean;
}) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const exiting = useRef<Animation>(null);
  useEffect(() => {
    const dialog = panel.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    document.dispatchEvent(new Event(dialogChange));
    return () => {
      exiting.current?.cancel();
      dialog?.close();
      document.dispatchEvent(new Event(dialogChange));
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);

  function dismiss() {
    const dialog = panel.current;
    if (!animated || !dialog || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onClose();
      return;
    }
    if (exiting.current) return;
    const current = getComputedStyle(dialog);
    const animation = dialog.animate(
      [{ opacity: current.opacity, translate: current.translate }, { opacity: 0, translate: "0 8px" }],
      { duration: 135, easing: "ease-out", fill: "forwards" },
    );
    exiting.current = animation;
    void animation.finished.then(onClose, () => {});
  }

  return (
    <dialog
      ref={panel}
      className={`dialog ${className}`}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="dialog-inner">
        <header className="dialog-header">
          <h2 id={heading}>{title}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label={t("close")}
            title={t("close")}
            onClick={dismiss}
          >
            <X size={19} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
