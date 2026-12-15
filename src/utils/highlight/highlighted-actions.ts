import path from 'node:path';
import { expect, Locator, Page } from '@playwright/test';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';

export class HighlightedActions {
  constructor(
    private page: Page,
    private highlighter: ElementHighlighter,
  ) {}

  /**
   * Rebinds this helper to a newly opened tab or popup Page and its ElementHighlighter.
   */
  public bindPage(page: Page, highlighter: ElementHighlighter): void {
    this.page = page;
    this.highlighter = highlighter;
  }

  public async click(locator: Locator, fieldName: string): Promise<void> {
    await this.runWithErrorHighlight(
      async () => {
        await locator.waitFor({ state: 'visible' });
        await this.highlighter.highlight(locator, {
          label: `CLICK · ${fieldName}`,
          kind: 'action',
          sticky: true,
        });
        await locator.click();
        await this.highlighter.clearElementOverlays();
      },
      `Click ${fieldName}`,
      locator,
    );
  }

  public async type(locator: Locator, text: string, fieldName: string): Promise<void> {
    await this.runWithErrorHighlight(
      async () => {
        await locator.waitFor({ state: 'visible' });
        await this.highlighter.highlight(locator, {
          label: `TYPE "${text}" · ${fieldName}`,
          kind: 'action',
          sticky: true,
        });
        await locator.click();
        await locator.fill('');
        await locator.pressSequentially(text, {
          delay: this.highlighter.active ? 35 : 0,
        });
        await this.highlighter.clearElementOverlays();
      },
      `Type "${text}" in ${fieldName}`,
      locator,
    );
  }

  public async clear(locator: Locator, fieldName: string): Promise<void> {
    await locator.waitFor({ state: 'visible' });
    await this.highlighter.highlight(locator, {
      label: `CLEAR · ${fieldName}`,
      kind: 'action',
      sticky: true,
    });
    await locator.click();
    await locator.fill('');
    await this.highlighter.clearElementOverlays();
  }

  public async pressKey(locator: Locator, key: string, fieldName: string): Promise<void> {
    await this.highlighter.highlight(locator, {
      label: `KEY [${key}] · ${fieldName}`,
      kind: 'action',
      sticky: true,
    });
    await locator.press(key);
    await this.highlighter.clearElementOverlays();
  }

  public async hover(locator: Locator, fieldName: string): Promise<void> {
    await this.runWithErrorHighlight(
      async () => {
        await locator.waitFor({ state: 'visible' });
        await this.highlighter.highlight(locator, {
          label: `HOVER · ${fieldName}`,
          kind: 'hover',
          sticky: true,
        });
        await locator.hover();
        await this.page.waitForTimeout(this.highlighter.active ? 250 : 100);
        await this.highlighter.clearElementOverlays();
      },
      `Hover ${fieldName}`,
      locator,
    );
  }

  public async selectOption(locator: Locator, optionValueOrLabel: string, fieldName: string): Promise<void> {
    await locator.waitFor({ state: 'visible' });
    await this.highlighter.highlight(locator, {
      label: `SELECT "${optionValueOrLabel}" · ${fieldName}`,
      kind: 'action',
      sticky: true,
    });
    await locator.selectOption(optionValueOrLabel);
    await this.highlighter.clearElementOverlays();
  }

  public async check(locator: Locator, fieldName: string): Promise<void> {
    await locator.waitFor({ state: 'visible' });
    await this.highlighter.highlight(locator, {
      label: `CHECK · ${fieldName}`,
      kind: 'action',
      sticky: true,
    });
    await locator.check();
    await this.highlighter.clearElementOverlays();
  }

  public async uncheck(locator: Locator, fieldName: string): Promise<void> {
    await locator.waitFor({ state: 'visible' });
    await this.highlighter.highlight(locator, {
      label: `UNCHECK · ${fieldName}`,
      kind: 'action',
      sticky: true,
    });
    await locator.uncheck();
    await this.highlighter.clearElementOverlays();
  }

  /**
   * Handles custom-styled checkboxes and radios where the native <input> is wrapped by a <label>.
   * Highlights the visible wrapper label while verifying the underlying input state.
   */
  public async tickCustomControl(
    visibleLabelLocator: Locator,
    inputLocator: Locator,
    fieldName: string,
    mode: 'CHECK' | 'SELECT RADIO' = 'CHECK',
    ensureVisible?: () => Promise<void>,
  ): Promise<void> {
    await this.runWithErrorHighlight(
      async () => {
        if (ensureVisible && !(await visibleLabelLocator.isVisible().catch(() => false))) {
          await ensureVisible();
        }
        await visibleLabelLocator.waitFor({ state: 'visible' });
        await this.highlighter.highlight(visibleLabelLocator, {
          label: `${mode} · ${fieldName}`,
          kind: 'action',
          sticky: true,
        });
        if (ensureVisible && !(await visibleLabelLocator.isVisible().catch(() => false))) {
          await ensureVisible();
        }
        await visibleLabelLocator.click();
        await expect(inputLocator, `${fieldName} should be checked`).toBeChecked();
        await this.highlighter.clearElementOverlays();
      },
      `${mode} ${fieldName}`,
      visibleLabelLocator,
    );
  }

  public async uploadFile(locator: Locator, filePath: string, fieldName: string): Promise<void> {
    const fileName = path.basename(filePath);
    await this.highlighter.highlight(locator, {
      label: `UPLOAD "${fileName}" · ${fieldName}`,
      kind: 'action',
      sticky: true,
    });
    await locator.setInputFiles(filePath);
    await this.highlighter.clearElementOverlays();
  }

  public async dragAndDrop(
    source: Locator,
    target: Locator,
    sourceLabel: string,
    targetLabel: string,
  ): Promise<void> {
    await source.waitFor({ state: 'visible' });
    await target.waitFor({ state: 'visible' });
    await this.highlighter.highlightDragPair(source, target, { sourceLabel, targetLabel });
    await source.dragTo(target);
    await this.highlighter.clearElementOverlays();
  }

  public async dragHorizontalSlider(
    locator: Locator,
    fromRatio: number,
    toRatio: number,
    fieldName: string,
  ): Promise<void> {
    await locator.waitFor({ state: 'visible' });
    await this.highlighter.highlight(locator, {
      label: `DRAG · ${fieldName}`,
      kind: 'drag',
      sticky: true,
    });
    const box = await locator.boundingBox();
    if (!box) {
      throw new Error(`Cannot drag "${fieldName}" because boundingBox is null.`);
    }

    const startX = box.x + box.width * fromRatio;
    const endX = box.x + Math.max(2, box.width * toRatio);
    const centerY = box.y + box.height / 2;

    await this.page.mouse.move(startX, centerY);
    await this.page.mouse.down();
    await this.page.mouse.move(endX, centerY, { steps: 12 });
    await this.page.mouse.up();
    await this.highlighter.clearElementOverlays();
  }

  public async withWaitBanner<T>(waitLabel: string, operation: () => Promise<T>): Promise<T> {
    await this.highlighter.showBanner({
      label: `WAITING · ${waitLabel}`,
      kind: 'wait',
      holdMs: 0,
      sticky: true,
    });
    try {
      return await operation();
    } finally {
      await this.highlighter.clearBanner();
    }
  }

  public async withDialogHandler<T>(
    decision: 'accept' | 'dismiss',
    trigger: () => Promise<T>,
    promptText?: string,
  ): Promise<T> {
    this.page.once('dialog', async (dialog) => {
      if (decision === 'accept') {
        await dialog.accept(promptText);
      } else {
        await dialog.dismiss();
      }
    });
    const result = await trigger();
    await this.highlighter.showBanner({
      label: `DIALOG · ${decision === 'accept' ? 'Accept' : 'Dismiss'}`,
      kind: 'navigation',
    });
    return result;
  }

  public async showNavigationToast(label: string): Promise<void> {
    await this.highlighter.showBanner({
      label,
      kind: 'navigation',
    });
  }

  public async markVerified(locator: Locator, assertionName: string): Promise<void> {
    await this.highlighter.highlight(locator, {
      label: `VERIFIED · ${assertionName}`,
      kind: 'assert',
      holdMs: this.highlighter.active ? 220 : 0,
    });
  }

  /**
   * Executes an assertion or action inside a try/catch so any failure flashes a red error
   * highlight on the target locator (or page banner) right before rethrowing for screenshots/video.
   */
  public async runWithErrorHighlight<T>(
    fn: () => Promise<T>,
    contextLabel: string,
    locator?: Locator,
  ): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      const msg = error instanceof Error ? error.message.split('\n')[0] : String(error);
      await this.highlighter.flashError(`${contextLabel}: ${msg}`, locator);
      throw error;
    }
  }

  /**
   * Waits for an element to be visible with a non-empty bounding box across transient DOM swaps.
   */
  public async expectBoundingBox(
    locator: Locator,
    label: string,
  ): Promise<{ x: number; y: number; width: number; height: number }> {
    return this.runWithErrorHighlight(
      async () => {
        await expect(locator, `${label} should be visible`).toBeVisible();
        let box: { x: number; y: number; width: number; height: number } | null = null;
        await expect
          .poll(
            async () => {
              box = await locator.boundingBox().catch(() => null);
              return Boolean(box && box.width > 0 && box.height > 0);
            },
            {
              message: `Expected non-empty boundingBox for "${label}"`,
              timeout: 10_000,
            },
          )
          .toBe(true);
        if (!box) {
          throw new Error(`Missing boundingBox for "${label}"`);
        }
        return box;
      },
      `BoundingBox ${label}`,
      locator,
    );
  }
}
