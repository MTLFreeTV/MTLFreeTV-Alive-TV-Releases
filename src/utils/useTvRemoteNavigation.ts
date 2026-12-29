import { useEffect } from 'react';

interface TvRemoteNavigationOptions {
  onBack?: () => boolean; // Return true if handled
  onChannelUp?: () => void;
  onChannelDown?: () => void;
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[role="button"]:not([aria-disabled="true"])',
  '[tabindex="0"]',
].join(', ');

function isVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getActiveScope(): HTMLElement {
  // If a fixed modal overlay is open, scope D-pad navigation to the topmost modal
  const fixedOverlays = Array.from(
    document.querySelectorAll<HTMLElement>('.fixed.inset-0')
  ).filter((el) => isVisible(el));

  if (fixedOverlays.length > 0) {
    return fixedOverlays[fixedOverlays.length - 1];
  }
  return document.body;
}

function getFocusableElements(scope: HTMLElement): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) =>
    isVisible(el)
  );
}

function findNextSpatialElement(
  current: HTMLElement,
  direction: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
  candidates: HTMLElement[]
): HTMLElement | null {
  const currRect = current.getBoundingClientRect();
  const currCx = currRect.left + currRect.width / 2;
  const currCy = currRect.top + currRect.height / 2;

  let bestEl: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of candidates) {
    if (el === current) continue;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const dx = cx - currCx;
    const dy = cy - currCy;

    let primaryDist = 0;
    let secondaryDist = 0;
    let isValidDirection = false;
    let hasAxisOverlap = false;

    if (direction === 'ArrowRight') {
      isValidDirection = rect.left >= currRect.right - 8 || dx > 12;
      primaryDist = Math.max(0, rect.left - currRect.right) + Math.max(0, dx * 0.2);
      secondaryDist = Math.abs(dy);
      hasAxisOverlap = rect.bottom > currRect.top + 4 && rect.top < currRect.bottom - 4;
    } else if (direction === 'ArrowLeft') {
      isValidDirection = rect.right <= currRect.left + 8 || dx < -12;
      primaryDist = Math.max(0, currRect.left - rect.right) + Math.max(0, -dx * 0.2);
      secondaryDist = Math.abs(dy);
      hasAxisOverlap = rect.bottom > currRect.top + 4 && rect.top < currRect.bottom - 4;
    } else if (direction === 'ArrowDown') {
      isValidDirection = rect.top >= currRect.bottom - 8 || dy > 12;
      primaryDist = Math.max(0, rect.top - currRect.bottom) + Math.max(0, dy * 0.2);
      secondaryDist = Math.abs(dx);
      hasAxisOverlap = rect.right > currRect.left + 4 && rect.left < currRect.right - 4;
    } else if (direction === 'ArrowUp') {
      isValidDirection = rect.bottom <= currRect.top + 8 || dy < -12;
      primaryDist = Math.max(0, currRect.top - rect.bottom) + Math.max(0, -dy * 0.2);
      secondaryDist = Math.abs(dx);
      hasAxisOverlap = rect.right > currRect.left + 4 && rect.left < currRect.right - 4;
    }

    if (!isValidDirection) continue;

    // Strongly favor aligned candidates on the perpendicular axis (classic Android TV Leanback feel)
    const alignmentPenalty = hasAxisOverlap ? secondaryDist * 0.65 : secondaryDist * 2.8 + 120;
    const score = primaryDist + alignmentPenalty;

    if (score < bestScore) {
      bestScore = score;
      bestEl = el;
    }
  }

  return bestEl;
}

/**
 * Enables Android TV, Firestick, and Bluetooth remote spatial D-pad navigation
 * across the entire web application.
 */
export function useTvRemoteNavigation({
  onBack,
  onChannelUp,
  onChannelDown,
}: TvRemoteNavigationOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'TEXTAREA' ||
          (target.tagName === 'INPUT' &&
            !['range', 'checkbox', 'radio', 'button', 'submit'].includes(
              (target as HTMLInputElement).type
            )));

      // Firestick / Android TV Back Button
      if (
        e.key === 'Escape' ||
        e.key === 'GoBack' ||
        e.key === 'BrowserBack' ||
        (e.key === 'Backspace' && !isTextInput)
      ) {
        if (onBack && onBack()) {
          e.preventDefault();
          return;
        }
      }

      // Remote Channel Up / Down buttons
      if (e.key === 'ChannelUp' || e.key === 'PageUp') {
        if (onChannelUp) {
          e.preventDefault();
          onChannelUp();
        }
        return;
      }

      if (e.key === 'ChannelDown' || e.key === 'PageDown') {
        if (onChannelDown) {
          e.preventDefault();
          onChannelDown();
        }
        return;
      }

      // Let fullscreen video player handle its own arrows if in fullscreen
      if (document.fullscreenElement) {
        return;
      }

      // Spatial D-Pad navigation
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        // Inside text inputs, allow Left/Right cursor editing, only hijack Up/Down to leave input
        if (isTextInput && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          return;
        }
        // Inside range slider, allow Left/Right slider adjustment
        if (
          target?.tagName === 'INPUT' &&
          (target as HTMLInputElement).type === 'range' &&
          (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
        ) {
          return;
        }

        const scope = getActiveScope();
        const focusables = getFocusableElements(scope);
        if (focusables.length === 0) return;

        const active = document.activeElement as HTMLElement | null;
        if (!active || active === document.body || !scope.contains(active)) {
          e.preventDefault();
          focusables[0].focus();
          focusables[0].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
          return;
        }

        const next = findNextSpatialElement(active, e.key, focusables);
        if (next) {
          e.preventDefault();
          next.focus();
          next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        }
      }

      // Firestick Select / OK key on custom role="button" elements
      if ((e.key === 'Enter' || e.key === ' ' || e.key === 'Select') && target) {
        if (target.getAttribute('role') === 'button' && target.tagName !== 'BUTTON') {
          e.preventDefault();
          target.click();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack, onChannelUp, onChannelDown]);
}
