import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { TutorialStep } from './tutorialSteps';

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface WelcomeModalProps {
  isOpen: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export const TutorialWelcomeModal: React.FC<WelcomeModalProps> = ({
  isOpen,
  onAccept,
  onDecline,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-welcome-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          GameBook App · Quick Tour
        </p>
        <h2
          id="tutorial-welcome-title"
          className="mt-1.5 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
        >
          Show tutorial?
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
          Take a short guided tour showing how to name a season, log and edit a sample shoot day,
          preview printable cards, and view your season summary.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onDecline}
            className="min-h-[42px] rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            No, skip
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="min-h-[42px] rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Yes, show tutorial
          </button>
        </div>
      </div>
    </div>
  );
};

interface SampleCleanupModalProps {
  isOpen: boolean;
  endedBySkip: boolean;
  onKeep: () => void;
  onRemove: () => void;
}

export const TutorialCleanupModal: React.FC<SampleCleanupModalProps> = ({
  isOpen,
  endedBySkip,
  onKeep,
  onRemove,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-cleanup-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {endedBySkip ? 'Tutorial Ended' : 'Tutorial Complete'}
        </p>
        <h2
          id="tutorial-cleanup-title"
          className="mt-1.5 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
        >
          Remove sample shoot day?
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
          Remove sample season data?
        </p>
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          You can restart the tutorial anytime from Settings.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onKeep}
            className="min-h-[42px] rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            Keep Sample Day
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="min-h-[42px] rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Remove Sample Day
          </button>
        </div>
      </div>
    </div>
  );
};

interface TutorialOverlayProps {
  step: TutorialStep;
  stepIndex: number;
  totalSteps: number;
  onPrev: () => void;
  onNext: () => void;
  onSkip: () => void;
}

const HIGHLIGHT_PAD = 8;
const VIEWPORT_MARGIN = 12;

function getStickyHeaderBottom(): number {
  const header = document.querySelector('header');
  if (!header) return 0;
  return Math.max(0, header.getBoundingClientRect().bottom);
}

function getBottomSafeOffset(): number {
  return window.innerWidth < 1024 ? 68 : 12;
}

function isEditableElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  step,
  stepIndex,
  totalSteps,
  onPrev,
  onNext,
  onSkip,
}) => {
  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);
  const [tooltipSize, setTooltipSize] = useState<{ width: number; height: number }>({
    width: 360,
    height: 220,
  });
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const activeElRef = useRef<HTMLElement | null>(null);

  const measureTarget = useCallback(() => {
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
    activeElRef.current = el;
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setTargetRect(null);
      return;
    }

    const top = Math.max(0, r.top - HIGHLIGHT_PAD);
    const left = Math.max(0, r.left - HIGHLIGHT_PAD);
    const right = Math.min(window.innerWidth, r.right + HIGHLIGHT_PAD);
    const bottom = Math.min(window.innerHeight, r.bottom + HIGHLIGHT_PAD);

    setTargetRect({
      top,
      left,
      width: Math.max(0, right - left),
      height: Math.max(0, bottom - top),
    });
  }, [step.target]);

  // Scroll the target element into comfortable view when changing step
  useEffect(() => {
    let rafId = 0;
    let settleTimer = 0;
    let retryTimer = 0;

    const scrollToTarget = (attempt = 0) => {
      const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
      if (!el) {
        if (attempt < 8) {
          retryTimer = window.setTimeout(() => scrollToTarget(attempt + 1), 60);
        } else {
          setTargetRect(null);
        }
        return;
      }

      const headerBottom = getStickyHeaderBottom();
      const bottomOffset = getBottomSafeOffset();
      const r = el.getBoundingClientRect();
      const isStickyHeaderTarget = Boolean(el.closest('header'));

      if (!isStickyHeaderTarget) {
        const visibleTop = headerBottom + 18;
        const visibleBottom = window.innerHeight - bottomOffset - 18;
        const targetHeight = r.height;

        if (r.top < visibleTop || r.bottom > visibleBottom) {
          let desiredTop = visibleTop;
          if (targetHeight < visibleBottom - visibleTop && step.scrollBlock === 'center') {
            desiredTop = visibleTop + (visibleBottom - visibleTop - targetHeight) / 2;
          }
          const delta = r.top - desiredTop;
          window.scrollBy({
            top: delta,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'auto'
              : 'smooth',
          });
        }
      } else {
        // Ensure top header elements are visible near top of page
        if (window.scrollY > 120) {
          window.scrollTo({
            top: 0,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'auto'
              : 'smooth',
          });
        }
      }

      rafId = window.requestAnimationFrame(measureTarget);
      settleTimer = window.setTimeout(measureTarget, 320);
    };

    // Wait a tick for tab content mount
    retryTimer = window.setTimeout(() => scrollToTarget(0), 40);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.clearTimeout(retryTimer);
    };
  }, [step.id, step.target, step.scrollBlock, measureTarget]);

  // Keep spotlight locked to target on scroll/resize/layout changes
  useEffect(() => {
    const onUpdate = () => measureTarget();
    window.addEventListener('resize', onUpdate);
    window.addEventListener('scroll', onUpdate, true);
    const interval = window.setInterval(onUpdate, 250);
    return () => {
      window.removeEventListener('resize', onUpdate);
      window.removeEventListener('scroll', onUpdate, true);
      window.clearInterval(interval);
    };
  }, [measureTarget]);

  // Measure rendered tooltip card size for smart placement
  useLayoutEffect(() => {
    if (!tooltipRef.current) return;
    const rect = tooltipRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setTooltipSize({ width: rect.width, height: rect.height });
    }
  }, [step.id, viewport.width]);

  // Keyboard navigation (skip when typing inside an input/textarea)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onSkip();
        return;
      }
      if (isEditableElement(e.target)) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        e.preventDefault();
        onPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNext, onPrev, onSkip, stepIndex]);

  // Compute tooltip position so it stays on screen and avoids covering the highlighted target
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;
  const isNarrow = viewport.width < 640;
  const bottomSafe = getBottomSafeOffset();
  const headerBottom = getStickyHeaderBottom();

  const maxCardWidth = Math.min(380, viewport.width - VIEWPORT_MARGIN * 2);

  let tooltipStyle: React.CSSProperties;
  if (!targetRect || isNarrow) {
    // Dock cleanly near bottom on phones (above mobile nav bar) unless target sits right at the bottom
    const targetInLowerHalf =
      targetRect !== null && targetRect.top > viewport.height * 0.52 && targetRect.height < viewport.height * 0.4;
    if (targetInLowerHalf && isNarrow) {
      tooltipStyle = {
        top: Math.max(VIEWPORT_MARGIN, headerBottom + 8),
        left: VIEWPORT_MARGIN,
        right: VIEWPORT_MARGIN,
      };
    } else {
      tooltipStyle = {
        bottom: isNarrow ? 'calc(env(safe-area-inset-bottom, 0px) + 8px)' : bottomSafe + 4,
        left: isNarrow
          ? 8
          : Math.max(VIEWPORT_MARGIN, (viewport.width - maxCardWidth) / 2),
        right: isNarrow ? 8 : undefined,
        width: isNarrow ? undefined : maxCardWidth,
      };
    }
  } else {
    const gap = 14;
    const spaceBelow = viewport.height - bottomSafe - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top - VIEWPORT_MARGIN;
    const spaceRight = viewport.width - VIEWPORT_MARGIN - (targetRect.left + targetRect.width);
    const spaceLeft = targetRect.left - VIEWPORT_MARGIN;

    const centeredLeft = Math.min(
      viewport.width - maxCardWidth - VIEWPORT_MARGIN,
      Math.max(VIEWPORT_MARGIN, targetRect.left + targetRect.width / 2 - maxCardWidth / 2)
    );

    if (spaceBelow >= tooltipSize.height + gap) {
      tooltipStyle = {
        top: targetRect.top + targetRect.height + gap,
        left: centeredLeft,
        width: maxCardWidth,
      };
    } else if (spaceAbove >= tooltipSize.height + gap) {
      tooltipStyle = {
        top: Math.max(VIEWPORT_MARGIN, targetRect.top - tooltipSize.height - gap),
        left: centeredLeft,
        width: maxCardWidth,
      };
    } else if (spaceRight >= maxCardWidth + gap) {
      const clampedTop = Math.min(
        viewport.height - bottomSafe - tooltipSize.height,
        Math.max(headerBottom + 12, targetRect.top + 8)
      );
      tooltipStyle = {
        top: clampedTop,
        left: targetRect.left + targetRect.width + gap,
        width: maxCardWidth,
      };
    } else if (spaceLeft >= maxCardWidth + gap) {
      const clampedTop = Math.min(
        viewport.height - bottomSafe - tooltipSize.height,
        Math.max(headerBottom + 12, targetRect.top + 8)
      );
      tooltipStyle = {
        top: clampedTop,
        left: targetRect.left - maxCardWidth - gap,
        width: maxCardWidth,
      };
    } else {
      // Very tall section spanning most of the viewport: dock cleanly at bottom-right
      tooltipStyle = {
        bottom: VIEWPORT_MARGIN + 8,
        right: VIEWPORT_MARGIN + 8,
        width: maxCardWidth,
      };
    }
  }

  return (
    <div className="no-print" aria-live="polite">
      {/* 4-panel dimmed scrim leaving the spotlight hole completely interactive */}
      {targetRect ? (
        <>
          <div
            aria-hidden="true"
            className="fixed left-0 right-0 top-0 z-40 bg-zinc-950/60 transition-opacity duration-200"
            style={{ height: Math.max(0, targetRect.top) }}
          />
          <div
            aria-hidden="true"
            className="fixed bottom-0 left-0 right-0 z-40 bg-zinc-950/60 transition-opacity duration-200"
            style={{ top: targetRect.top + targetRect.height }}
          />
          <div
            aria-hidden="true"
            className="fixed left-0 z-40 bg-zinc-950/60 transition-opacity duration-200"
            style={{
              top: targetRect.top,
              height: targetRect.height,
              width: Math.max(0, targetRect.left),
            }}
          />
          <div
            aria-hidden="true"
            className="fixed right-0 z-40 bg-zinc-950/60 transition-opacity duration-200"
            style={{
              top: targetRect.top,
              height: targetRect.height,
              left: targetRect.left + targetRect.width,
            }}
          />

          {/* Crisp non-blocking focus ring around the interactive cutout */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed z-40 rounded-2xl ring-2 ring-blue-500 ring-offset-2 ring-offset-transparent transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-zinc-950/55 transition-opacity duration-200"
        />
      )}

      {/* Positioned Tooltip Card */}
      <div
        ref={tooltipRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="tutorial-step-title"
        style={tooltipStyle}
        className="fixed z-50 rounded-2xl border border-zinc-200 bg-white p-3 shadow-2xl sm:p-5 dark:border-zinc-700 dark:bg-zinc-900"
      >
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <div className="min-w-0 text-[11px] font-medium text-zinc-500 sm:text-xs dark:text-zinc-400">
            <span>{step.sectionLabel}</span>
            <span aria-hidden="true" className="mx-1.5">
              ·
            </span>
            <span className="font-mono tabular-nums">
              Step {stepIndex + 1} of {totalSteps}
            </span>
          </div>

          <button
            type="button"
            onClick={onSkip}
            aria-label="Skip tutorial"
            className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 sm:h-8 sm:w-8 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h3
          id="tutorial-step-title"
          className="mt-1 text-sm font-semibold tracking-tight text-zinc-900 sm:mt-1.5 sm:text-base dark:text-zinc-100"
        >
          {step.title}
        </h3>
        <p className="mt-1 text-[13px] leading-snug text-zinc-600 sm:mt-1.5 sm:text-sm sm:leading-relaxed dark:text-zinc-300">
          {step.description}
        </p>

        {step.interactiveHint && (
          <p className="mt-1.5 text-xs font-medium text-blue-700 sm:mt-2.5 dark:text-blue-400">
            {step.interactiveHint}
          </p>
        )}

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-zinc-200 pt-2.5 sm:mt-4 sm:pt-3.5 dark:border-zinc-800">
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[34px] rounded-lg px-2 py-1 text-xs font-semibold text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 whitespace-nowrap sm:min-h-[38px] sm:px-2.5 sm:py-1.5 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={onPrev}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-40 whitespace-nowrap sm:min-h-[38px] sm:px-3 sm:py-1.5 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>

            <button
              type="button"
              onClick={onNext}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-blue-700 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap sm:min-h-[38px] sm:px-3.5 sm:py-1.5 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {isLast ? 'Finish' : 'Next'}
              {!isLast && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
