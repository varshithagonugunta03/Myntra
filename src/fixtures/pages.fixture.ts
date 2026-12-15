import { Page } from '@playwright/test';
import { test as baseTest } from '@fixtures/base.fixture';
import { CartPage } from '@pages/cart.page';
import { HomePage } from '@pages/home.page';
import { LoginPage } from '@pages/login.page';
import { ProductDetailPage } from '@pages/product-detail.page';
import { SearchResultsPage } from '@pages/search-results.page';

export interface PageFixtures {
  homePage: HomePage;
  searchResultsPage: SearchResultsPage;
  productDetailPage: ProductDetailPage;
  cartPage: CartPage;
  loginPage: LoginPage;
  switchActiveTab: (targetPage: Page, label?: string) => Promise<void>;
}

export const test = baseTest.extend<PageFixtures>({
  homePage: async ({ page, highlighter, highlighterRegistry }, use) => {
    await use(new HomePage(page, highlighter, highlighterRegistry));
  },
  searchResultsPage: async ({ page, highlighter, highlighterRegistry }, use) => {
    await use(new SearchResultsPage(page, highlighter, highlighterRegistry));
  },
  productDetailPage: async ({ page, highlighter, highlighterRegistry }, use) => {
    await use(new ProductDetailPage(page, highlighter, highlighterRegistry));
  },
  cartPage: async ({ page, highlighter, highlighterRegistry }, use) => {
    await use(new CartPage(page, highlighter, highlighterRegistry));
  },
  loginPage: async ({ page, highlighter, highlighterRegistry }, use) => {
    await use(new LoginPage(page, highlighter, highlighterRegistry));
  },
  switchActiveTab: async (
    { highlighterRegistry, homePage, searchResultsPage, productDetailPage, cartPage, loginPage },
    use,
  ) => {
    await use(async (targetPage: Page, label?: string) => {
      await highlighterRegistry.switchToPage(targetPage, label);
      homePage.bindPage(targetPage);
      searchResultsPage.bindPage(targetPage);
      productDetailPage.bindPage(targetPage);
      cartPage.bindPage(targetPage);
      loginPage.bindPage(targetPage);
    });
  },
});

export { expect } from '@fixtures/base.fixture';
