import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  COMMAND_GROUPS,
  commandsInGroup,
  runCommand,
  type CommandDef,
  type CommandGroup,
} from "../../app/commands";
import { cn } from "../../lib/cn";
import {
  desktopBridge,
  isDetachedWindow,
  isMacPlatform,
  isTauriDesktop,
  type RecentFileEntry,
} from "../../lib/desktopBridge";
import { useUiStore } from "../../stores/uiStore";

function hasBlockingOverlay(): boolean {
  const state = useUiStore.getState();
  return state.commandOpen || state.shortcutSheetOpen || state.importOpen;
}

function isModifierOnlyKey(key: string): boolean {
  return key === "Shift" || key === "Control" || key === "Meta" || key === "Alt" || key === "CapsLock";
}

/**
 * Windows / Linux 自绘应用菜单栏（WP-02）。
 *
 * 无边框窗口不使用系统菜单：这里用统一 COMMANDS 渲染“文件/编辑/视图/转到/帮助”，
 * 键盘可用（Alt 激活、左右切菜单、上下选择、Enter 执行、Esc 关闭）并把焦点归还
 * 给打开菜单前的控件。macOS 使用 Rust 原生菜单（src-tauri/src/menu.rs）。
 */
export function AppMenuBar() {
  const enabled = useMemo(() => isTauriDesktop() && !isMacPlatform() && !isDetachedWindow(), []);
  if (!enabled) return null;
  return <DesktopMenuBar />;
}

function DesktopMenuBar() {
  const navigate = useNavigate();
  const location = useLocation();

  const [barActive, setBarActive] = useState(false);
  const [openGroup, setOpenGroup] = useState<CommandGroup | null>(null);
  const [menuIndex, setMenuIndex] = useState(0);
  const [itemIndex, setItemIndex] = useState(0);
  const [recentFiles, setRecentFiles] = useState<RecentFileEntry[]>([]);

  useEffect(() => {
    if (openGroup !== "文件") return;
    let alive = true;
    void desktopBridge.fs.getRecentFiles().then((list) => {
      if (alive) setRecentFiles(list);
    });
    return () => {
      alive = false;
    };
  }, [openGroup]);

  const rootRef = useRef<HTMLElement | null>(null);
  const menuButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  // 悬停切换菜单后再按下鼠标时，不应把刚切换到的菜单关掉。
  const hoverOpenedRef = useRef(false);
  // 遵循桌面端标准 Alt 单击语义：仅当单独按下并释放 Alt（未组合任何其他键或点击）时才切菜单栏激活态。
  const altSoloRef = useRef(false);

  const menus = useMemo(
    () =>
      COMMAND_GROUPS.map((group) => ({ group, commands: commandsInGroup(group) })).filter(
        (menu) => menu.commands.length > 0,
      ),
    [],
  );

  const openCommands = useMemo(() => {
    if (!openGroup) return [] as CommandDef[];
    return menus.find((menu) => menu.group === openGroup)?.commands ?? [];
  }, [menus, openGroup]);

  const context = () => ({ navigate, pathname: location.pathname });

  const focusMenuButton = (index: number) => {
    window.requestAnimationFrame(() => menuButtonRefs.current[index]?.focus());
  };

  const closeMenu = (restoreFocus: boolean) => {
    setBarActive(false);
    setOpenGroup(null);
    setItemIndex(0);
    hoverOpenedRef.current = false;
    const previous = restoreFocusRef.current;
    restoreFocusRef.current = null;
    if (restoreFocus && previous && previous.isConnected) previous.focus();
  };

  const openMenuAt = (index: number) => {
    const target = menus[index];
    if (!target) return;
    if (!barActive) {
      const focused = document.activeElement;
      restoreFocusRef.current = focused instanceof HTMLElement ? focused : null;
    }
    setBarActive(true);
    setMenuIndex(index);
    setOpenGroup(target.group);
    setItemIndex(0);
  };

  const activateBar = () => {
    if (hasBlockingOverlay()) return;
    const focused = document.activeElement;
    restoreFocusRef.current = focused instanceof HTMLElement ? focused : null;
    setBarActive(true);
    setOpenGroup(null);
    setMenuIndex(0);
    setItemIndex(0);
    focusMenuButton(0);
  };

  const executeCommand = (command: CommandDef) => {
    closeMenu(true);
    runCommand(command, context());
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Alt") {
        if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
          if (!event.repeat) {
            altSoloRef.current = true;
          }
        } else {
          altSoloRef.current = false;
        }
        return;
      }

      // 只要在按住 Alt 期间按下任意其他键（如 Alt+←/→ 历史导航），立即取消单击语义。
      altSoloRef.current = false;

      if (!barActive) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (openGroup !== null) {
          setOpenGroup(null);
          setItemIndex(0);
          focusMenuButton(menuIndex);
        } else {
          closeMenu(true);
        }
        return;
      }

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        // Alt+←/→ 保留给应用壳的浏览历史，菜单只在未按 Alt 时接管方向键。
        if (event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        const delta = event.key === "ArrowRight" ? 1 : -1;
        const nextIndex = (menuIndex + delta + menus.length) % menus.length;
        setMenuIndex(nextIndex);
        if (openGroup !== null) {
          setOpenGroup(menus[nextIndex]?.group ?? null);
          setItemIndex(0);
        }
        focusMenuButton(nextIndex);
        return;
      }

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        const down = event.key === "ArrowDown";
        if (openGroup === null) {
          openMenuAt(menuIndex);
          if (!down && openCommands.length > 0) {
            setItemIndex(openCommands.length - 1);
          }
          return;
        }
        if (openCommands.length === 0) return;
        const delta = down ? 1 : -1;
        setItemIndex((current) => (current + delta + openCommands.length) % openCommands.length);
        return;
      }

      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        if (openGroup === null) {
          openMenuAt(menuIndex);
          return;
        }
        const command = openCommands[itemIndex];
        if (command) executeCommand(command);
        return;
      }

      if (event.key === "Tab") {
        event.preventDefault();
        closeMenu(true);
        return;
      }

      if (isModifierOnlyKey(event.key)) return;

      // 其它按键：收起菜单，让应用继续处理（例如 ? 打开速查表、g 开始和弦）。
      closeMenu(true);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Alt" || !altSoloRef.current) return;
      altSoloRef.current = false;
      event.preventDefault();
      event.stopPropagation();
      if (barActive) closeMenu(true);
      else activateBar();
    };

    const cancelAltSolo = () => {
      altSoloRef.current = false;
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", cancelAltSolo);
    window.addEventListener("mousedown", cancelAltSolo, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", cancelAltSolo);
      window.removeEventListener("mousedown", cancelAltSolo, true);
    };
  }, [barActive, openGroup, menuIndex, itemIndex, menus, openCommands, location.pathname]);

  useEffect(() => {
    if (!barActive) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && rootRef.current?.contains(target)) return;
      closeMenu(false);
    };
    const onWindowBlur = () => closeMenu(false);
    document.addEventListener("mousedown", onPointerDown, true);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("mousedown", onPointerDown, true);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [barActive]);

  return (
    <nav
      ref={rootRef}
      data-tauri-drag-region=""
      aria-label="应用菜单"
      onDoubleClick={(event) => {
        if (event.target === event.currentTarget) {
          void desktopBridge.window.toggleMaximize();
        }
      }}
      style={{ paddingRight: 116 }}
      className="hidden md:flex relative z-40 h-9 shrink-0 items-center gap-0.5 px-3 bg-transparent select-none"
    >
      {menus.map((menu, index) => {
        const expanded = openGroup === menu.group;
        const highlighted = expanded || (barActive && openGroup === null && menuIndex === index);
        return (
          <div key={menu.group} className="relative">
            <button
              ref={(element) => {
                menuButtonRefs.current[index] = element;
              }}
              type="button"
              aria-haspopup="menu"
              aria-expanded={expanded}
              aria-controls={expanded ? `app-menu-panel-${index}` : undefined}
              title={`${menu.group}菜单`}
              onMouseDown={(event) => {
                event.preventDefault();
                if (expanded && !hoverOpenedRef.current) {
                  setOpenGroup(null);
                  setItemIndex(0);
                  return;
                }
                hoverOpenedRef.current = false;
                openMenuAt(index);
              }}
              onMouseEnter={() => {
                if (barActive && openGroup !== null && openGroup !== menu.group) {
                  hoverOpenedRef.current = true;
                  openMenuAt(index);
                }
              }}
              onClick={(event) => {
                // 键盘 Enter/Space 触发的 click 没有鼠标点击计数；鼠标路径在 mousedown 处理。
                if (event.detail !== 0) return;
                if (expanded) {
                  setOpenGroup(null);
                  setItemIndex(0);
                  return;
                }
                openMenuAt(index);
              }}
              className={cn(
                "h-6 px-2 rounded-md text-xs transition-colors text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                highlighted && "bg-[var(--bg-active)] text-[var(--ink-primary)]",
              )}
            >
              {menu.group}
            </button>

            {expanded ? (
              <div
                id={`app-menu-panel-${index}`}
                role="menu"
                aria-label={`${menu.group}菜单`}
                data-glass-container="true"
                data-state="open"
                data-side="bottom"
                style={{ transformOrigin: "top left" }}
                className="v2-glass-surface v2-popover-content absolute left-0 top-full z-50 mt-1 min-w-52 rounded-xl p-1.5"
              >
                {menu.commands.map((command, commandIndex) => {
                  const active = barActive && openGroup !== null && itemIndex === commandIndex;
                  return (
                    <button
                      key={command.id}
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        executeCommand(command);
                      }}
                      onMouseEnter={() => setItemIndex(commandIndex)}
                      className={cn(
                        "w-full h-8 px-2.5 rounded-lg flex items-center gap-3 text-left text-xs transition-colors text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] focus:outline-none",
                        active && "bg-[var(--bg-active)] text-[var(--ink-primary)]",
                      )}
                    >
                      <span className="flex-1 truncate">{command.label}</span>
                      {command.shortcut ? (
                        <span className="shrink-0 text-xs text-[var(--ink-muted)] tabular-nums">
                          {command.shortcut}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
                {menu.group === "文件" && recentFiles.length > 0 ? (
                  <>
                    <div className="my-1 border-t border-[var(--border-default)]" />
                    <div className="px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)]">
                      最近打开
                    </div>
                    {recentFiles.map((file) => (
                      <button
                        key={file.path}
                        type="button"
                        role="menuitem"
                        disabled={!file.exists}
                        title={file.exists ? file.path : `文件已不存在：${file.path}`}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          if (!file.exists) return;
                          closeMenu(true);
                          void desktopBridge.fs.openRecentFile(file.path);
                        }}
                        className="w-full h-7 px-2.5 rounded-lg flex items-center gap-2 text-left text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <span className="flex-1 truncate">{file.title}</span>
                        {!file.exists ? (
                          <span className="shrink-0 text-xs text-[var(--ink-muted)]">已失效</span>
                        ) : null}
                      </button>
                    ))}
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
