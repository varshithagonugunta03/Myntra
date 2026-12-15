import { expect, Locator, Page } from '@playwright/test';
import { ROUTE_PATTERNS } from '@config/routes.config';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { BasePage } from '@pages/base.page';
import { CartItemCardComponent } from '@components/cart-item-card.component';
import { PriceDetailsComponent } from '@components/price-details.component';
import { CartItemSnapshot, CartPriceBreakdown } from '@app-types/cart.types';
import { assertCartPriceMath } from '@utils/assertions/cart-math.assert';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlighterRegistry } from '@utils/highlight/highlighter-registry';

export class CartPage extends BasePage {
  public itemCard: CartItemCardComponent;
  public priceDetails: PriceDetailsComponent;
  public checkoutStepsContainer: Locator;
  public checkoutSteps: Locator;
  public secureBadge: Locator;
  public headerLogoLink: Locator;
  public emptyBagContainer: Locator;
  public emptyBagTitle: Locator;
  public emptyBagDescription: Locator;
  public emptyBagWishlistButton: Locator;
  public placeOrderButton: Locator;

  constructor(page: Page, highlighter: ElementHighlighter, registry?: HighlighterRegistry) {
    super(page, highlighter, registry);
    this.itemCard = new CartItemCardComponent(page, highlighter);
    this.priceDetails = new PriceDetailsComponent(page, highlighter);
    this.checkoutStepsContainer = page.locator(SELECTORS.cart.stepsContainer).first();
    this.checkoutSteps = page.locator(SELECTORS.cart.stepItems);
    this.secureBadge = page.locator(SELECTORS.cart.secureLabel).first();
    this.headerLogoLink = page.locator(SELECTORS.cart.headerLogoLink).first();
    this.emptyBagContainer = page.locator(SELECTORS.cart.emptyBagContainer).first();
    this.emptyBagTitle = page.locator(SELECTORS.cart.emptyBagTitle).first();
    this.emptyBagDescription = page.locator(SELECTORS.cart.emptyBagDescription).first();
    this.emptyBagWishlistButton = page.locator(SELECTORS.cart.emptyBagWishlistButton).first();
    this.placeOrderButton = page.getByRole('button', {
      name: SELECTORS.cart.placeOrderButtonRoleName,
    });
  }

  protected override onPageBound(newPage: Page, newHighlighter: ElementHighlighter): void {
    this.itemCard = new CartItemCardComponent(newPage, newHighlighter);
    this.priceDetails = new PriceDetailsComponent(newPage, newHighlighter);
    this.checkoutStepsContainer = newPage.locator(SELECTORS.cart.stepsContainer).first();
    this.checkoutSteps = newPage.locator(SELECTORS.cart.stepItems);
    this.secureBadge = newPage.locator(SELECTORS.cart.secureLabel).first();
    this.headerLogoLink = newPage.locator(SELECTORS.cart.headerLogoLink).first();
    this.emptyBagContainer = newPage.locator(SELECTORS.cart.emptyBagContainer).first();
    this.emptyBagTitle = newPage.locator(SELECTORS.cart.emptyBagTitle).first();
    this.emptyBagDescription = newPage.locator(SELECTORS.cart.emptyBagDescription).first();
    this.emptyBagWishlistButton = newPage.locator(SELECTORS.cart.emptyBagWishlistButton).first();
    this.placeOrderButton = newPage.getByRole('button', {
      name: SELECTORS.cart.placeOrderButtonRoleName,
    });
  }

  public async openCartDirectly(url: string): Promise<void> {
    await this.navigateTo(url);

    // Cold anonymous sessions occasionally redirect /checkout/cart -> /login while /gateway/auth/v1/token
    // initializes the guest cookie; retry navigating back to /checkout/cart once guest token settles.
    const cartOrLoginOutcome = await Promise.race([
      this.emptyBagContainer.waitFor({ state: 'visible', timeout: 6000 }).then(() => 'cart'),
      this.page.locator(SELECTORS.cart.itemCard).first().waitFor({ state: 'visible', timeout: 6000 }).then(() => 'cart'),
      this.page.locator(SELECTORS.login.welcomeHeader).first().waitFor({ state: 'visible', timeout: 6000 }).then(() => 'login'),
    ]).catch(() => 'timeout');

    if (cartOrLoginOutcome === 'login' || ROUTE_PATTERNS.login.test(this.page.url())) {
      await this.actions.withWaitBanner('Initializing Anonymous Guest Bag Session', async () => {
        await this.page.waitForTimeout(800);
        await this.navigateTo(url);
      });
    }

    await this.expectUrlMatches(ROUTE_PATTERNS.cart);
  }

  public async verifyEmptyBagScreen(): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.emptyBagContainer).toBeVisible();
        await expect(this.emptyBagTitle).toHaveText(EXPECTED_MESSAGES.cart.emptyBagTitle);
        await expect(this.emptyBagDescription).toHaveText(EXPECTED_MESSAGES.cart.emptyBagDesc);
        await expect(this.emptyBagWishlistButton).toBeVisible();
        await expect(this.emptyBagWishlistButton).toHaveText(
          EXPECTED_MESSAGES.cart.emptyBagWishlistCta,
        );
        await this.actions.markVerified(this.emptyBagTitle, 'Empty Bag: "Hey, it feels so light!"');
        await this.actions.markVerified(
          this.emptyBagWishlistButton,
          'ADD ITEMS FROM WISHLIST Button',
        );
      },
      'Empty Bag Screen',
      this.emptyBagContainer,
    );
  }

  public async clickMyntraLogoToHome(): Promise<void> {
    await this.actions.click(this.headerLogoLink, 'Cart Top-Left Myntra Logo');
    await this.page.waitForURL(ROUTE_PATTERNS.home, { waitUntil: 'domcontentloaded' });
    await this.actions.showNavigationToast('NAVIGATED · /');
  }

  public async waitForBagLoadedAndVerifyChrome(): Promise<void> {
    await this.expectUrlMatches(ROUTE_PATTERNS.cart);
    await this.actions.showNavigationToast(`NAVIGATED · ${new URL(this.page.url()).pathname}`);

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.checkoutStepsContainer).toBeVisible();
        const stepTexts = (await this.checkoutSteps.allInnerTexts()).map((t) =>
          t.trim().toUpperCase(),
        );
        expect(stepTexts).toEqual([...EXPECTED_MESSAGES.cart.checkoutSteps]);
        await this.actions.markVerified(
          this.checkoutStepsContainer,
          'Steps: BAG → ADDRESS → PAYMENT',
        );

        await expect(this.secureBadge).toBeVisible();
        await expect(this.secureBadge).toHaveText(EXPECTED_MESSAGES.cart.secureBadge);
        await this.actions.markVerified(this.secureBadge, '100% SECURE');
      },
      'Checkout Bag Header Chrome',
      this.checkoutStepsContainer,
    );
  }

  public async verifyItemCard(expected: {
    brand: string;
    name: string;
    size: string;
    sellingPrice: number;
    quantity?: number;
  }): Promise<CartItemSnapshot> {
    await this.itemCard.verifySelectionHeader();
    return this.itemCard.readAndVerifyItemCard(expected);
  }

  public async verifyPriceDetailsMath(): Promise<CartPriceBreakdown> {
    const breakdown = await this.priceDetails.readBreakdown();
    await this.actions.runWithErrorHighlight(
      async () => assertCartPriceMath(breakdown),
      'Cart Price Details Math',
      this.priceDetails.container,
    );
    return breakdown;
  }

  public async clickPlaceOrder(): Promise<void> {
    await this.actions.click(this.placeOrderButton, 'PLACE ORDER Button');
  }
}
