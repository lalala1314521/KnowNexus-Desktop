import { create } from "zustand";

export type DesktopContextMenuItem = {
  id: string;
  label?: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  separator?: boolean;
  onSelect?: () => void;
};

type ContextMenuState = {
  open: boolean;
  x: number;
  y: number;
  header?: string;
  items: DesktopContextMenuItem[];
  openMenu: (
    x: number,
    y: number,
    items: DesktopContextMenuItem[],
    header?: string,
  ) => void;
  closeMenu: () => void;
};

export const useContextMenuStore = create<ContextMenuState>((set) => ({
  open: false,
  x: 0,
  y: 0,
  header: undefined,
  items: [],

  openMenu: (x, y, items, header) => {
    const visibleItems = items.filter((item) => item.separator || Boolean(item.label));
    if (visibleItems.length === 0) return;
    set({
      open: true,
      x: Math.round(x),
      y: Math.round(y),
      header,
      items: visibleItems,
    });
  },

  closeMenu: () => set({ open: false, items: [], header: undefined }),
}));
