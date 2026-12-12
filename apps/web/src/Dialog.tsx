import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

export const dialogChange = "bimasa:dialogchange";

function anchorDialog(dialog: HTMLDialogElement, anchor: HTMLElement) {
  const desktop = matchMedia("(min-width: 601px)");
  const gap = 10;
  const inset = 12;
  function place() {
    if (!desktop.matches || !anchor.isConnected) {
      delete dialog.dataset.anchored;
      return;
    }
    const target = anchor.getBoundingClientRect();
    const { width, height } = dialog.getBoundingClientRect();
    const nextToRight = window.innerWidth - target.right >= width + gap + inset;
    const nextToLeft = target.left >= width + gap + inset;
    const left = nextToRight ? target.right + gap : nextToLeft ? target.left - width - gap : target.left + (target.width - width) / 2;
    const top = nextToRight || nextToLeft ? target.top + (target.height - height) / 2
      : target.bottom + height + gap + inset <= window.innerHeight ? target.bottom + gap : target.top - height - gap;
    dialog.style.setProperty("--dialog-left", `${Math.max(inset, Math.min(left, window.innerWidth - width - inset))}px`);
    dialog.style.setProperty("--dialog-top", `${Math.max(inset, Math.min(top, window.innerHeight - height - inset))}px`);
    dialog.dataset.anchored = "true";
  }
  place();
  const resize = new ResizeObserver(place);
  resize.observe(dialog);
  window.addEventListener("resize", place);
  return () => {
    resize.disconnect();
    window.removeEventListener("resize", place);
  };
}

export function Dialog({
  title,
  onClose,
  children,
  className = "",
  animated = false,
  anchor,
  headingIcon,
  headingContent,
  accessibleLabel,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  animated?: boolean;
  anchor?: HTMLElement;
  headingIcon?: ReactNode;
  headingContent?: ReactNode;
  accessibleLabel?: string;
}) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const exiting = useRef<Animation>(null);
  useEffect(() => {
    const dialog = panel.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    const stopAnchoring = dialog && anchor ? anchorDialog(dialog, anchor) : undefined;
    document.dispatchEvent(new Event(dialogChange));
    return () => {
      exiting.current?.cancel();
      stopAnchoring?.();
      dialog?.close();
      document.dispatchEvent(new Event(dialogChange));
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, [anchor]);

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
      aria-label={accessibleLabel}
      aria-labelledby={accessibleLabel ? undefined : heading}
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="dialog-inner">
        <header className="dialog-header">
          {headingIcon && <span className="dialog-heading-icon" aria-hidden="true">{headingIcon}</span>}
          <h2 id={heading}>{title}</h2>
          {headingContent}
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
