interface WordTooltipActionHandlers {
  onInteract: () => void;
  onAnalyze: () => void;
  onSentenceAnalyze: () => void;
  onAudio: () => void;
  onAdd: () => void;
  onKnow: () => void;
}

type PointerAction = "analyze" | "sentence";

export interface WordTooltipActionBinding {
  shouldIgnoreWordHover: (event: MouseEvent) => boolean;
}

export function bindWordTooltipActions(
  tooltip: HTMLElement,
  handlers: WordTooltipActionHandlers,
): WordTooltipActionBinding {
  let pending: { pointerId: number; action: PointerAction } | null = null;
  let blockedPosition: { x: number; y: number } | null = null;

  const run = (action: PointerAction): void => {
    if (action === "analyze") handlers.onAnalyze();
    else handlers.onSentenceAnalyze();
  };

  tooltip.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    handlers.onInteract();
    const action = getPointerAction(event.target);
    if (!action) return;
    pending = { pointerId: event.pointerId, action };
    blockedPosition = null;
    event.preventDefault();
    event.stopPropagation();
    try { tooltip.setPointerCapture(event.pointerId); } catch { /* synthetic event */ }
  });

  tooltip.addEventListener("pointerup", event => {
    if (!pending || pending.pointerId !== event.pointerId) return;
    const action = pending.action;
    event.preventDefault();
    event.stopPropagation();
    blockedPosition = { x: event.clientX, y: event.clientY };
    try { tooltip.releasePointerCapture(event.pointerId); } catch { /* synthetic event */ }
    pending = null;
    run(action);
  });

  tooltip.addEventListener("pointercancel", event => {
    if (pending?.pointerId === event.pointerId) pending = null;
  });

  document.addEventListener("pointermove", event => {
    if (!blockedPosition || pending) return;
    if (Math.abs(event.clientX - blockedPosition.x) > 2 ||
      Math.abs(event.clientY - blockedPosition.y) > 2) blockedPosition = null;
  }, true);

  tooltip.addEventListener("mousedown", event => {
    if (!(event.target as Element).closest?.("button")) return;
    handlers.onInteract();
    event.preventDefault();
  });

  tooltip.addEventListener("click", event => {
    handlers.onInteract();
    const target = event.target as Element;
    if (target.closest(".enlearn-tooltip-audio")) handlers.onAudio();
    else if (target.closest(".enlearn-tooltip-analyze")) {
      if (event.detail === 0) handlers.onAnalyze();
    } else if (target.closest(".enlearn-tooltip-sentence-analyze")) {
      if (event.detail === 0) handlers.onSentenceAnalyze();
    } else if (target.closest(".enlearn-pill-add")) handlers.onAdd();
    else if (target.closest(".enlearn-pill-know")) handlers.onKnow();
  });

  return {
    shouldIgnoreWordHover: event => Boolean(pending) || Boolean(blockedPosition &&
      Math.abs(event.clientX - blockedPosition.x) <= 2 &&
      Math.abs(event.clientY - blockedPosition.y) <= 2),
  };
}

function getPointerAction(target: EventTarget | null): PointerAction | null {
  if (!(target instanceof Element)) return null;
  if (target.closest(".enlearn-tooltip-analyze")) return "analyze";
  if (target.closest(".enlearn-tooltip-sentence-analyze")) return "sentence";
  return null;
}
