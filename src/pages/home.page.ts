import { Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { ROUTE_PATTERNS } from '@config/routes.config';
import { BasePage } from '@pages/base.page';
import { HeaderComponent } from '@components/header.component';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlighterRegistry } from '@utils/highlight/highlighter-registry';

export class HomePage extends BasePage {
  public header: HeaderComponent;

  constructor(page: Page, highlighter: ElementHighlighter, registry?: HighlighterRegistry) {
    super(page, highlighter, registry);
    this.header = new HeaderComponent(page, highlighter);
  }

  protected override onPageBound(newPage: Page, newHighlighter: ElementHighlighter): void {
    this.header = new HeaderComponent(newPage, newHighlighter);
  }

  public async openAndVerifyHomepage(url: string): Promise<void> {
    await this.navigateTo(url);
    await this.expectUrlMatches(ROUTE_PATTERNS.home);
    await this.header.verifyHomepageHeaderChrome();
    await this.header.verifyEmptyBagPrecondition();
  }

  public async verifyReturnedToHomepageWithEmptyBag(): Promise<void> {
    await this.expectUrlMatches(ROUTE_PATTERNS.home);
    await this.actions.showNavigationToast('NAVIGATED · /');
    await this.header.verifyHomepageHeaderChrome();
    await this.header.verifyEmptyBagPrecondition();
  }

  public async clickSearchBarAndVerifyFocus(): Promise<void> {
    await this.header.clickSearchBarAndVerifyFocus();
  }

  public async searchForKeyword(keyword: string): Promise<void> {
    await this.header.typeSearchAndSubmit(keyword);
  }

  public async hoverMenMenuAndVerifyColumns(): Promise<void> {
    await this.header.hoverMenuAndVerifyColumns('men', EXPECTED_MESSAGES.plp.menMegaMenuColumns);
  }

  public async openCasualShirtsFromMenMenu(): Promise<void> {
    await this.header.clickMegaMenuCategory('men', '/men-casual-shirts', 'Casual Shirts');
  }
}
