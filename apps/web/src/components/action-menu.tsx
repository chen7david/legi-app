import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { EllipsisVertical } from "lucide-react";

export type ActionMenuItem = {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  tone?: "default" | "danger";
};

const MENU_WIDTH = 196;
const MENU_EDGE_GAP = 12;
const ITEM_HEIGHT = 42;

export function ActionMenu({
  label,
  items,
  className = "",
}: {
  label: string;
  items: ActionMenuItem[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  function close(restoreFocus = false): void {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const trigger = triggerRef.current.getBoundingClientRect();
    const menuHeight = items.length * ITEM_HEIGHT + 12;
    const left = Math.min(
      window.innerWidth - MENU_WIDTH - MENU_EDGE_GAP,
      Math.max(MENU_EDGE_GAP, trigger.right - MENU_WIDTH),
    );
    const below = trigger.bottom + 7;
    const above = trigger.top - menuHeight - 7;
    const top = below + menuHeight <= window.innerHeight - MENU_EDGE_GAP
      ? below
      : Math.max(MENU_EDGE_GAP, above);
    setPosition({ left, top });
    requestAnimationFrame(() => {
      menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    });
  }, [items.length, open]);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent): void {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    }
    function dismissOnEscape(event: globalThis.KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      }
    }
    function dismissOnViewportChange(): void {
      close();
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismissOnEscape);
    window.addEventListener("resize", dismissOnViewportChange);
    window.addEventListener("scroll", dismissOnViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismissOnEscape);
      window.removeEventListener("resize", dismissOnViewportChange);
      window.removeEventListener("scroll", dismissOnViewportChange, true);
    };
  }, [open]);

  function select(item: ActionMenuItem): void {
    close();
    item.onSelect();
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const buttons = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const offset = event.key === "ArrowDown" ? 1 : -1;
      buttons[(current + offset + buttons.length) % buttons.length]?.focus();
    }
    if (event.key === "Home") {
      event.preventDefault();
      buttons[0]?.focus();
    }
    if (event.key === "End") {
      event.preventDefault();
      buttons.at(-1)?.focus();
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`action-menu-trigger ${open ? "is-open" : ""} ${className}`.trim()}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <EllipsisVertical />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          className="action-menu-popover"
          role="menu"
          aria-label={label}
          style={{ left: position.left, top: position.top }}
          onKeyDown={handleMenuKeyDown}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={item.tone === "danger" ? "is-danger" : ""}
              onClick={() => select(item)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
