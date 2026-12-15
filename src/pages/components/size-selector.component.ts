import { expect, Locator, Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { SizeButtonSnapshot } from '@app-types/product.types';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';

export class SizeSelectorComponent {
  private readonly actions: HighlightedActions;
  public readonly container: Locator;
  public readonly errorMessage: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.container = page.locator(SELECTORS.pdp.sizeContainer).first();
    this.errorMessage = page.locator(SELECTORS.pdp.sizeErrorMessage).first();
  }

  public async expectPleaseSelectSizeError(): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.errorMessage, 'Size selection error should appear').toBeVisible();
        await expect(this.errorMessage).toHaveText(EXPECTED_MESSAGES.pdp.selectSizeError);
        const color = await this.errorMessage.evaluate((el) => getComputedStyle(el).color);
        expect(color, 'Size error message should be red-tinted').toMatch(/rgb\((2[0-5]\d|1\d\d),/);
        await this.actions.markVerified(this.errorMessage, 'Red "Please select a size" Error');
      },
      'Missing Size Error Message',
      this.errorMessage,
    );
  }

  private buttonAtIndex(index: number): Locator {
    return this.page.locator(SELECTORS.pdp.sizeButtonWrapper).nth(index).locator('button').first();
  }

  public async readSizeButtons(): Promise<SizeButtonSnapshot[]> {
    return this.page.evaluate(() => {
      const wrappers = [
        ...document.querySelectorAll('.size-buttons-size-container .size-buttons-buttonContainer'),
      ];
      return wrappers.map((wrap) => {
        const btn = wrap.querySelector('button');
        const unifiedEl = wrap.querySelector('.size-buttons-unified-size');
        let label = '';
        if (unifiedEl) {
          // Ignore nested SKU price spans (e.g. "S" + "<span class='size-buttons-sku-price'>Rs. 395</span>").
          const directText = [...unifiedEl.childNodes]
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent ?? '')
            .join(' ')
            .trim();
          label = directText || (unifiedEl.textContent ?? '').replace(/Rs\.?\s*[\d,]+.*/i, '').trim();
        }
        const isOutOfStock = Boolean(btn?.classList.contains('size-buttons-size-button-disabled'));
        const isSelected = Boolean(btn?.classList.contains('size-buttons-size-button-selected'));
        const hasStrikeLine = Boolean(wrap.querySelector('.size-buttons-size-strike-show'));
        const leftBadgeEl = wrap.querySelector('.size-buttons-inventory-left');
        const leftVisible =
          leftBadgeEl &&
          getComputedStyle(leftBadgeEl).visibility !== 'hidden' &&
          getComputedStyle(leftBadgeEl).display !== 'none';
        const leftText = leftVisible ? leftBadgeEl.textContent?.trim() ?? null : null;

        return {
          label,
          isOutOfStock,
          isSelected,
          hasStrikeLine,
          lowStockText: leftText && leftText !== 'Hide' ? leftText : null,
        };
      });
    });
  }

  public async inspectAndVerifySizeButtons(): Promise<SizeButtonSnapshot[]> {
    const snapshots = await this.readSizeButtons();

    await this.actions.runWithErrorHighlight(
      async () => {
        expect(snapshots.length, 'Expected at least 1 size button').toBeGreaterThan(0);

        for (const size of snapshots) {
          if (size.isOutOfStock) {
            expect(
              size.hasStrikeLine,
              `Out-of-stock size "${size.label}" should be crossed out`,
            ).toBe(true);
          }
          if (size.lowStockText) {
            expect(
              size.lowStockText,
              `Low stock badge on size "${size.label}" should match "N left"`,
            ).toMatch(EXPECTED_MESSAGES.pdp.lowStockPattern);
          }
        }

        const indexed = snapshots.map((snapshot, index) => ({ snapshot, index }));
        const firstOos = indexed.find(({ snapshot }) => snapshot.isOutOfStock);
        if (firstOos) {
          const oosBtn = this.buttonAtIndex(firstOos.index);
          // Verify clicking an out-of-stock crossed-out button does not select it
          await oosBtn.click({ force: true });
          const becameSelected = await oosBtn.evaluate((el) =>
            el.classList.contains('size-buttons-size-button-selected'),
          );
          expect(
            becameSelected,
            `Out-of-stock size "${firstOos.snapshot.label}" must not be selectable`,
          ).toBe(false);
          await this.actions.markVerified(oosBtn, `OOS Size "${firstOos.snapshot.label}" Crossed Out`);
        }

        const lowStockSize = indexed.find(({ snapshot }) => Boolean(snapshot.lowStockText));
        if (lowStockSize) {
          const lowBtn = this.buttonAtIndex(lowStockSize.index);
          await this.actions.markVerified(lowBtn, `Low Stock "${lowStockSize.snapshot.lowStockText}"`);
        }
      },
      'Size Buttons Stock & Low-Stock Badges',
      this.container,
    );

    return snapshots;
  }

  public async selectAvailableSize(preferredSize: string): Promise<string> {
    const snapshots = await this.inspectAndVerifySizeButtons();
    const indexed = snapshots.map((snapshot, index) => ({ snapshot, index }));
    const chosenEntry =
      indexed.find(
        ({ snapshot }) =>
          snapshot.label.toUpperCase() === preferredSize.toUpperCase() && !snapshot.isOutOfStock,
      ) ?? indexed.find(({ snapshot }) => !snapshot.isOutOfStock);

    if (!chosenEntry) {
      throw new Error('No in-stock size is available on this product.');
    }

    const chosenSize = chosenEntry.snapshot.label;
    const sizeButton = this.buttonAtIndex(chosenEntry.index);
    await this.actions.click(sizeButton, `Size ${chosenSize}`);

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect
          .poll(
            async () =>
              sizeButton.evaluate((el) =>
                el.classList.contains('size-buttons-size-button-selected'),
              ),
            { message: `Size "${chosenSize}" should become highlighted` },
          )
          .toBe(true);
        await expect(this.errorMessage, '"Please select a size" should disappear').toBeHidden();
        await this.actions.markVerified(sizeButton, `Size ${chosenSize} Selected`);
      },
      `Size ${chosenSize} Highlighted`,
      sizeButton,
    );

    return chosenSize;
  }

  public async selectFirstAvailableNonLowStockSize(): Promise<string> {
    const snapshots = await this.readSizeButtons();
    const indexed = snapshots.map((snapshot, index) => ({ snapshot, index }));
    const candidateEntry =
      indexed.find(({ snapshot }) => !snapshot.isOutOfStock && !snapshot.lowStockText) ??
      indexed.find(({ snapshot }) => !snapshot.isOutOfStock);

    if (!candidateEntry) {
      throw new Error('No available size found under SELECT SIZE.');
    }

    const candidateLabel = candidateEntry.snapshot.label;
    const sizeButton = this.buttonAtIndex(candidateEntry.index);
    await this.actions.click(sizeButton, `Size ${candidateLabel}`);
    await expect
      .poll(
        async () =>
          sizeButton.evaluate((el) => el.classList.contains('size-buttons-size-button-selected')),
        { message: `Size "${candidateLabel}" should become selected` },
      )
      .toBe(true);
    await this.actions.markVerified(sizeButton, `Size ${candidateLabel} Selected`);
    return candidateLabel;
  }
}
