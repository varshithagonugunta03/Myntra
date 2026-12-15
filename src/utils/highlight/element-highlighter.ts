import { Locator, Page } from '@playwright/test';
import { HighlightRuntimeConfig } from '@config/env.config';
import {
  BannerOptions,
  DragPairHighlightOptions,
  HighlightKind,
  HighlightOptions,
} from '@app-types/highlight.types';

interface PaletteEntry {
  border: string;
  glow: string;
  bg: string;
  badgeBg: string;
}

const PALETTE: Record<HighlightKind, PaletteEntry> = {
  action: {
    border: '#ff4d00',
    glow: 'rgba(255, 77, 0, 0.38)',
    bg: 'rgba(255, 77, 0, 0.08)',
    badgeBg: '#ff4d00',
  },
  hover: {
    border: '#7c3aed',
    glow: 'rgba(124, 58, 237, 0.36)',
    bg: 'rgba(124, 58, 237, 0.08)',
    badgeBg: '#7c3aed',
  },
  drag: {
    border: '#0284c7',
    glow: 'rgba(2, 132, 199, 0.36)',
    bg: 'rgba(2, 132, 199, 0.08)',
    badgeBg: '#0284c7',
  },
  assert: {
    border: '#059669',
    glow: 'rgba(5, 150, 105, 0.36)',
    bg: 'rgba(5, 150, 105, 0.08)',
    badgeBg: '#059669',
  },
  navigation: {
    border: '#0d9488',
    glow: 'rgba(13, 148, 136, 0.34)',
    bg: 'rgba(13, 148, 136, 0.12)',
    badgeBg: '#0d9488',
  },
  wait: {
    border: '#d97706',
    glow: 'rgba(217, 119, 6, 0.34)',
    bg: 'rgba(217, 119, 6, 0.12)',
    badgeBg: '#d97706',
  },
  error: {
    border: '#dc2626',
    glow: 'rgba(220, 38, 38, 0.45)',
    bg: 'rgba(220, 38, 38, 0.12)',
    badgeBg: '#dc2626',
  },
};

const OVERLAY_IDS = {
  style: 'pw-field-highlight-style',
  primaryBox: 'pw-field-highlight-overlay',
  primaryBadge: 'pw-field-highlight-badge',
  secondaryBox: 'pw-field-highlight-secondary-overlay',
  secondaryBadge: 'pw-field-highlight-secondary-badge',
  banner: 'pw-page-highlight-banner',
} as const;

export class ElementHighlighter {
  private readonly isActive: boolean;

  constructor(
    private readonly page: Page,
    private readonly isHeaded: boolean,
    private readonly config: HighlightRuntimeConfig,
  ) {
    this.isActive =
      this.config.enabled && (this.isHeaded || process.env.HIGHLIGHT_FIELDS === 'true');
  }

  public get active(): boolean {
    return this.isActive;
  }

  public get boundPage(): Page {
    return this.page;
  }

  /**
   * Creates an ElementHighlighter bound to a new Page (e.g. popup or new tab) using the same config.
   */
  public forPage(targetPage: Page): ElementHighlighter {
    if (targetPage === this.page) return this;
    return new ElementHighlighter(targetPage, this.isHeaded, this.config);
  }

  /**
   * Highlights a Locator (including elements inside a FrameLocator, since boundingBox() returns
   * top-viewport coordinates that render directly on the host page without touching iframe DOM).
   */
  public async highlight(locator: Locator, options: HighlightOptions): Promise<void> {
    if (!this.isActive || this.page.isClosed()) return;

    const kind = options.kind ?? 'action';
    if (kind === 'assert' && !this.config.highlightAssertions) return;

    const holdMs = options.holdMs ?? this.config.durationMs;
    const palette = PALETTE[kind];

    try {
      let box = await locator.boundingBox({ timeout: 1500 }).catch(() => null);
      const viewport = this.page.viewportSize();
      const needsScroll =
        !box ||
        (viewport !== null && (box.y < 0 || box.y + box.height > viewport.height));

      if (needsScroll) {
        await locator.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => undefined);
        box = await locator.boundingBox({ timeout: 3000 }).catch(() => null);
      }
      if (!box || box.width <= 0 || box.height <= 0) return;

      await this.renderElementOverlay(
        {
          box,
          label: options.label,
          palette,
          boxId: OVERLAY_IDS.primaryBox,
          badgeId: OVERLAY_IDS.primaryBadge,
          dashed: false,
        },
        OVERLAY_IDS.style,
      );

      if (holdMs > 0) {
        await this.page.waitForTimeout(holdMs);
      }
      if (!options.sticky) {
        await this.clearElementOverlays();
      }
    } catch {
      // Ignore transient DOM errors caused by immediate page navigation or closing.
    }
  }

  /**
   * Highlights both source and drop-target elements simultaneously before a drag-and-drop interaction.
   */
  public async highlightDragPair(
    source: Locator,
    target: Locator,
    options: DragPairHighlightOptions,
  ): Promise<void> {
    if (!this.isActive || this.page.isClosed()) return;

    const palette = PALETTE.drag;
    try {
      await source.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => undefined);
      const sourceBox = await source.boundingBox({ timeout: 3000 }).catch(() => null);
      const targetBox = await target.boundingBox({ timeout: 3000 }).catch(() => null);

      if (sourceBox && sourceBox.width > 0 && sourceBox.height > 0) {
        await this.renderElementOverlay(
          {
            box: sourceBox,
            label: `DRAG · ${options.sourceLabel}`,
            palette,
            boxId: OVERLAY_IDS.primaryBox,
            badgeId: OVERLAY_IDS.primaryBadge,
            dashed: false,
          },
          OVERLAY_IDS.style,
        );
      }

      if (targetBox && targetBox.width > 0 && targetBox.height > 0) {
        await this.renderElementOverlay(
          {
            box: targetBox,
            label: `DROP TARGET · ${options.targetLabel}`,
            palette,
            boxId: OVERLAY_IDS.secondaryBox,
            badgeId: OVERLAY_IDS.secondaryBadge,
            dashed: true,
          },
          OVERLAY_IDS.style,
        );
      }

      const holdMs = options.holdMs ?? this.config.durationMs;
      if (holdMs > 0) {
        await this.page.waitForTimeout(holdMs);
      }
    } catch {
      // Ignore transient DOM errors during navigation.
    }
  }

  /**
   * Displays a top-right page-level toast banner (for navigation, reload, back/forward, tab switch,
   * native dialog outcomes, async waits, and top-level errors).
   */
  public async showBanner(options: BannerOptions): Promise<void> {
    if (!this.isActive || this.page.isClosed()) return;

    const kind = options.kind ?? 'navigation';
    const palette = PALETTE[kind];
    const holdMs = options.holdMs ?? this.config.toastDurationMs;

    try {
      await this.page.evaluate(
        ({ label, colors, ids }) => {
          if (!document.body) return;

          if (!document.getElementById(ids.style)) {
            const style = document.createElement('style');
            style.id = ids.style;
            style.textContent = `
              @keyframes pwBannerSlideIn {
                from { transform: translateY(-8px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
              }
            `;
            document.head.appendChild(style);
          }

          let banner = document.getElementById(ids.banner);
          if (!banner) {
            banner = document.createElement('div');
            banner.id = ids.banner;
            document.body.appendChild(banner);
          }

          banner.textContent = label;
          Object.assign(banner.style, {
            position: 'fixed',
            top: '14px',
            right: '14px',
            zIndex: '2147483647',
            pointerEvents: 'none',
            padding: '7px 13px',
            borderRadius: '6px',
            backgroundColor: colors.badgeBg,
            color: '#ffffff',
            border: `2px solid rgba(255, 255, 255, 0.35)`,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontSize: '12px',
            fontWeight: '700',
            letterSpacing: '0.03em',
            maxWidth: '460px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            boxShadow: `0 6px 20px rgba(0, 0, 0, 0.28), 0 0 12px ${colors.glow}`,
            animation: 'pwBannerSlideIn 0.16s ease-out',
          });
        },
        { label: options.label, colors: palette, ids: OVERLAY_IDS },
      );

      if (holdMs > 0) {
        await this.page.waitForTimeout(holdMs);
      }
      if (!options.sticky) {
        await this.clearBanner();
      }
    } catch {
      // Ignore if page unloaded during toast lifecycle.
    }
  }

  /**
   * Flashes a red error highlight on an element (when available) or as a top-right banner
   * right before rethrowing so Playwright failure screenshots and videos capture the context.
   */
  public async flashError(message: string, locator?: Locator): Promise<void> {
    if (!this.isActive || this.page.isClosed()) return;
    const cleanMessage = message.replace(/\u001b\[[0-9;]*m/g, '');
    const compact = cleanMessage.replace(/\s+/g, ' ').trim().slice(0, 90);
    const label = `FAILED · ${compact}`;

    if (locator) {
      const box = await locator.boundingBox({ timeout: 800 }).catch(() => null);
      if (box && box.width > 0 && box.height > 0) {
        await this.highlight(locator, {
          label,
          kind: 'error',
          holdMs: Math.max(this.config.durationMs, 450),
          sticky: true,
        });
        return;
      }
    }

    await this.showBanner({
      label,
      kind: 'error',
      holdMs: Math.max(this.config.durationMs, 450),
      sticky: true,
    });
  }

  public async clearElementOverlays(): Promise<void> {
    if (!this.isActive || this.page.isClosed()) return;
    try {
      await this.page.evaluate((ids) => {
        document.getElementById(ids.primaryBox)?.remove();
        document.getElementById(ids.primaryBadge)?.remove();
        document.getElementById(ids.secondaryBox)?.remove();
        document.getElementById(ids.secondaryBadge)?.remove();
      }, OVERLAY_IDS);
    } catch {
      // Page may have navigated or closed.
    }
  }

  public async clearBanner(): Promise<void> {
    if (!this.isActive || this.page.isClosed()) return;
    try {
      await this.page.evaluate((bannerId) => {
        document.getElementById(bannerId)?.remove();
      }, OVERLAY_IDS.banner);
    } catch {
      // Page may have navigated or closed.
    }
  }

  public async clear(): Promise<void> {
    if (!this.isActive || this.page.isClosed()) return;
    try {
      await this.page.evaluate((ids) => {
        document.getElementById(ids.primaryBox)?.remove();
        document.getElementById(ids.primaryBadge)?.remove();
        document.getElementById(ids.secondaryBox)?.remove();
        document.getElementById(ids.secondaryBadge)?.remove();
        document.getElementById(ids.banner)?.remove();
      }, OVERLAY_IDS);
    } catch {
      // Page may have navigated or closed.
    }
  }

  private async renderElementOverlay(
    params: {
      box: { x: number; y: number; width: number; height: number };
      label: string;
      palette: PaletteEntry;
      boxId: string;
      badgeId: string;
      dashed: boolean;
    },
    styleId: string,
  ): Promise<void> {
    await this.page.evaluate(
      ({ rect, label, colors, boxId, badgeId, dashed, sId }) => {
        if (!document.body) return;

        if (!document.getElementById(sId)) {
          const style = document.createElement('style');
          style.id = sId;
          style.textContent = `
            @keyframes pwHighlightPulse {
              0% { transform: scale(1.02); opacity: 0.9; }
              50% { transform: scale(1); opacity: 1; }
              100% { transform: scale(1.01); opacity: 0.98; }
            }
          `;
          document.head.appendChild(style);
        }

        let overlay = document.getElementById(boxId);
        if (!overlay) {
          overlay = document.createElement('div');
          overlay.id = boxId;
          document.body.appendChild(overlay);
        }

        let badge = document.getElementById(badgeId);
        if (!badge) {
          badge = document.createElement('div');
          badge.id = badgeId;
          document.body.appendChild(badge);
        }

        const pad = 4;
        const left = Math.max(2, rect.x - pad);
        const top = Math.max(2, rect.y - pad);
        const width = rect.width + pad * 2;
        const height = rect.height + pad * 2;

        Object.assign(overlay.style, {
          position: 'fixed',
          pointerEvents: 'none',
          zIndex: '2147483646',
          borderRadius: '6px',
          boxSizing: 'border-box',
          left: `${left}px`,
          top: `${top}px`,
          width: `${width}px`,
          height: `${height}px`,
          border: `3px ${dashed ? 'dashed' : 'solid'} ${colors.border}`,
          backgroundColor: colors.bg,
          boxShadow: `0 0 0 4px ${colors.glow}, 0 0 18px ${colors.glow}`,
          animation: 'pwHighlightPulse 0.45s ease-in-out infinite alternate',
          transition: 'all 0.12s ease-out',
        });

        badge.textContent = label;
        const badgeTop = top > 28 ? top - 24 : top + height + 6;
        const badgeLeft = Math.min(window.innerWidth - 320, Math.max(4, left));

        Object.assign(badge.style, {
          position: 'fixed',
          pointerEvents: 'none',
          zIndex: '2147483647',
          padding: '3px 9px',
          borderRadius: '4px',
          backgroundColor: colors.badgeBg,
          color: '#ffffff',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          fontSize: '11px',
          fontWeight: '700',
          letterSpacing: '0.03em',
          whiteSpace: 'nowrap',
          maxWidth: '420px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.28)',
          top: `${badgeTop}px`,
          left: `${Math.max(4, badgeLeft)}px`,
        });
      },
      {
        rect: params.box,
        label: params.label,
        colors: params.palette,
        boxId: params.boxId,
        badgeId: params.badgeId,
        dashed: params.dashed,
        sId: styleId,
      },
    );
  }
}
