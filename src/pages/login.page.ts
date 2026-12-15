import { expect, Locator, Page } from '@playwright/test';
import { ROUTE_PATTERNS } from '@config/routes.config';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { BasePage } from '@pages/base.page';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlighterRegistry } from '@utils/highlight/highlighter-registry';

export class LoginPage extends BasePage {
  public welcomeHeader: Locator;
  public mobileInput: Locator;
  public consentCheckbox: Locator;
  public continueButton: Locator;
  public headerBagIcon: Locator;

  constructor(page: Page, highlighter: ElementHighlighter, registry?: HighlighterRegistry) {
    super(page, highlighter, registry);
    this.welcomeHeader = page.locator(SELECTORS.login.welcomeHeader).first();
    this.mobileInput = page.locator(SELECTORS.login.mobileInput).first();
    this.consentCheckbox = page.locator(SELECTORS.login.consentCheckbox).first();
    this.continueButton = page.locator(SELECTORS.login.continueButton).first();
    this.headerBagIcon = page.locator(SELECTORS.login.headerBagIcon).first();
  }

  protected override onPageBound(newPage: Page, _newHighlighter: ElementHighlighter): void {
    this.welcomeHeader = newPage.locator(SELECTORS.login.welcomeHeader).first();
    this.mobileInput = newPage.locator(SELECTORS.login.mobileInput).first();
    this.consentCheckbox = newPage.locator(SELECTORS.login.consentCheckbox).first();
    this.continueButton = newPage.locator(SELECTORS.login.continueButton).first();
    this.headerBagIcon = newPage.locator(SELECTORS.login.headerBagIcon).first();
  }

  public async verifyLoginOrSignupPage(): Promise<void> {
    await this.expectUrlMatches(ROUTE_PATTERNS.login);
    await this.actions.showNavigationToast(`NAVIGATED · ${new URL(this.page.url()).pathname}`);

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.welcomeHeader).toBeVisible();
        await expect(this.welcomeHeader).toHaveText(EXPECTED_MESSAGES.login.headingPattern);
        await this.actions.markVerified(this.welcomeHeader, 'Login or Signup Heading');

        await expect(this.mobileInput).toBeVisible();
        await this.actions.markVerified(this.mobileInput, 'Mobile Number Field');

        await expect(this.consentCheckbox).toBeVisible();
        await expect(this.consentCheckbox).not.toBeChecked();
        await this.actions.markVerified(this.consentCheckbox, 'Terms & Privacy Checkbox');

        await expect(this.continueButton).toBeVisible();
        await expect(this.continueButton).toHaveText(EXPECTED_MESSAGES.login.continuePattern);
        await this.actions.markVerified(this.continueButton, 'CONTINUE Button');
      },
      'Login / Signup Page Elements',
      this.welcomeHeader,
    );
  }

  public async clickTopRightBagWithoutLoggingIn(): Promise<void> {
    await this.actions.click(this.headerBagIcon, 'Header Bag Icon (Without Logging In)');
  }
}
