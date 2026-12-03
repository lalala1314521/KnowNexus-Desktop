//! macOS 原生应用菜单（WP-02）。
//!
//! Windows/Linux 的无边框窗口不使用系统菜单：前端自绘菜单栏
//! （`frontend/src/v2/components/desktop/AppMenuBar.tsx`）读取同一份命令定义。
//! 这里只负责 macOS 原生菜单：菜单项 id 与 `frontend/src/v2/app/commands.ts`
//! 的 `CommandId` 一一对应；点击后通过 `knownexus://menu` 事件把 id 交回前端，
//! 由同一个 `COMMANDS` 注册表执行，避免菜单、快捷键与命令面板出现两套动作。
//!
//! 说明：本文件在非 macOS 平台也会参与编译（`builder` 模块），这样
//! `cargo check` 能持续检查 macOS 专属构建代码；Windows/Linux 运行时不会调用它。

use tauri::AppHandle;

/// 原生菜单命令事件；必须与 `commands.ts` 的 `MENU_EVENT_NAME` 一致。
pub const MENU_EVENT: &str = "knownexus://menu";

/// 与 `commands.ts` 一致的命令 id：托盘等其它系统入口复用同一 id。
pub const COMMAND_HELP_ABOUT: &str = "help.about";
pub const COMMAND_APP_QUIT: &str = "app.quit";
pub const COMMAND_NAV_SETTINGS: &str = "nav.settings";
pub const COMMAND_NAV_SEARCH: &str = "nav.search";

/// 菜单项 id 目录；必须与 `commands.ts` 的 `CommandId` 保持同一集合。
pub const MENU_COMMAND_IDS: &[&str] = &[
    COMMAND_HELP_ABOUT,
    COMMAND_APP_QUIT,
    "file.newNote",
    "file.import",
    "file.search",
    "view.toggleTheme",
    "view.toggleSidebar",
    "view.zen",
    "nav.home",
    "nav.library",
    "nav.notes",
    "nav.ask",
    "nav.knowledge",
    "nav.galaxy",
    COMMAND_NAV_SEARCH,
    "nav.report",
    "nav.trash",
    COMMAND_NAV_SETTINGS,
    "help.shortcuts",
    "help.help",
    "help.logs",
];

mod builder {
    #![cfg_attr(not(target_os = "macos"), allow(dead_code))]

    use super::{
        COMMAND_APP_QUIT, COMMAND_HELP_ABOUT, COMMAND_NAV_SEARCH, COMMAND_NAV_SETTINGS,
    };
    use tauri::menu::{Menu, MenuBuilder, MenuItem, Submenu, SubmenuBuilder};
    use tauri::{Manager, Runtime};

    pub(super) struct MenuItemSpec {
        pub(super) id: &'static str,
        pub(super) label: &'static str,
        pub(super) accelerator: Option<&'static str>,
    }

    /// 应用菜单里的自定义项：关于与退出。其余标准项（隐藏 / 隐藏其他 / 全部显示）
    /// 交给系统预置项，不占用命令 id。
    pub(super) const APP_MENU_EXTRA_IDS: &[&str] = &[COMMAND_HELP_ABOUT, COMMAND_APP_QUIT];

    pub(super) const FILE_ITEMS: &[MenuItemSpec] = &[
        MenuItemSpec {
            id: "file.newNote",
            label: "新建笔记",
            accelerator: None,
        },
        MenuItemSpec {
            id: "file.import",
            label: "放入资料",
            accelerator: Some("CmdOrCtrl+U"),
        },
    ];

    pub(super) const EDIT_ITEMS: &[MenuItemSpec] = &[MenuItemSpec {
        id: "file.search",
        label: "全局搜索",
        accelerator: Some("CmdOrCtrl+K"),
    }];

    pub(super) const VIEW_ITEMS: &[MenuItemSpec] = &[
        MenuItemSpec {
            id: "view.toggleTheme",
            label: "切换主题",
            accelerator: None,
        },
        MenuItemSpec {
            id: "view.toggleSidebar",
            label: "折叠或展开侧边栏",
            accelerator: Some("CmdOrCtrl+\\"),
        },
        MenuItemSpec {
            id: "view.zen",
            label: "专注模式",
            accelerator: None,
        },
    ];

    pub(super) const GO_ITEMS: &[MenuItemSpec] = &[
        MenuItemSpec {
            id: "nav.home",
            label: "探索首页",
            accelerator: None,
        },
        MenuItemSpec {
            id: "nav.library",
            label: "书架与资料",
            accelerator: None,
        },
        MenuItemSpec {
            id: "nav.notes",
            label: "笔记工作室",
            accelerator: None,
        },
        MenuItemSpec {
            id: "nav.ask",
            label: "伴读工作台",
            accelerator: None,
        },
        MenuItemSpec {
            id: "nav.knowledge",
            label: "线索白板",
            accelerator: None,
        },
        MenuItemSpec {
            id: "nav.galaxy",
            label: "概念星图",
            accelerator: None,
        },
        MenuItemSpec {
            id: COMMAND_NAV_SEARCH,
            label: "全文检索",
            accelerator: None,
        },
        MenuItemSpec {
            id: "nav.report",
            label: "学习统计",
            accelerator: None,
        },
        MenuItemSpec {
            id: "nav.trash",
            label: "回收站",
            accelerator: None,
        },
        MenuItemSpec {
            id: COMMAND_NAV_SETTINGS,
            label: "工作台设置",
            accelerator: None,
        },
    ];

    pub(super) const HELP_ITEMS: &[MenuItemSpec] = &[
        MenuItemSpec {
            id: "help.shortcuts",
            label: "快捷键速查表",
            accelerator: None,
        },
        MenuItemSpec {
            id: "help.help",
            label: "帮助与使用指南",
            accelerator: None,
        },
        MenuItemSpec {
            id: "help.logs",
            label: "打开日志目录",
            accelerator: None,
        },
    ];

    /// 菜单实际构建出的全部命令 id（测试用它校验 `MENU_COMMAND_IDS` 没有漂移）。
    #[cfg(test)]
    pub(super) fn all_command_ids() -> Vec<&'static str> {
        let groups: [&[MenuItemSpec]; 5] = [FILE_ITEMS, EDIT_ITEMS, VIEW_ITEMS, GO_ITEMS, HELP_ITEMS];
        let mut ids: Vec<&'static str> = groups
            .iter()
            .flat_map(|items| items.iter().map(|spec| spec.id))
            .collect();
        ids.extend(APP_MENU_EXTRA_IDS.iter().copied());
        ids
    }

    fn build_submenu<R: Runtime, M: Manager<R>>(
        manager: &M,
        title: &str,
        items: &[MenuItemSpec],
    ) -> tauri::Result<Submenu<R>> {
        let mut builder = SubmenuBuilder::new(manager, title);
        for spec in items {
            let item = MenuItem::with_id(manager, spec.id, spec.label, true, spec.accelerator)?;
            builder = builder.item(&item);
        }
        builder.build()
    }

    fn build_app_submenu<R: Runtime, M: Manager<R>>(manager: &M) -> tauri::Result<Submenu<R>> {
        let about = MenuItem::with_id(
            manager,
            APP_MENU_EXTRA_IDS[0],
            "关于 KnowNexus",
            true,
            None::<&str>,
        )?;
        let quit = MenuItem::with_id(
            manager,
            APP_MENU_EXTRA_IDS[1],
            "退出 KnowNexus",
            true,
            Some("CmdOrCtrl+Q"),
        )?;
        SubmenuBuilder::new(manager, "KnowNexus")
            .item(&about)
            .separator()
            .hide()
            .hide_others()
            .show_all()
            .separator()
            .item(&quit)
            .build()
    }

    /// 构建 macOS 全局菜单栏；非 macOS 平台也会编译此函数（从未调用）。
    pub(super) fn build_app_menu<R: Runtime, M: Manager<R>>(manager: &M) -> tauri::Result<Menu<R>> {
        let app_submenu = build_app_submenu(manager)?;
        let file_submenu = build_submenu(manager, "文件", FILE_ITEMS)?;
        let edit_submenu = build_submenu(manager, "编辑", EDIT_ITEMS)?;
        let view_submenu = build_submenu(manager, "视图", VIEW_ITEMS)?;
        let go_submenu = build_submenu(manager, "转到", GO_ITEMS)?;
        let help_submenu = build_submenu(manager, "帮助", HELP_ITEMS)?;

        MenuBuilder::new(manager)
            .item(&app_submenu)
            .item(&file_submenu)
            .item(&edit_submenu)
            .item(&view_submenu)
            .item(&go_submenu)
            .item(&help_submenu)
            .build()
    }
}

/// 安装 macOS 原生菜单；菜单只发命令事件，具体动作由前端 COMMANDS 执行。
#[cfg(target_os = "macos")]
pub fn setup_app_menu(app: &AppHandle) -> tauri::Result<()> {
    use tauri::Emitter;

    let menu = builder::build_app_menu(app)?;
    let _ = app.set_menu(menu)?;
    app.on_menu_event(|app_handle, event| {
        let id = event.id().as_ref();
        if !MENU_COMMAND_IDS.contains(&id) {
            return;
        }
        // 菜单是应用级入口：动作统一作用在主工作台，避免独立窗口各自改动状态。
        crate::window::focus_main_window(app_handle);
        if let Err(err) =
            app_handle.emit_to(crate::window::MAIN_WINDOW_LABEL, MENU_EVENT, id)
        {
            eprintln!("[KnowNexus] 菜单命令转发失败 ({id}): {err}");
        }
    });
    Ok(())
}

/// Windows/Linux 保留前端自绘菜单栏；这里只做启动期自检，不安装系统菜单。
#[cfg(not(target_os = "macos"))]
pub fn setup_app_menu(_app: &AppHandle) -> tauri::Result<()> {
    debug_assert_eq!(MENU_EVENT, "knownexus://menu");
    debug_assert!(!MENU_COMMAND_IDS.is_empty());
    debug_assert!(MENU_COMMAND_IDS.contains(&"app.quit"));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{builder, COMMAND_NAV_SEARCH, MENU_COMMAND_IDS, MENU_EVENT};
    use std::collections::HashSet;

    #[test]
    fn menu_ids_match_the_built_menu_and_are_unique() {
        let mut built = builder::all_command_ids();
        assert!(
            !built.is_empty(),
            "macOS 菜单至少应包含一条命令，否则 MENU_COMMAND_IDS 与实际菜单会脱节"
        );
        built.sort_unstable();
        let unique: HashSet<&str> = built.iter().copied().collect();
        assert_eq!(unique.len(), built.len(), "菜单命令 id 不能重复");

        let mut catalogue: Vec<&str> = MENU_COMMAND_IDS.to_vec();
        catalogue.sort_unstable();
        assert_eq!(
            catalogue, built,
            "menu.rs 的 MENU_COMMAND_IDS 必须与菜单实际构建出的 id 集合一致"
        );
    }

    #[test]
    fn menu_ids_follow_namespaced_command_convention() {
        for id in MENU_COMMAND_IDS {
            let parts: Vec<&str> = id.split('.').collect();
            assert_eq!(parts.len(), 2, "命令 id 必须形如 group.action: {id}");
            assert!(
                !parts[0].is_empty() && !parts[1].is_empty(),
                "命令 id 的命名空间与动作都不能为空: {id}"
            );
            assert!(
                id.chars()
                    .all(|ch| ch.is_ascii_alphanumeric() || ch == '.' || ch == '-'),
                "命令 id 只能使用 ASCII 字母、数字、点和连字符: {id}"
            );
        }
    }

    #[test]
    fn menu_event_name_is_stable_and_namespaced() {
        assert_eq!(MENU_EVENT, "knownexus://menu");
        assert!(MENU_EVENT.starts_with("knownexus://"));
    }

    #[test]
    fn menu_covers_required_wp02_commands() {
        assert_eq!(COMMAND_NAV_SEARCH, "nav.search");
        for id in [
            "file.newNote",
            "file.import",
            "file.search",
            "view.toggleTheme",
            "view.toggleSidebar",
            "view.zen",
            "nav.home",
            "nav.library",
            "nav.notes",
            "nav.ask",
            "nav.knowledge",
            "nav.galaxy",
            COMMAND_NAV_SEARCH,
            "nav.report",
            "nav.trash",
            "nav.settings",
            "help.shortcuts",
            "help.help",
            "help.logs",
            "help.about",
            "app.quit",
        ] {
            assert!(
                MENU_COMMAND_IDS.contains(&id),
                "WP-02 要求的命令 {id} 必须出现在 macOS 原生菜单中"
            );
        }
    }
}
