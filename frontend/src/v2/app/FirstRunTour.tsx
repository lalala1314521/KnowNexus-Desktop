import { useState } from "react";
import { BookOpen, Network, Plus, Search, Sparkles } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Dialog, DialogContent } from "../components/ui/Dialog";
import { useUiStore } from "../stores/uiStore";

export const ONBOARDED_KEY = "nexus-v2:onboarded";

const STEPS = [
  {
    icon: BookOpen,
    title: "第一步 · 放入你的资料与论文",
    description:
      "支持拖拽 PDF、DOCX、Markdown、网页与视频字幕，也支持扫描本地笔记文件夹。原件与全文索引均保存在本机，帮你把散落各处的材料收归统一书架。",
    tip: "随时按 Ctrl+U 或把文件拖到窗口任意处即可导入。",
  },
  {
    icon: Network,
    title: "第二步 · 深度阅读、划线与空间串联",
    description:
      "在阅读器（含 PDF 原件）中划词与框选批注，在「笔记工作室」用 [[双链]] 与 #标签# 串联想法，或在「线索白板」与「概念星图」中自由分组编排、洞察跨文档联系。",
    tip: "示例流程：放入资料 → 划词批注或生成脉络 → 点击白板卡片直跳原文定位。",
  },
  {
    icon: Search,
    title: "第三步 · 全文秒搜与 AI 深度伴读",
    description:
      "按 Ctrl+K 一次检索资料正文、随记、划线、白板与空间；在「AI 伴读」中锁定资料范围提问并附带原文精确引用，打通阅读与吸收闭环。",
    tip: "你可以在「设置 → 关于」随时重新打开本引导。",
  },
] as const;

export function markOnboarded(): void {
  try {
    window.localStorage.setItem(ONBOARDED_KEY, "1");
  } catch {
    // Ignore storage restrictions.
  }
}

export function isOnboarded(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDED_KEY) === "1";
  } catch {
    return true;
  }
}

export function FirstRunTour() {
  const open = useUiStore((s) => s.onboardingOpen);
  const setOpen = useUiStore((s) => s.setOnboardingOpen);
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const [stepIndex, setStepIndex] = useState(0);

  const step = STEPS[stepIndex] ?? STEPS[0];
  const Icon = step.icon;
  const isLast = stepIndex === STEPS.length - 1;

  const closeTour = () => {
    markOnboarded();
    setOpen(false);
    setStepIndex(0);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closeTour();
        else setOpen(true);
      }}
    >
      <DialogContent
        title="欢迎来到脉络 KnowNexus"
        description={`快速上手引导 · 第 ${stepIndex + 1} / ${STEPS.length} 步`}
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-default)] p-4 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{step.title}</h3>
            </div>
            <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">{step.description}</p>
            <p className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[var(--warm)] shrink-0" />
              <span>{step.tip}</span>
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {STEPS.map((s, idx) => (
                <span
                  key={s.title}
                  className={
                    idx === stepIndex
                      ? "h-1.5 w-6 rounded-full bg-[var(--accent)] transition-all"
                      : "h-1.5 w-1.5 rounded-full bg-[var(--border-strong)]"
                  }
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {!isLast ? (
                <>
                  <Button size="sm" variant="ghost" onClick={closeTour}>
                    跳过
                  </Button>
                  {stepIndex > 0 ? (
                    <Button size="sm" variant="outline" onClick={() => setStepIndex((i) => Math.max(0, i - 1))}>
                      上一步
                    </Button>
                  ) : null}
                  <Button size="sm" variant="primary" onClick={() => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}>
                    下一步
                  </Button>
                </>
              ) : (
                <>
                  <Button size="sm" variant="ghost" onClick={closeTour}>
                    先逛逛
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      closeTour();
                      setImportOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    放入第一份资料
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
