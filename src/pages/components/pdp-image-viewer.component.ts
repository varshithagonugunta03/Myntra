import { expect, Locator, Page } from '@playwright/test';
import { SELECTORS } from '@constants/selectors.constants';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';

/**
 * Handles the full-screen PDP photo lightbox (thumbnails on left, prev/next arrows, close ×).
 */
export class PdpImageViewerComponent {
  private readonly actions: HighlightedActions;
  public readonly firstGridPhoto: Locator;
  public readonly container: Locator;
  public readonly primaryImage: Locator;
  public readonly thumbnails: Locator;
  public readonly prevArrow: Locator;
  public readonly nextArrow: Locator;
  public readonly closeButton: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.firstGridPhoto = page.locator(SELECTORS.pdp.galleryImageDiv).first();
    this.container = page.locator(SELECTORS.pdp.zoomContainer).first();
    this.primaryImage = page.locator(SELECTORS.pdp.zoomPrimaryImage).first();
    this.thumbnails = page.locator(SELECTORS.pdp.zoomThumbnailButtons);
    this.prevArrow = page.locator(SELECTORS.pdp.zoomPrevButton).first();
    this.nextArrow = page.locator(SELECTORS.pdp.zoomNextButton).first();
    this.closeButton = page.locator(SELECTORS.pdp.zoomCloseButton).first();
  }

  public async openViewerAndVerifyControls(): Promise<{ initialSrc: string; thumbnailCount: number }> {
    await expect(this.firstGridPhoto).toBeVisible();
    await this.actions.click(this.firstGridPhoto, 'Top-Left Product Grid Photo');

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.container, 'Full-screen image viewer should open').toBeVisible();
        await expect(this.primaryImage).toBeVisible();
        await expect(this.prevArrow).toBeVisible();
        await expect(this.nextArrow).toBeVisible();
        await expect(this.closeButton).toBeVisible();

        const thumbnailCount = await this.thumbnails.count();
        expect(thumbnailCount, 'Viewer should show thumbnails on the left').toBeGreaterThanOrEqual(2);
        await expect(this.thumbnails.first()).toBeVisible();

        const initialSrc = (await this.primaryImage.getAttribute('src')) ?? '';
        expect(initialSrc.length).toBeGreaterThan(0);

        await this.actions.markVerified(
          this.thumbnails.first(),
          `Viewer Open (${thumbnailCount} Thumbnails, < / > & ×)`,
        );
        return { initialSrc, thumbnailCount };
      },
      'Full-Screen Image Viewer Controls',
      this.container,
    );
  }

  public async clickNextArrowAndVerifyImageChanges(previousSrc: string): Promise<string> {
    await this.actions.click(this.nextArrow, 'Image Viewer Next (>) Arrow');

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect
          .poll(
            async () => (await this.primaryImage.getAttribute('src')) ?? '',
            { message: 'Next image should render in viewer after clicking >', timeout: 8000 },
          )
          .not.toBe(previousSrc);

        const nextSrc = (await this.primaryImage.getAttribute('src')) ?? '';
        await this.actions.markVerified(this.primaryImage, 'Next Viewer Image Displayed');
        return nextSrc;
      },
      'Image Viewer Next Slide',
      this.primaryImage,
    );
  }

  public async closeViewerAndVerifyReturnedToPdp(): Promise<void> {
    await this.actions.click(this.closeButton, 'Close Image Viewer (×)');

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.container, 'Image viewer should close').toBeHidden();
        await expect(this.page.locator(SELECTORS.pdp.brandTitle).first()).toBeVisible();
        await this.actions.markVerified(
          this.page.locator(SELECTORS.pdp.brandTitle).first(),
          'Viewer Closed -> Back on PDP',
        );
      },
      'Close Full-Screen Viewer',
      this.firstGridPhoto,
    );
  }
}
