import { expect, Locator, Page } from '@playwright/test';
import { EXPECTED_MESSAGES } from '@constants/messages.constants';
import { SELECTORS } from '@constants/selectors.constants';
import { CartItemSnapshot } from '@app-types/cart.types';
import { ElementHighlighter } from '@utils/highlight/element-highlighter';
import { HighlightedActions } from '@utils/highlight/highlighted-actions';
import { parseRupeeAmount } from '@utils/parsers/price.parser';

export class CartItemCardComponent {
  private readonly actions: HighlightedActions;
  public readonly bulkStrip: Locator;
  public readonly bulkCheckbox: Locator;
  public readonly itemsSelectedLabel: Locator;
  public readonly bulkRemoveButton: Locator;
  public readonly bulkMoveToWishlistButton: Locator;
  public readonly allCards: Locator;
  public readonly firstCard: Locator;

  constructor(
    private readonly page: Page,
    highlighter: ElementHighlighter,
  ) {
    this.actions = new HighlightedActions(page, highlighter);
    this.bulkStrip = page.locator(SELECTORS.cart.bulkActionStrip).first();
    this.bulkCheckbox = page.locator(SELECTORS.cart.bulkSelectionCheckbox).first();
    this.itemsSelectedLabel = page.locator(SELECTORS.cart.itemsSelectedLabel).first();
    this.bulkRemoveButton = page.locator(SELECTORS.cart.bulkRemoveButton).first();
    this.bulkMoveToWishlistButton = page.locator(SELECTORS.cart.bulkMoveToWishlistButton).first();
    this.allCards = page.locator(SELECTORS.cart.itemCard);
    this.firstCard = this.allCards.first();
  }

  public cardFor(brand: string, name: string): Locator {
    return this.allCards
      .filter({ has: this.page.locator(SELECTORS.cart.itemBrand, { hasText: brand }) })
      .filter({ has: this.page.locator(SELECTORS.cart.itemNameLink, { hasText: name }) })
      .first();
  }

  public async verifySelectionHeader(selectedCount = 1, totalCount = 1): Promise<void> {
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(this.itemsSelectedLabel).toBeVisible();
        await expect(this.itemsSelectedLabel).toHaveText(
          EXPECTED_MESSAGES.cart.itemsSelectedPattern(selectedCount, totalCount),
        );
        if (selectedCount > 0) {
          await expect(this.bulkRemoveButton).toHaveText(EXPECTED_MESSAGES.cart.removeButton);
          await expect(this.bulkMoveToWishlistButton).toHaveText(
            EXPECTED_MESSAGES.cart.moveToWishlistButton,
          );
        }
        await this.actions.markVerified(
          this.bulkStrip,
          `${selectedCount}/${totalCount} ITEMS SELECTED`,
        );
      },
      `Cart Selection Header (${selectedCount}/${totalCount})`,
      this.bulkStrip,
    );
  }

  public async readSnapshot(card: Locator): Promise<CartItemSnapshot> {
    await expect(card).toBeVisible();

    const selectionToggle = card.locator(SELECTORS.cart.itemSelectionToggle).first();
    const selectedAttr = await selectionToggle.getAttribute('data-selection-selected');
    const brand = (await card.locator(SELECTORS.cart.itemBrand).first().innerText()).trim();
    const name = (await card.locator(SELECTORS.cart.itemNameLink).first().innerText()).trim();
    const sizeRaw = (await card.locator(SELECTORS.cart.itemSizeValue).first().innerText()).trim();
    const qtyRaw = (await card.locator(SELECTORS.cart.itemQtyValue).first().innerText()).trim();
    const priceRaw = (
      await card.locator(SELECTORS.cart.itemSellingPrice).first().innerText()
    ).trim();
    const mrpText = await card
      .locator(SELECTORS.cart.itemMrpStriked)
      .first()
      .innerText()
      .catch(() => '');

    return {
      brand,
      name,
      size: sizeRaw.replace(/^Size:\s*/i, '').trim(),
      quantity: Number.parseInt(qtyRaw.replace(/[^\d]/g, ''), 10),
      sellingPriceText: priceRaw,
      sellingPrice: parseRupeeAmount(priceRaw),
      mrpValue: mrpText.trim() ? parseRupeeAmount(mrpText) : null,
      isSelected: selectedAttr === 'true',
    };
  }

  public async readAndVerifyItemCard(
    expected: {
      brand: string;
      name: string;
      size: string;
      sellingPrice: number;
      quantity?: number;
    },
    cardLocator?: Locator,
  ): Promise<CartItemSnapshot> {
    const targetCard = cardLocator ?? this.cardFor(expected.brand, expected.name);
    return this.actions.runWithErrorHighlight(
      async () => {
        const snapshot = await this.readSnapshot(targetCard);
        expect(snapshot.isSelected, `${expected.brand} card should be ticked`).toBe(true);
        expect(snapshot.brand.toLowerCase()).toBe(expected.brand.toLowerCase());
        expect(snapshot.name.toLowerCase()).toBe(expected.name.toLowerCase());
        expect(snapshot.size.toUpperCase()).toBe(expected.size.toUpperCase());
        expect(snapshot.sellingPrice).toBe(expected.sellingPrice);
        if (expected.quantity !== undefined) {
          expect(snapshot.quantity).toBe(expected.quantity);
        }

        await this.actions.markVerified(
          targetCard,
          `Cart Item: ${snapshot.brand} (${snapshot.size}, Qty ${snapshot.quantity}, ₹${snapshot.sellingPrice})`,
        );

        return snapshot;
      },
      `Cart Item Card (${expected.brand})`,
      targetCard,
    );
  }

  public async openQuantityPopupAndChange(
    card: Locator,
    expectedCurrentQty: number,
    newQty: number,
    productLabel: string,
  ): Promise<void> {
    const qtyTrigger = card.locator(SELECTORS.cart.itemQtyTrigger).first();
    await this.actions.click(qtyTrigger, `Qty Trigger (${productLabel})`);

    const qtyModal = this.page.locator(SELECTORS.cart.qtyModal).first();
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(qtyModal).toBeVisible();
        await expect(this.page.locator(SELECTORS.cart.qtyModalHeader).first()).toHaveText(
          EXPECTED_MESSAGES.cart.qtyModalTitle,
        );

        const optionsCount = await this.page.locator(SELECTORS.cart.qtyModalOptions).count();
        expect(optionsCount, 'Expected quantity options 1-10').toBe(10);

        const currentOption = this.page
          .locator(SELECTORS.cart.qtyModalOptionByNumber(expectedCurrentQty))
          .first();
        await expect(currentOption).toHaveClass(/dialogs-base-selected/);
        await this.actions.markVerified(qtyModal, `Select Quantity Modal (1-10, ${expectedCurrentQty} Highlighted)`);

        const doneButton = this.page.locator(SELECTORS.cart.qtyModalDoneButton).first();
        await expect(doneButton).toBeVisible();
      },
      'Select Quantity Popup',
      qtyModal,
    );

    const targetOption = this.page.locator(SELECTORS.cart.qtyModalOptionByNumber(newQty)).first();
    await this.actions.click(targetOption, `Quantity ${newQty}`);

    const doneButton = this.page.locator(SELECTORS.cart.qtyModalDoneButton).first();
    await this.actions.click(doneButton, 'Quantity Modal DONE');
    await expect(qtyModal).toBeHidden();

    await expect(card.locator(SELECTORS.cart.itemQtyValue).first()).toHaveText(
      new RegExp(`Qty:\\s*${newQty}`, 'i'),
    );
    await this.actions.markVerified(qtyTrigger, `Updated Qty: ${newQty}`);
  }

  public async openSizePopupAndPickDifferentSize(
    card: Locator,
    currentSize: string,
    productLabel: string,
  ): Promise<string> {
    const sizeTrigger = card.locator(SELECTORS.cart.itemSizeTrigger).first();
    await this.actions.click(sizeTrigger, `Size Trigger (${productLabel})`);

    const sizeModal = this.page.locator(SELECTORS.cart.sizeModal).first();
    const chosenSize = await this.actions.runWithErrorHighlight(
      async () => {
        await expect(sizeModal).toBeVisible();
        await expect(this.page.locator(SELECTORS.cart.sizeModalImage).first()).toBeVisible();
        await expect(this.page.locator(SELECTORS.cart.sizeModalName).first()).toBeVisible();
        await expect(this.page.locator(SELECTORS.cart.sizeModalPrice).first()).toBeVisible();
        await expect(this.page.locator(SELECTORS.cart.sizeModalHeader).first()).toHaveText(
          EXPECTED_MESSAGES.cart.sizeModalTitle,
        );
        await expect(this.page.locator(SELECTORS.cart.sizeModalSeller).first()).toContainText(
          /Seller:\s*\S+/i,
        );
        await expect(this.page.locator(SELECTORS.cart.sizeModalDoneButton).first()).toBeVisible();

        const modalSizes = await this.page.evaluate(() => {
          const items = [
            ...document.querySelectorAll('.dialogs-base-container [data-testid^="sizelabel-"]'),
          ];
          return items.map((el) => {
            const label = el.querySelector('.sizeSelector-base-display')?.textContent?.trim() ?? '';
            const cls = el.className;
            const style = getComputedStyle(el);
            const hasStrike = Boolean(el.querySelector('[class*="strike"], [class*="Strike"]'));
            const isDisabled =
              /disabled|strike/i.test(cls) ||
              hasStrike ||
              style.pointerEvents === 'none' ||
              style.textDecorationLine.includes('line-through');
            const isSelected = /selected/i.test(cls);
            return { label, isDisabled, isSelected };
          });
        });

        const selectedEntry = modalSizes.find((s) => s.isSelected);
        expect(selectedEntry?.label.toUpperCase()).toBe(currentSize.toUpperCase());

        const oosEntry = modalSizes.find((s) => s.isDisabled);
        if (oosEntry) {
          const oosEl = this.page
            .locator(SELECTORS.cart.sizeModalOptions)
            .filter({ has: this.page.locator(SELECTORS.cart.sizeModalOptionLabel, { hasText: new RegExp(`^${oosEntry.label}$`) }) })
            .first();
          await this.actions.markVerified(oosEl, `OOS Size "${oosEntry.label}" Crossed Out`);
        }

        const otherAvailable = modalSizes.find(
          (s) => !s.isDisabled && !s.isSelected && s.label.toUpperCase() !== currentSize.toUpperCase(),
        );
        if (!otherAvailable) {
          throw new Error(`No alternative in-stock size available besides "${currentSize}".`);
        }

        await this.actions.markVerified(
          sizeModal,
          `Select Size Modal (Current: ${currentSize}, Seller Shown)`,
        );
        return otherAvailable.label;
      },
      'Select Size Popup',
      sizeModal,
    );

    const newSizeOption = this.page
      .locator(SELECTORS.cart.sizeModalOptions)
      .filter({
        has: this.page.locator(SELECTORS.cart.sizeModalOptionLabel, {
          hasText: new RegExp(`^${chosenSize}$`),
        }),
      })
      .first();
    await this.actions.click(newSizeOption, `New Size ${chosenSize}`);

    const doneButton = this.page.locator(SELECTORS.cart.sizeModalDoneButton).first();
    await this.actions.click(doneButton, 'Size Modal DONE');
    await expect(sizeModal).toBeHidden();

    await expect(card.locator(SELECTORS.cart.itemSizeValue).first()).toHaveText(
      new RegExp(`Size:\\s*${chosenSize}`, 'i'),
    );
    await this.actions.markVerified(sizeTrigger, `Updated Size: ${chosenSize}`);
    return chosenSize;
  }

  public async toggleCardSelection(
    card: Locator,
    expectedSelected: boolean,
    label: string,
  ): Promise<void> {
    const checkbox = card.locator(SELECTORS.cart.itemSelectionToggle).first();
    await this.actions.click(
      checkbox,
      `${expectedSelected ? 'Tick' : 'Untick'} ${label} Checkbox`,
    );
    await this.actions.runWithErrorHighlight(
      async () => {
        if (expectedSelected) {
          await expect(checkbox).toHaveAttribute('data-selection-selected', 'true');
        } else {
          await expect(checkbox).not.toHaveAttribute('data-selection-selected', 'true');
        }
        await this.actions.markVerified(
          checkbox,
          `${label} Checkbox ${expectedSelected ? 'Ticked' : 'Unticked'}`,
        );
      },
      `${label} Checkbox State`,
      checkbox,
    );
  }

  public async toggleBulkSelection(
    expectedSelectedCount: number,
    totalCount: number,
    actionLabel: string,
  ): Promise<void> {
    const waitForCartEditResponse = (): Promise<number | null> =>
      this.page
        .waitForResponse((resp) => /\/gateway\/v\d+\/cart\/.*\/edit/i.test(resp.url()), {
          timeout: 6000,
        })
        .then((resp) => resp.status())
        .catch(() => null);

    const firstStatusPromise = waitForCartEditResponse();
    await this.actions.click(this.bulkCheckbox, actionLabel);
    const firstStatus = await firstStatusPromise;

    if (firstStatus !== null && firstStatus >= 500) {
      await this.page.waitForTimeout(600);
      const retryStatusPromise = waitForCartEditResponse();
      await this.actions.click(this.bulkCheckbox, `${actionLabel} (Retry After Server ${firstStatus})`);
      await retryStatusPromise;
    }

    await this.verifySelectionHeader(expectedSelectedCount, totalCount);
  }

  public async clickRemoveIconAndVerifyMoveModal(card: Locator, productLabel: string): Promise<void> {
    const closeIcon = card.locator(SELECTORS.cart.itemRemoveIcon).first();
    await this.actions.click(closeIcon, `Remove × Icon (${productLabel})`);

    const modal = this.page.locator(SELECTORS.cart.moveFromBagModal).first();
    await this.actions.runWithErrorHighlight(
      async () => {
        await expect(modal).toBeVisible();
        await expect(this.page.locator(SELECTORS.cart.moveFromBagTitle).first()).toHaveText(
          EXPECTED_MESSAGES.cart.moveFromBagTitle,
        );
        await expect(this.page.locator(SELECTORS.cart.moveFromBagMessage).first()).toContainText(
          EXPECTED_MESSAGES.cart.moveFromBagPrompt,
        );
        await expect(this.page.locator(SELECTORS.cart.moveFromBagRemoveButton).first()).toBeVisible();
        await expect(this.page.locator(SELECTORS.cart.moveFromBagWishlistButton).first()).toBeVisible();
        await this.actions.markVerified(modal, '"Move from Bag" Popup (REMOVE & MOVE TO WISHLIST)');
      },
      'Move from Bag Popup',
      modal,
    );
  }

  public async dismissActiveModalWithCloseX(): Promise<void> {
    const closeBtn = this.page.locator(SELECTORS.cart.activeModalClose).first();
    await this.actions.click(closeBtn, 'Close Modal ×');
    await expect(this.page.locator(SELECTORS.cart.activeDialog)).toHaveCount(0);
  }

  public async confirmRemoveInMoveModal(expectedRemainingCards: number): Promise<void> {
    const removeBtn = this.page.locator(SELECTORS.cart.moveFromBagRemoveButton).first();
    await this.actions.click(removeBtn, 'Confirm REMOVE in Popup');
    await expect(this.allCards).toHaveCount(expectedRemainingCards, { timeout: 10_000 });
  }
}
