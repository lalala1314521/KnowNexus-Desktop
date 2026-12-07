/**
 * 统一命令中枢（WP-02）。
 *
 * 应用菜单（Windows/Linux 自绘、macOS 原生）、全局快捷键、命令面板与 `?`
 * 快捷键速查表都从 COMMANDS 读取命令定义；新增或调整命令只改这一处。
 * macOS 原生菜单的菜单项 id 位于 `src-tauri/src/menu.rs`，必须与本文件的
 * CommandId 保持一致（两处都按同一组字符串字面量维护）。
 *
 * 命令只编排既有能力：路由跳转复用 React Router 的 navigate，界面状态复用
 * uiStore，桌面能力复用 desktopBridge；不在这里重新实现业务逻辑。
 */
import { api } from "../../api";
import { desktopBridge, isTauriDesktop } from "../lib/desktopBridge";
import { useUiStore } from "../stores/uiStore";

export type CommandGroup = "文件" | "编辑" | "视图" | "转到" | "帮助";

/** 菜单栏与快捷键速查表共用的分组顺序。 */
export const COMMAND_GROUPS: readonly CommandGroup[] = [
  "文件",
  "编辑",
  "视图",
  "转到",
  "帮助",
];

export type CommandId =
  | "file.newNote"
  | "file.import"
  | "file.search"
  | "view.toggleTheme"
  | "view.toggleSidebar"
  | "view.zen"
  | "nav.home"
  | "nav.library"
  | "nav.notes"
  | "nav.ask"
  | "nav.knowledge"
  | "nav.galaxy"
  | "nav.search"
  | "nav.report"
  | "nav.trash"
  | "nav.settings"
  | "help.shortcuts"
  | "help.help"
  | "help.logs"
  | "help.about"
  | "app.quit";

export type CommandContext = {
  navigate: (path: string) => void;
  pathname: string;
};

export type CommandDef = {
  id: CommandId;
  label: string;
  group: CommandGroup;
  /** 快捷键速查表中对行为的补充说明；缺省时展示 label。 */
  description?: string;
  /** 导航命令对应的路由路径；供 CommandPalette 等目录统一消费。 */
  route?: string;
  /** 展示用快捷键（Windows/Linux 基线）；由 accelerator / chord 自动生成。 */
  shortcut: string | null;
  /** 注册用快捷键，例如 "CmdOrCtrl+K"；AppShell 按此匹配 keydown。 */
  accelerator?: string;
  /** `g` 和弦，例如 { prefix: "g", key: "h" }。 */
  chord?: { prefix: string; key: string };
  /** 焦点在输入框 / 可编辑区域时是否仍然响应（默认只响应明确的全局命令）。 */
  allowInEditable?: boolean;
  /** 是否阻止浏览器默认行为，默认 true；专注模式退出等无需拦截的场景显式关闭。 */
  preventDefault?: boolean;
  /** 快捷键派发时的附加条件（菜单点击不受此限制）。 */
  when?: (ctx: CommandContext) => boolean;
  run: (ctx: CommandContext) => void | Promise<void>;
};

export type CommandSpec = Omit<CommandDef, "shortcut">;

/** `g` 和弦的前缀键；和弦只在无修饰键、非输入状态下生效。 */
export const CHORD_PREFIX = "g";

/** Rust 菜单事件名；menu.rs 使用同一字符串。 */
export const MENU_EVENT_NAME = "knownexus://menu";

function ui() {
  return useUiStore.getState();
}

function closeTransientPanels(): void {
  const state = ui();
  if (state.commandOpen) state.setCommandOpen(false);
  if (state.shortcutSheetOpen) state.setShortcutSheetOpen(false);
}

function navigateTo(ctx: CommandContext, path: string): void {
  closeTransientPanels();
  ctx.navigate(path);
}

function navigationCommand(
  id: CommandId,
  label: string,
  route: string,
  chordKey?: string,
): CommandSpec {
  return {
    id,
    label,
    group: "转到",
    route,
    chord: chordKey ? { prefix: CHORD_PREFIX, key: chordKey } : undefined,
    run: (ctx) => navigateTo(ctx, route),
  };
}

const COMMAND_SPECS: CommandSpec[] = [
  // 文件
  {
    id: "file.newNote",
    label: "新建笔记",
    group: "文件",
    description: "打开笔记工作室并新建一篇笔记",
    run: (ctx) => navigateTo(ctx, "/notes?new=1"),
  },
  {
    id: "file.import",
    label: "放入资料",
    group: "文件",
    description: "放入新资料（文件 / 网页 / 随手记）",
    accelerator: "CmdOrCtrl+U",
    allowInEditable: true,
    run: () => {
      closeTransientPanels();
      ui().setImportOpen(true);
    },
  },
  {
    id: "app.quit",
    label: "退出 KnowNexus",
    group: "文件",
    description: "退出应用并安全关停本地服务",
    accelerator: "CmdOrCtrl+Q",
    allowInEditable: true,
    run: () => {
      void desktopBridge.app.quit();
    },
  },

  // 编辑
  {
    id: "file.search",
    label: "全局搜索",
    group: "编辑",
    description: "打开全局搜索与命令面板",
    accelerator: "CmdOrCtrl+K",
    allowInEditable: true,
    run: () => {
      closeTransientPanels();
      ui().setCommandOpen(true);
    },
  },

  // 视图
  {
    id: "view.toggleTheme",
    label: "切换主题",
    group: "视图",
    description: "在浅色与深色外观之间切换",
    run: () => ui().toggleTheme(),
  },
  {
    id: "view.toggleSidebar",
    label: "折叠或展开侧边栏",
    group: "视图",
    description: "折叠或展开桌面左侧边栏",
    accelerator: "CmdOrCtrl+\\",
    allowInEditable: true,
    run: () => ui().toggleSidebar(),
  },
  {
    id: "view.zen",
    label: "专注模式",
    group: "视图",
    description: "进入或退出专注模式（隐藏侧边栏与顶部菜单，按 Esc 退出）",
    run: () => {
      const state = ui();
      const next = !state.zenMode;
      state.setZenMode(next);
      state.pushToast({
        kind: "info",
        title: next ? "已进入专注模式" : "已退出专注模式",
        description: next ? "已隐藏侧边栏与顶部菜单，按 Esc 或点右下角按钮可随时退出。" : undefined,
      });
    },
  },

  // 转到
  navigationCommand("nav.home", "探索首页", "/", "h"),
  navigationCommand("nav.library", "书架与资料", "/sources", "l"),
  navigationCommand("nav.notes", "笔记工作室", "/notes", "n"),
  navigationCommand("nav.ask", "伴读工作台", "/ask", "a"),
  navigationCommand("nav.knowledge", "线索白板", "/knowledge", "k"),
  navigationCommand("nav.galaxy", "概念星图", "/galaxy", "g"),
  navigationCommand("nav.search", "全文检索", "/search", "f"),
  navigationCommand("nav.report", "学习统计", "/report", "p"),
  navigationCommand("nav.trash", "回收站", "/trash"),
  navigationCommand("nav.settings", "工作台设置", "/settings", "s"),

  // 帮助
  {
    id: "help.shortcuts",
    label: "快捷键速查表",
    group: "帮助",
    description: "打开或关闭快捷键速查表",
    accelerator: "?",
    run: () => {
      const state = ui();
      if (state.commandOpen) state.setCommandOpen(false);
      state.setShortcutSheetOpen(!state.shortcutSheetOpen);
    },
  },
  {
    id: "help.help",
    label: "帮助与使用指南",
    group: "帮助",
    description: "打开使用指南与空间协作说明",
    run: (ctx) => navigateTo(ctx, "/settings?tab=about#guide"),
  },
  {
    id: "help.logs",
    label: "打开日志目录",
    group: "帮助",
    description: "在系统文件管理器中定位本地日志目录",
    run: async () => {
      closeTransientPanels();
      if (!isTauriDesktop()) {
        ui().pushToast({
          kind: "info",
          title: "仅桌面端支持打开本地目录",
          description: "可在「设置 → 关于」复制脱敏诊断信息。",
        });
        return;
      }
      try {
        const info = await api.systemInfo();
        if (!info.log_dir) {
          throw new Error("日志目录尚未就绪");
        }
        const opened = await desktopBridge.fs.revealInFileManager(info.log_dir);
        if (!opened) throw new Error("无法在文件管理器中打开日志目录");
      } catch (err) {
        ui().pushToast({
          kind: "error",
          title: "无法打开日志目录",
          description: err instanceof Error ? err.message : "请稍后重试。",
        });
      }
    },
  },
  {
    id: "help.about",
    label: "关于 KnowNexus",
    group: "帮助",
    description: "查看版本信息、目录路径与诊断快照",
    run: (ctx) => navigateTo(ctx, "/settings?tab=about"),
  },
];

function formatAcceleratorTokens(accelerator: string, isMac: boolean): string[] {
  return accelerator
    .split("+")
    .map((rawToken) => rawToken.trim())
    .filter((token) => token.length > 0)
    .map((token) => {
      const lower = token.toLowerCase();
      if (lower === "cmdorctrl" || lower === "cmdorcontrol") return isMac ? "⌘" : "Ctrl";
      if (lower === "cmd") return isMac ? "⌘" : "Ctrl";
      if (lower === "ctrl" || lower === "control") return isMac ? "⌃" : "Ctrl";
      if (lower === "alt" || lower === "option") return isMac ? "⌥" : "Alt";
      if (lower === "shift") return isMac ? "⇧" : "Shift";
      if (lower === "escape") return "Esc";
      return token;
    });
}

function computeShortcut(spec: CommandSpec): string | null {
  if (spec.chord) {
    return `${spec.chord.prefix.toUpperCase()} ${spec.chord.key.toUpperCase()}`;
  }
  if (!spec.accelerator) return null;
  const tokens = formatAcceleratorTokens(spec.accelerator, false);
  return tokens.length > 0 ? tokens.join("+") : null;
}

/** 命令注册表；菜单、快捷键派发与速查表都以它为准。 */
export const COMMANDS: CommandDef[] = COMMAND_SPECS.map((spec) => ({
  ...spec,
  shortcut: computeShortcut(spec),
}));

/** 全部带路由的导航命令（保持注册顺序，供 CommandPalette 等目录统一消费）。 */
const NAVIGATION_COMMANDS: readonly CommandSpec[] = COMMANDS.filter(
  (command) => typeof command.route === "string" && command.route.length > 0,
);

export function getNavigationCommands(): readonly CommandSpec[] {
  return NAVIGATION_COMMANDS;
}

export function getCommandById(id: CommandId): CommandSpec | undefined {
  return COMMANDS.find((command) => command.id === id);
}

export function commandsInGroup(group: CommandGroup): CommandDef[] {
  return COMMANDS.filter((command) => command.group === group);
}

export function findCommandById(id: string): CommandDef | undefined {
  return COMMANDS.find((command) => command.id === id);
}

/** 快捷键速查表用的按键 token（macOS 自动显示 ⌘ / ⌥ / ⇧）。 */
export function formatShortcutKeys(
  command: Pick<CommandDef, "accelerator" | "chord">,
  isMac: boolean,
): string[] {
  if (command.chord) {
    return [command.chord.prefix.toUpperCase(), command.chord.key.toUpperCase()];
  }
  if (!command.accelerator) return [];
  return formatAcceleratorTokens(command.accelerator, isMac);
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

type AcceleratorSpec = {
  mod: boolean;
  alt: boolean;
  key: string;
};

function parseAccelerator(accelerator: string): AcceleratorSpec | null {
  const tokens = accelerator
    .split("+")
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
  const key = tokens[tokens.length - 1];
  if (!key) return null;

  let mod = false;
  let alt = false;
  for (const token of tokens.slice(0, -1)) {
    const lower = token.toLowerCase();
    if (
      lower === "cmdorctrl" ||
      lower === "cmdorcontrol" ||
      lower === "cmd" ||
      lower === "meta" ||
      lower === "ctrl" ||
      lower === "control"
    ) {
      mod = true;
    } else if (lower === "alt" || lower === "option") {
      alt = true;
    } else if (lower === "shift") {
      continue;
    } else {
      return null;
    }
  }

  return { mod, alt, key: key.toLowerCase() };
}

function matchesAccelerator(accelerator: string, event: KeyboardEvent): boolean {
  const spec = parseAccelerator(accelerator);
  if (!spec) return false;
  // 与既有行为保持一致：Windows/Linux 用 Ctrl，macOS 用 Cmd，两者任一按下都算。
  const modPressed = event.ctrlKey || event.metaKey;
  if (spec.mod !== modPressed) return false;
  if (spec.alt !== event.altKey) return false;
  return event.key.toLowerCase() === spec.key;
}

/** 处理 `g` 和弦的第二段按键；未命中返回 undefined。 */
export function findChordCommand(key: string): CommandDef | undefined {
  const lower = key.toLowerCase();
  return COMMANDS.find(
    (command) =>
      command.chord !== undefined &&
      command.chord.prefix.toLowerCase() === CHORD_PREFIX &&
      command.chord.key.toLowerCase() === lower,
  );
}

function reportCommandFailure(command: Pick<CommandSpec, "id">, error: unknown): void {
  console.error(`[KnowNexus] 命令 ${command.id} 执行失败`, error);
}

/** 执行命令；命令内部的异常只记录日志，不影响应用壳继续响应。 */
export function runCommand(command: CommandSpec, ctx: CommandContext): void {
  try {
    void Promise.resolve(command.run(ctx)).catch((error: unknown) => {
      reportCommandFailure(command, error);
    });
  } catch (error) {
    reportCommandFailure(command, error);
  }
}

/** 按菜单事件 id 执行命令；未知 id（例如占位或旧版本菜单）会被忽略。 */
export function runCommandById(id: string, ctx: CommandContext): boolean {
  const command = findCommandById(id);
  if (!command) return false;
  runCommand(command, ctx);
  return true;
}

/**
 * 全局 keydown 派发：先按 accelerator 匹配 COMMANDS，再根据输入焦点与 `when`
 * 决定是否执行。返回命中的命令，未命中返回 null，调用方可以继续处理其它键。
 */
export function dispatchKeyboardCommand(
  event: KeyboardEvent,
  ctx: CommandContext,
): CommandDef | null {
  if (event.defaultPrevented) return null;
  const typing = isTypingTarget(event.target);

  for (const command of COMMANDS) {
    if (!command.accelerator) continue;
    if (!matchesAccelerator(command.accelerator, event)) continue;
    if (command.when && !command.when(ctx)) return null;
    if (typing && !command.allowInEditable) return null;
    if (command.preventDefault !== false) event.preventDefault();
    runCommand(command, ctx);
    return command;
  }

  return null;
}

type TauriMenuEvent = {
  payload: string;
};

type TauriEventGlobals = {
  __TAURI__?: {
    event?: {
      listen?: (
        event: string,
        handler: (event: TauriMenuEvent) => void,
      ) => Promise<() => void>;
    };
  };
};

/**
 * 订阅 Rust 原生菜单事件（macOS）。事件只投递主窗口，避免独立工作区窗口重复执行。
 */
export function subscribeMenuCommandEvents(
  handler: (commandId: string) => void,
): () => void {
  if (!isTauriDesktop() || typeof window === "undefined") return () => {};
  const listen = (window as unknown as TauriEventGlobals).__TAURI__?.event?.listen;
  if (!listen) return () => {};

  let disposed = false;
  let unlisten: (() => void) | null = null;
  void listen(MENU_EVENT_NAME, (event) => {
    if (typeof event.payload !== "string" || event.payload.length === 0) return;
    handler(event.payload);
  })
    .then((fn) => {
      if (disposed) fn();
      else unlisten = fn;
    })
    .catch(() => {
      // 事件插件在测试或非 Tauri 环境不可用时保持静默。
    });

  return () => {
    disposed = true;
    if (unlisten) {
      unlisten();
      unlisten = null;
    }
  };
}
