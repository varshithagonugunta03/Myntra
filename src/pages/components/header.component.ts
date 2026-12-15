import { expect, Locator, Page } from '@playwright/test';
import { ROUTE_PATTERNS } from '@config/routes.config';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';

export class HeaderComponent {
  private readonly actions: HighlightedActions;
  public readonly logoLink: Locator;
  public readonly navMenuLinks: Locator;
  public readonly searchInput: Locator;
  public readonly profileBlock: Locator;
  public readonly wishlistIcon: Locator;
  public readonly bagIcon: Locator;
  public readonly bagCountBadge: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.logoLink = page.locator(SELECTORS.header.logoLink).first();
    this.navMenuLinks = page.locator(SELECTORS.header.navMenuLinks);
    this.searchInput = page.locator(SELECTORS.header.searchInput).first();
    this.profileBlock = page.locator(SELECTORS.header.profileBlock).first();
    this.wishlistIcon = page.locator(SELECTORS.header.wishlistIcon).first();
    this.bagIcon = page.locator(SELECTORS.header.bagIcon).first();
    this.bagCountBadge = page.locator(SELECTORS.header.bagCountBadge).first();
  }

  public async verifyHomepageHeaderChrome(): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.logoLink, 'Myntra logo should be visible').toBeVisible();
        await this.actions.markVerified(this.logoLink, 'Myntra Header Logo');

        await expect
          .poll(async () => this.navMenuLinks.count(), {
            message: 'Header navigation should show 7 categories',
            timeout: 15_000,
          })
          .toBeGreaterThanOrEqual(EXPECTED_MESSAGES.homeNavMenuItems.length);

        const navTexts = (await this.navMenuLinks.allInnerTexts()).map((t) =>
          t.trim().toUpperCase(),
        );
        for (const expectedMenu of EXPECTED_MESSAGES.homeNavMenuItems) {
          expect(
            navTexts,
            `Top nav should include "${expectedMenu}"`,
          ).toContain(expectedMenu.toUpperCase());
        }
        await this.actions.markVerified(
          this.page.locator('nav.desktop-navbar').first(),
          'MEN / WOMEN / KIDS / HOME / BEAUTY / GENZ / STUDIO Menu',
        );

        await expect(this.searchInput, 'Search bar should be visible').toBeVisible();
        await this.actions.markVerified(this.searchInput, 'Header Search Bar');

        await expect(this.profileBlock, 'Profile action should be visible').toBeVisible();
        await this.actions.markVerified(this.profileBlock, 'Profile (Logged Out)');

        await expect(this.wishlistIcon, 'Wishlist icon should be visible').toBeVisible();
        await this.actions.markVerified(this.wishlistIcon, 'Wishlist Icon');

        await expect(this.bagIcon, 'Bag icon should be visible').toBeVisible();
        await this.actions.markVerified(this.bagIcon, 'Bag Icon');
      },
      'Homepage Header Chrome',
    );
  }

  public async verifyEmptyBagPrecondition(): Promise<void> {
    const visible = await this.bagCountBadge.isVisible().catch(() => false);
    if (visible) {
      const countText = (await this.bagCountBadge.innerText()).trim();
      expect(countText === '' || countText === '0', `Expected empty bag initially, got "${countText}"`).toBe(
        true,
      );
      await this.actions.markVerified(this.bagCountBadge, 'Empty Bag (0)');
    }
  }

  public async clickSearchBarAndVerifyFocus(): Promise<void> {
    await this.actions.click(this.searchInput, 'Header Search Bar');
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.searchInput, 'Search field should be focused after click').toBeFocused();
        await this.actions.markVerified(this.searchInput, 'Search Field Focused');
      },
      'Search Field Focus',
      this.searchInput,
    );
  }

  public async typeSearchAndSubmit(keyword: string): Promise<void> {
    await this.actions.type(this.searchInput, keyword, 'Header Search Bar');
    await this.actions.pressKey(this.searchInput, 'Enter', 'Header Search Bar');
  }

  public async verifyBagCount(expectedCount: number): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.bagCountBadge, 'Header Bag count badge should be visible').toBeVisible();
        await expect(this.bagCountBadge).toHaveText(String(expectedCount));
        await this.actions.markVerified(this.bagCountBadge, `Bag Icon Count = ${expectedCount}`);
      },
      `Bag Count = ${expectedCount}`,
      this.bagCountBadge,
    );
  }

  public async clickBagIcon(): Promise<void> {
    await this.actions.click(this.bagIcon, 'Top-Right Bag Icon');
  }

  public async hoverMenuAndVerifyColumns(
    group: string,
    expectedColumns: readonly string[],
  ): Promise<void> {
    const navLink = this.page.locator(SELECTORS.header.navLinkByGroup(group)).first();
    await navLink.scrollIntoViewIfNeeded().catch(() => undefined);
    await this.actions.hover(navLink, `${group.toUpperCase()} Top Menu`);

    const backdrop = this.page.locator(SELECTORS.header.megaMenuBackdrop(group)).first();
    const columnTitles = this.page.locator(SELECTORS.header.megaMenuColumnNames(group));

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect
          .poll(
            async () => {
              if (await backdrop.isVisible().catch(() => false)) {
                return true;
              }
              await this.page.mouse.move(2, 2).catch(() => undefined);
              await navLink.hover().catch(() => undefined);
              return backdrop.isVisible().catch(() => false);
            },
            { message: `${group.toUpperCase()} mega menu should open`, timeout: 15_000 },
          )
          .toBe(true);
        const actualCols = (await columnTitles.allInnerTexts()).map((t) => t.trim());
        for (const col of expectedColumns) {
          expect(actualCols, `Expected column "${col}" inside ${group.toUpperCase()} menu`).toContain(
            col,
          );
        }
        await this.actions.markVerified(
          this.page.locator(SELECTORS.header.megaMenuContainer(group)).first(),
          `${group.toUpperCase()} Menu Columns Visible`,
        );
      },
      `${group.toUpperCase()} Mega Menu Columns`,
      backdrop,
    );
  }

  public async clickMegaMenuCategory(
    group: string,
    categoryHref: string,
    label: string,
  ): Promise<void> {
    const navLink = this.page.locator(SELECTORS.header.navLinkByGroup(group)).first();
    const categoryLink = this.page
      .locator(SELECTORS.header.megaMenuCategoryLink(group, categoryHref))
      .first();

    if (!(await categoryLink.isVisible().catch(() => false))) {
      await navLink.scrollIntoViewIfNeeded().catch(() => undefined);
      await navLink.hover();
      await expect(categoryLink).toBeVisible();
    }

    await this.actions.click(categoryLink, `${label} Under ${group.toUpperCase()}`);
  }

  public async clickLogoToHome(): Promise<void> {
    await this.actions.click(this.logoLink, 'Top-Left Myntra Logo');
    await this.page.waitForURL(ROUTE_PATTERNS.home, { waitUntil: 'domcontentloaded' });
    await this.actions.showNavigationToast('NAVIGATED · /');
  }
}
