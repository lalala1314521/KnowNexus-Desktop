import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { MoreHorizontal } from "lucide-react";
import { PopoverContent } from "../../components/ui/Popover";
import {
  axis,
  createSdfOpticalEngine,
  OpticalFilterSvg,
  prefersReducedMotionNow,
  SPRINGS,
  stepSpring,
} from "../../components/tactile/optics";
import { paintTeardrop } from "../../components/tactile/optics/paintTeardrop";

type PickerProps = {
  trigger: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
};

export function ReaderDock({ children, open, onOpenChange }: {
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const controls = useId();
  return (
    <aside
      className="v2-plugin-dock"
      aria-label="阅读插件浮空岛坞"
      data-state={open ? "open" : "closed"}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented && event.currentTarget.contains(event.target as Node)) {
          onOpenChange(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="v2-dock-toggle"
        aria-label={open ? "收起阅读工具栏" : "展开阅读工具栏"}
        title={open ? "收起阅读工具栏" : "展开阅读工具栏"}
        aria-controls={controls}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      <TeardropSurface trigger={trigger} vertical>
        <div id={controls} className="v2-dock-tools" inert={!open} data-glass-container="true">
          {children}
        </div>
      </TeardropSurface>
    </aside>
  );
}

export function ComparePickerContent(props: PickerProps) {
  return (
    <PopoverContent
      side="left"
      align="center"
      sideOffset={12}
      collisionPadding={12}
      aria-label="选择对照资料"
      className="v2-compare-picker p-0"
    >
      <TeardropSurface {...props} />
    </PopoverContent>
  );
}

// Mount inside the portal so the focusable list is live before the first frame.
function TeardropSurface({ trigger, children, vertical = false }: PickerProps & { vertical?: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const filterId = "kn-reader-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const host = stage?.parentElement;
    const surface = surfaceRef.current;
    const button = trigger.current;
    if (!stage || !host || !surface || !button) return;
    const engine = createSdfOpticalEngine(stage, filterId, {
      motionPitch: 0.65,
      maxPitch: 1,
      uvMotionScale: 0.55,
    });
    if (!engine) return;

    const progress = axis(vertical && host.dataset.state === "open" ? 1 : 0);
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      frame = 0;
      const open = host.dataset.state === "open";
      const more = !prefersReducedMotionNow() && stepSpring(
        progress, open ? 1 : 0, open ? SPRINGS.teardropOpen : SPRINGS.teardropClose,
        last ? (now - last) / 1000 : 0.016,
      );
      last = now;
      if (!more || (open ? progress.x >= 1 : progress.x <= 0)) {
        progress.x = open ? 1 : 0;
        progress.v = 0;
        last = 0;
        delete host.dataset.liquid;
        surface.removeAttribute("style");
        return;
      }

      const rect = stage.getBoundingClientRect();
      const anchor = button.getBoundingClientRect();
      paintTeardrop(engine, surface, {
        btnSize: anchor.width,
        btnR: anchor.width / 2,
        btnX: anchor.left + anchor.width / 2 - rect.left,
        btnY: anchor.top + anchor.height / 2 - rect.top - rect.height / 2,
        stageH: rect.height,
        menuWidth: host.offsetWidth,
        menuH: host.offsetHeight,
        menuLeft: -stage.offsetLeft,
        menuTop: -stage.offsetTop,
        align: host.dataset.side === "right" ? "left" : "right",
      }, progress.x, "motion", false, { open, sideways: !vertical, vertical });
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (prefersReducedMotionNow()) {
        progress.x = host.dataset.state === "open" ? 1 : 0;
        progress.v = 0;
        return;
      }
      host.dataset.liquid = "true";
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const observer = new MutationObserver(start);
    observer.observe(host, { attributes: true, attributeFilter: ["data-state"] });
    if (!vertical) start();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      delete host.dataset.liquid;
      surface.removeAttribute("style");
    };
  }, [filterId, trigger, vertical]);

  return (
    <>
      <div ref={stageRef} aria-hidden="true" className="v2-picker-lens">
        <div className="kn-lg-lens-base" data-part="lensBase" />
        <canvas className="kn-lg-lens-rim" data-part="rim" />
        <OpticalFilterSvg filterId={filterId} width={496} height={560} stdDeviation={1.4} />
      </div>
      <div ref={surfaceRef} className={vertical ? "v2-dock-surface" : "v2-picker-surface p-3 space-y-2.5"}>
        {children}
      </div>
    </>
  );
}
