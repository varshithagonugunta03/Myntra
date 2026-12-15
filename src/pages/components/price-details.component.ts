import { expect, Locator, Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { CartPriceBreakdown } from '@app-types/cart.types';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';
import { parseRupeeAmount } from '@utils/parsers/price.parser';

export class PriceDetailsComponent {
  private readonly actions: HighlightedActions;
  public readonly container: Locator;
  public readonly header: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.container = page.locator(SELECTORS.cart.priceBlockContainer).first();
    this.header = page.locator(SELECTORS.cart.priceHeader).first();
  }

  public async readBreakdown(): Promise<CartPriceBreakdown> {
    return this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.container).toBeVisible();
        const raw = await this.page.evaluate((labels) => {
          const readRowValue = (labelPrefix: string, selector: string): { found: boolean; value: string } => {
            const rows = [...document.querySelectorAll(selector)];
            const match = rows.find((row) =>
              (row.firstElementChild?.textContent ?? '').trim().startsWith(labelPrefix),
            );
            return {
              found: Boolean(match),
              value: match?.querySelector('.priceDetail-base-value')?.textContent?.trim() ?? '',
            };
          };

          const headerText =
            document.querySelector('.priceBlock-base-priceHeader')?.textContent?.trim() ?? '';
          const mrp = readRowValue(labels.totalMrp, '#priceBlock .priceDetail-base-row');
          const discount = readRowValue(labels.discountOnMrp, '#priceBlock .priceDetail-base-row');
          const coupon = readRowValue(labels.couponDiscount, '#priceBlock .priceDetail-base-row');
          const platform = readRowValue(labels.platformFee, '#priceBlock .priceDetail-base-row');
          const total = readRowValue(labels.totalAmount, '#priceBlock .priceDetail-base-total');

          return {
            headerText,
            totalMrp: mrp.value,
            discountOnMrp: discount.value,
            couponDiscount: coupon.value,
            platformFee: platform.value,
            hasPlatformFeeRow: platform.found,
            totalAmount: total.value,
          };
        }, EXPECTED_MESSAGES.cart.priceLabels);

        const breakdown: CartPriceBreakdown = {
          headerText: raw.headerText,
          totalMrp: raw.totalMrp && /\d/.test(raw.totalMrp) ? parseRupeeAmount(raw.totalMrp) : 0,
          discountOnMrp:
            raw.discountOnMrp && /\d/.test(raw.discountOnMrp)
              ? parseRupeeAmount(raw.discountOnMrp)
              : 0,
          couponDiscount:
            raw.couponDiscount && /\d/.test(raw.couponDiscount)
              ? parseRupeeAmount(raw.couponDiscount)
              : 0,
          platformFee:
            raw.platformFee && /\d/.test(raw.platformFee) ? parseRupeeAmount(raw.platformFee) : 0,
          hasPlatformFeeRow: raw.hasPlatformFeeRow,
          totalAmount:
            raw.totalAmount && /\d/.test(raw.totalAmount) ? parseRupeeAmount(raw.totalAmount) : 0,
          rawTexts: {
            totalMrp: raw.totalMrp,
            discountOnMrp: raw.discountOnMrp,
            couponDiscount: raw.couponDiscount,
            platformFee: raw.platformFee,
            totalAmount: raw.totalAmount,
          },
        };

        const couponSegment =
          breakdown.couponDiscount > 0 ? ` - ₹${breakdown.couponDiscount}` : '';
        await this.actions.markVerified(
          this.container,
          `${breakdown.headerText}: ₹${breakdown.totalMrp} - ₹${breakdown.discountOnMrp}${couponSegment} + ₹${breakdown.platformFee} = ₹${breakdown.totalAmount}`,
        );

        return breakdown;
      },
      'Cart Price Details Breakdown',
      this.container,
    );
  }
}
