import { useLayoutEffect, useRef, type ReactNode } from "react";

interface EditorDialogProps {
  children: ReactNode;
  labelledBy: string;
  onDismiss: () => void;
}

export function EditorDialog({ children, labelledBy, onDismiss }: EditorDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      className="titlebar-no-drag glass-heavy m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl flex-col overflow-hidden rounded-3xl border border-border bg-card/90 p-0 text-foreground open:flex backdrop:bg-background/70 backdrop:backdrop-blur-sm"
    >
      {children}
    </dialog>
  );
}
