import { expect, Locator, Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { PincodeServiceabilitySnapshot } from '@app-types/product.types';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';

export class PincodeCheckerComponent {
  private readonly actions: HighlightedActions;
  public readonly container: Locator;
  public readonly input: Locator;
  public readonly checkButton: Locator;
  public readonly changeButton: Locator;
  public readonly errorMessage: Locator;
  public readonly greenTick: Locator;
  public readonly serviceTitles: Locator;

  constructor(
    private readonly page: Page,
    private readonly highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.container = page.locator(SELECTORS.pdp.pincodeContainer).first();
    this.input = page.locator(SELECTORS.pdp.pincodeInput).first();
    this.checkButton = page.locator(SELECTORS.pdp.pincodeCheckButton).first();
    this.changeButton = page.locator(SELECTORS.pdp.pincodeChangeButton).first();
    this.errorMessage = page.locator(SELECTORS.pdp.pincodeError).first();
    this.greenTick = page.locator(SELECTORS.pdp.pincodeTickIcon).first();
    this.serviceTitles = page.locator(SELECTORS.pdp.pincodeServiceTitles);
  }

  private async ensureInputEditable(): Promise<void> {
    if (await this.changeButton.isVisible().catch(() => false)) {
      await this.actions.click(this.changeButton, 'Pincode Change Link');
    }
    await expect(this.input).toBeEnabled();
  }

  /**
   * Step 11: Enter a 5-digit pincode (12345), click Check, and assert the expected
   * "enter a valid 6-digit pincode" error via soft assertion so live defect logging
   * still lets subsequent steps execute cleanly.
   */
  public async verifyInvalidFiveDigitPincode(fiveDigitPincode: string): Promise<{
    errorShown: boolean;
    observedMessage: string;
  }> {
    await this.ensureInputEditable();
    await this.actions.type(this.input, fiveDigitPincode, 'Delivery Pincode Input (5-digit)');
    await this.actions.click(this.checkButton, 'Pincode Check Button');
    await this.page.waitForTimeout(800);

    const errorShown = await this.errorMessage.isVisible().catch(() => false);
    const observedMessage = errorShown
      ? (await this.errorMessage.innerText()).trim()
      : (await this.container.innerText()).trim();

    if (!errorShown) {
      await this.highlighter.flashError(
        `Step 11 Known Bug: "${fiveDigitPincode}" showed no "valid 6-digit pincode" error`,
        this.container,
      );
    }

    expect
      .soft(
        errorShown,
        `Step 11: Submitting 5-digit pincode "${fiveDigitPincode}" should show "enter a valid 6-digit pincode" error (observed container text: "${observedMessage.replace(/\s+/g, ' ')}")`,
      )
      .toBe(true);

    if (errorShown) {
      expect
        .soft(observedMessage)
        .toMatch(EXPECTED_MESSAGES.pdp.validSixDigitPincodeError);
      await this.actions.markVerified(this.errorMessage, `Invalid Pincode Error: "${observedMessage}"`);
    }

    return { errorShown, observedMessage };
  }

  /**
   * Step 12: Verify "000000" stays empty (leading zero blocked), then check an unserviceable
   * 6-digit pincode and verify the red error message, crossed-out sizes & disabled ADD TO BAG.
   */
  public async verifyLeadingZeroRejectedAndUnserviceable(
    leadingZeroPincode: string,
    primaryUnserviceablePincode: string,
    fallbackUnserviceablePincode?: string,
  ): Promise<{ usedUnserviceablePincode: string; primary100000AcceptedByLiveApi: boolean }> {
    await this.ensureInputEditable();
    await this.input.fill('');
    await this.actions.type(this.input, leadingZeroPincode, 'Pincode Input (000000 Rejected)');

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.input, 'Leading-zero pincode must stay empty').toHaveValue('');
        await this.actions.markVerified(this.input, '000000 Rejected -> Field Empty');
      },
      'Leading Zero Pincode Rejected',
      this.input,
    );

    let usedUnserviceablePincode = primaryUnserviceablePincode;
    let primary100000AcceptedByLiveApi = false;

    const submitAndCheckError = async (code: string): Promise<boolean> => {
      await this.ensureInputEditable();
      await this.input.fill('');
      const respPromise = this.page
        .waitForResponse((resp) => /\/serviceability\/check/i.test(resp.url()), { timeout: 6000 })
        .catch(() => null);
      await this.actions.type(this.input, code, `Unserviceable Pincode (${code})`);
      await this.actions.click(this.checkButton, 'Pincode Check Button');
      await respPromise;
      await this.page.waitForTimeout(800);
      return this.errorMessage.isVisible().catch(() => false);
    };

    let hasError = await submitAndCheckError(primaryUnserviceablePincode);
    if (!hasError && fallbackUnserviceablePincode) {
      primary100000AcceptedByLiveApi = true;
      usedUnserviceablePincode = fallbackUnserviceablePincode;
      hasError = await submitAndCheckError(fallbackUnserviceablePincode);
    }

    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(
          this.errorMessage,
          `Expected unserviceable message for ${usedUnserviceablePincode}`,
        ).toBeVisible({ timeout: 8000 });
        await expect(this.errorMessage).toHaveText(EXPECTED_MESSAGES.pdp.unshippablePincodeError);

        const errColor = await this.errorMessage.evaluate((el) => getComputedStyle(el).color);
        expect(errColor, 'Unserviceable message should be red/orange-tinted').toMatch(
          /rgb\((2[0-5]\d|1\d\d),/,
        );

        const sizeState = await this.page.evaluate(() => {
          const wrappers = [
            ...document.querySelectorAll('.size-buttons-size-container .size-buttons-buttonContainer'),
          ];
          const disabledCount = document.querySelectorAll('.size-buttons-size-button-disabled').length;
          const strikeCount = document.querySelectorAll('.size-buttons-size-strike-show').length;
          return { total: wrappers.length, disabledCount, strikeCount };
        });

        expect(sizeState.total).toBeGreaterThan(0);
        expect(
          sizeState.disabledCount,
          'All sizes should be disabled for unserviceable pincode',
        ).toBe(sizeState.total);
        expect(
          sizeState.strikeCount,
          'All sizes should be crossed out for unserviceable pincode',
        ).toBe(sizeState.total);

        const addToBagBtn = this.page.locator(SELECTORS.pdp.addToBagButton).first();
        await expect(
          addToBagBtn,
          'ADD TO BAG should be greyed out / disabled for unserviceable pincode',
        ).toHaveClass(/pdp-sc-addToBag-disabled|disabled/i);

        await this.actions.markVerified(
          this.errorMessage,
          `${usedUnserviceablePincode} Unserviceable (${sizeState.disabledCount}/${sizeState.total} Sizes Crossed Out)`,
        );
      },
      `Unserviceable Pincode (${usedUnserviceablePincode})`,
      this.container,
    );

    return { usedUnserviceablePincode, primary100000AcceptedByLiveApi };
  }

  public async checkPincodeAndVerify(
    pincode: string,
    options?: { useEnter?: boolean; verifySizesAndBagRestored?: boolean },
  ): Promise<PincodeServiceabilitySnapshot> {
    await this.ensureInputEditable();
    await this.input.fill('');
    await this.actions.type(this.input, pincode, 'Delivery Pincode Input');

    if (options?.useEnter) {
      await this.actions.pressKey(this.input, 'Enter', 'Delivery Pincode Input');
    } else {
      await this.actions.click(this.checkButton, 'Pincode Check Button');
    }

    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.greenTick, 'Green pincode tick should appear').toBeVisible();
        await expect(this.changeButton, 'Pincode Change link should appear').toBeVisible();
        await expect(this.input).toHaveValue(pincode);

        await this.actions.markVerified(this.greenTick, `Pincode ${pincode} Green Tick`);
        await this.actions.markVerified(this.changeButton, 'Pincode Change Link');

        let titles: string[] = [];
        let deliveryDateText = '';
        let payOnDeliveryText = '';
        let returnPolicyText = '';

        await expect
          .poll(
            async () => {
              titles = (await this.serviceTitles.allInnerTexts()).map((t) => t.trim());
              deliveryDateText =
                titles.find((t) => EXPECTED_MESSAGES.pdp.deliveryDatePattern.test(t)) ?? '';
              payOnDeliveryText =
                titles.find((t) => EXPECTED_MESSAGES.pdp.payOnDelivery.test(t)) ?? '';
              returnPolicyText =
                titles.find((t) => EXPECTED_MESSAGES.pdp.returnPolicy.test(t)) ?? '';
              return Boolean(deliveryDateText && payOnDeliveryText && returnPolicyText);
            },
            {
              message: `Expected pincode serviceability details to finish loading (got: ${titles.join(' | ')})`,
              timeout: 12_000,
            },
          )
          .toBe(true);

        expect(deliveryDateText, `Expected delivery date in [${titles.join(' | ')}]`).toMatch(
          EXPECTED_MESSAGES.pdp.deliveryDatePattern,
        );
        expect(payOnDeliveryText, `Expected Pay on delivery in [${titles.join(' | ')}]`).toMatch(
          EXPECTED_MESSAGES.pdp.payOnDelivery,
        );
        expect(returnPolicyText, `Expected Easy 7 days return in [${titles.join(' | ')}]`).toMatch(
          EXPECTED_MESSAGES.pdp.returnPolicy,
        );

        if (options?.verifySizesAndBagRestored) {
          await expect
            .poll(
              async () =>
                this.page.evaluate(() => {
                  const total = document.querySelectorAll(
                    '.size-buttons-size-container .size-buttons-buttonContainer',
                  ).length;
                  const disabled = document.querySelectorAll(
                    '.size-buttons-size-button-disabled',
                  ).length;
                  return total > 0 && disabled < total;
                }),
              { message: 'Available sizes should re-enable for serviceable pincode', timeout: 10_000 },
            )
            .toBe(true);

          await expect(this.page.locator(SELECTORS.pdp.addToBagButton).first()).not.toHaveClass(
            /pdp-sc-addToBag-disabled|disabled/i,
          );
        }

        await this.actions.markVerified(
          this.serviceTitles.first().locator('..').locator('..'),
          'Delivery Date, COD & 7-Day Return Restored',
        );

        return {
          pincode,
          hasGreenTick: true,
          hasChangeButton: true,
          deliveryDateText,
          payOnDeliveryText,
          returnPolicyText,
        };
      },
      `Pincode ${pincode} Serviceability`,
      this.container,
    );
  }
}
