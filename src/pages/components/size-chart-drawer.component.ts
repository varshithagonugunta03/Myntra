import { expect, Locator, Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';

/**
 * Handles the SIZE CHART > side drawer: unit conversion (in <-> cm), How to measure tab,
 * selecting a size radio row, and syncing that selection back to PDP SELECT SIZE.
 */
export class SizeChartDrawerComponent {
  private readonly actions: HighlightedActions;
  public readonly openButton: Locator;
  public readonly drawer: Locator;
  public readonly closeButton: Locator;
  public readonly productImage: Locator;
  public readonly title: Locator;
  public readonly subtitle: Locator;
  public readonly price: Locator;
  public readonly deliveryMessage: Locator;
  public readonly sizeChartTab: Locator;
  public readonly measureTab: Locator;
  public readonly inchToggle: Locator;
  public readonly cmToggle: Locator;
  public readonly unitNote: Locator;
  public readonly table: Locator;
  public readonly enabledRows: Locator;
  public readonly disabledRows: Locator;
  public readonly measureIllustration: Locator;
  public readonly drawerAddToBag: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.openButton = page.locator(SELECTORS.pdp.sizeChartButton).first();
    this.drawer = page.locator(SELECTORS.pdp.sizeChartDrawer).first();
    this.closeButton = page.locator(SELECTORS.pdp.sizeChartCloseButton).first();
    this.productImage = page.locator(SELECTORS.pdp.sizeChartProductImage).first();
    this.title = page.locator(SELECTORS.pdp.sizeChartTitle).first();
    this.subtitle = page.locator(SELECTORS.pdp.sizeChartSubtitle).first();
    this.price = page.locator(SELECTORS.pdp.sizeChartPrice).first();
    this.deliveryMessage = page.locator(SELECTORS.pdp.sizeChartDeliveryMessage).first();
    this.sizeChartTab = page.locator(SELECTORS.pdp.sizeChartTab).first();
    this.measureTab = page.locator(SELECTORS.pdp.sizeChartMeasureTab).first();
    this.inchToggle = page.locator(SELECTORS.pdp.sizeChartInchToggle).first();
    this.cmToggle = page.locator(SELECTORS.pdp.sizeChartCmToggle).first();
    this.unitNote = page.locator(SELECTORS.pdp.sizeChartUnitNote).first();
    this.table = page.locator(SELECTORS.pdp.sizeChartTable).first();
    this.enabledRows = page.locator(SELECTORS.pdp.sizeChartEnabledRows);
    this.disabledRows = page.locator(SELECTORS.pdp.sizeChartDisabledRows);
    this.measureIllustration = page.locator(SELECTORS.pdp.sizeChartMeasureIllustration).first();
    this.drawerAddToBag = page.locator(SELECTORS.pdp.sizeChartAddToBagButton).first();
  }

  public async openAndVerifyInitialInchesTable(): Promise<{
    inchSampleValues: number[];
    deliveryInfoText: string;
  }> {
    await this.openButton.scrollIntoViewIfNeeded().catch(() => undefined);
    await this.actions.click(this.openButton, 'SIZE CHART > Button');

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.drawer, 'Size Chart drawer should open').toBeVisible();
        await this.waitForImageLoaded(
          this.productImage,
          'Drawer product thumbnail should finish loading',
        );

        await expect(this.title).toBeVisible();
        await expect(this.subtitle).toBeVisible();
        await expect(this.price).toBeVisible();

        const deliveryInfoText = (await this.deliveryMessage.innerText().catch(() => '')).trim();
        await expect(this.sizeChartTab).toHaveText(EXPECTED_MESSAGES.pdp.sizeChartHeading);
        await expect(this.measureTab).toHaveText(EXPECTED_MESSAGES.pdp.howToMeasureHeading);
        await expect(this.table).toBeVisible();
        await expect(this.unitNote).toHaveText(EXPECTED_MESSAGES.pdp.sizeChartInchNote);

        const headerText = (await this.table.locator('thead').innerText()).trim();
        expect(headerText).toMatch(/\(in\)/i);

        const disabledCount = await this.disabledRows.count();
        if (disabledCount > 0) {
          const strikeCells = await this.disabledRows
            .first()
            .locator('.sizeChartWeb-line-through')
            .count();
          expect(strikeCells, 'Out-of-stock rows in Size Chart should be crossed out').toBeGreaterThan(
            0,
          );
        }

        const inchSampleValues = await this.readFirstRowNumericMeasurements();
        expect(inchSampleValues.length, 'Expected numeric measurements in inches').toBeGreaterThan(0);

        await this.actions.markVerified(
          this.drawer,
          `Size Chart Open (${inchSampleValues.length} metrics in inches)`,
        );
        return { inchSampleValues, deliveryInfoText };
      },
      'Size Chart Initial Panel & Inches Table',
      this.drawer,
    );
  }

  public async toggleCmAndVerifyConversion(inchValues: number[]): Promise<number[]> {
    await this.actions.click(this.cmToggle, 'cm Unit Toggle');

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.unitNote).toHaveText(EXPECTED_MESSAGES.pdp.sizeChartCmNote);
        const headerText = (await this.table.locator('thead').innerText()).trim();
        expect(headerText).toMatch(/\(cm\)/i);

        const cmValues = await this.readFirstRowNumericMeasurements();
        expect(cmValues.length).toBe(inchValues.length);

        for (let i = 0; i < inchValues.length; i += 1) {
          const expectedCm = inchValues[i] * 2.54;
          expect(
            Math.abs(cmValues[i] - expectedCm),
            `Expected ${cmValues[i]} cm ≈ ${inchValues[i]} in × 2.54 (${expectedCm.toFixed(1)})`,
          ).toBeLessThanOrEqual(0.4);
        }

        await this.actions.markVerified(
          this.table,
          `Converted to Cms (${inchValues[0]} in -> ${cmValues[0]} cm)`,
        );
        return cmValues;
      },
      'Size Chart Inches to Cms Conversion',
      this.table,
    );
  }

  public async openHowToMeasureAndVerifyIllustration(): Promise<void> {
    await this.actions.click(this.measureTab, 'How to measure Tab');

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.measureTab).toHaveClass(/sizeChartWeb-tabSelected/);
        await expect(this.measureIllustration).toBeVisible();
        await this.measureIllustration.scrollIntoViewIfNeeded().catch(() => undefined);
        await this.waitForImageLoaded(
          this.measureIllustration,
          'How to measure illustration should load cleanly',
        );
        await this.actions.markVerified(this.measureIllustration, 'Measuring Guide Illustration Visible');
      },
      'How to Measure Guide',
      this.measureIllustration,
    );
  }

  public async selectFirstAvailableSizeFromSizeChartTab(): Promise<string> {
    await this.actions.click(this.sizeChartTab, 'Size Chart Tab');
    await expect(this.sizeChartTab).toHaveClass(/sizeChartWeb-tabSelected/);

    const firstEnabledRow = this.enabledRows.first();
    await expect(firstEnabledRow, 'Expected at least 1 in-stock row in Size Chart').toBeVisible();

    const sizeLabel = (await firstEnabledRow.locator('td').first().innerText()).trim();
    const radioTarget = firstEnabledRow.locator('label.common-customRadio').first();
    await this.actions.click(radioTarget, `Size Chart Radio (${sizeLabel})`);

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(firstEnabledRow).toHaveClass(/sizeChartWeb-bold/);
        const fontWeight = await firstEnabledRow
          .locator('td')
          .first()
          .evaluate((el) => Number.parseInt(getComputedStyle(el).fontWeight, 10));
        expect(fontWeight, 'Selected size chart row text should be bold').toBeGreaterThanOrEqual(600);

        await expect(this.drawerAddToBag).not.toHaveClass(/sizeChartWeb-sc-addToBag-disabled/);
        await this.actions.markVerified(
          firstEnabledRow,
          `Row "${sizeLabel}" Bold & Drawer ADD TO BAG Active`,
        );
      },
      `Size Chart Selection (${sizeLabel})`,
      firstEnabledRow,
    );

    return sizeLabel;
  }

  public async closePanelAndVerifyPdpSizeSelected(expectedSize: string): Promise<void> {
    await this.actions.click(this.closeButton, 'Close Size Chart Panel (×)');

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.drawer, 'Size Chart drawer should close').toBeHidden();
        const selectedButton = this.page.locator('.size-buttons-size-button-selected').first();
        await expect(selectedButton).toBeVisible();

        const selectedLabel = await selectedButton
          .locator('.size-buttons-unified-size')
          .evaluate((el) => {
            const directText = [...el.childNodes]
              .filter((node) => node.nodeType === Node.TEXT_NODE)
              .map((node) => node.textContent ?? '')
              .join(' ')
              .trim();
            return directText || (el.textContent ?? '').replace(/Rs\.?\s*[\d,]+.*/i, '').trim();
          });

        expect(selectedLabel.toUpperCase()).toBe(expectedSize.toUpperCase());
        await this.actions.markVerified(
          selectedButton,
          `PDP SELECT SIZE Synced: "${selectedLabel}"`,
        );
      },
      'PDP Selected Size After Closing Size Chart',
      this.page.locator(SELECTORS.pdp.sizeContainer).first(),
    );
  }

  private async waitForImageLoaded(imgLocator: Locator, message: string): Promise<void> {
    await expect(imgLocator).toBeVisible();
    await expect
      .poll(
        async () =>
          imgLocator.evaluate(
            (img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
          ),
        { message, timeout: 8000 },
      )
      .toBe(true);
  }

  private async readFirstRowNumericMeasurements(): Promise<number[]> {
    const firstRow = this.table.locator('tbody tr').first();
    const cellTexts = (await firstRow.locator('td').allInnerTexts()).map((t) => t.trim());
    return cellTexts
      .slice(1)
      .map((val) => Number.parseFloat(val))
      .filter((num) => !Number.isNaN(num));
  }
}
