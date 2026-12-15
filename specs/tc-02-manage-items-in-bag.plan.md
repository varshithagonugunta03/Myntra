# Myntra Bag Management Test Plan (TC-02)

## Application Overview

End-to-end guest bag management workflow on Myntra desktop web (`https://www.myntra.com/checkout/cart`) verifying empty bag entry, adding two distinct products across multiple tabs, quantity and size modal edits, individual and bulk item selection/deselection price math, item removal modal cancellation vs confirmation, `F5` reload persistence without login, and clean session teardown.

## Test Scenarios

### 1. Bag Management (Logged-Out User)

**Seed:** `tests/seed.spec.ts`

#### 1.1. tc-02-manage-items-in-bag

**File:** `tests/ui-testing/shopping-journey/tc-02-manage-items-in-bag.spec.ts`

**Steps:**
  1. Open `https://www.myntra.com/checkout/cart`
    - expect: Empty bag page shows "Hey, it feels so light!", "There is nothing in your bag. Let's add some items." and an ADD ITEMS FROM WISHLIST button
  2. Click the Myntra logo at the top left, click the search bar, type `men tshirts` and press Enter
    - expect: Search results page opens titled "Men T-Shirts" with product count next to it
  3. Click the first product with at least 2 available non-low-stock sizes (`Product A`) and note its price and MRP
    - expect: Product page opens in a new tab showing brand, name, price, crossed-out MRP and discount % only if discounted, and sizes under SELECT SIZE while the search results tab stays open
  4. Pick the first available non-low-stock size and click ADD TO BAG
    - expect: "Added to bag" shows, button changes to "GO TO BAG →", and Bag icon count becomes 1
  5. Switch back to the search results tab, click a different product (`Product B`), pick its first available non-low-stock size and click ADD TO BAG
    - expect: Product B opens in a third tab, "Added to bag" shows, and Bag icon count becomes 2
  6. Click GO TO BAG (or top-right Bag icon)
    - expect: Bag page shows "2/2 Items Selected" and both items with their sizes and Qty 1
  7. Check Price Details on the right side
    - expect: Shows "(2 Items)", Total MRP equals sum of both MRPs, and Total Amount = Total MRP - Discount on MRP + Platform Fee
  8. Click "Qty: 1" under Product A's name
    - expect: "Select Quantity" popup opens with options 1-10 (1 highlighted) and a DONE button
  9. Pick 2 and click DONE
    - expect: Shows "Qty: 2", Product A's price doubles, and Total MRP, Discount and Total Amount update accordingly
  10. Click "Size" under Product A's name
    - expect: Popup opens with product image, name, price, "Select Size" (current size highlighted, OOS sizes crossed out), seller name and DONE button
  11. Pick a different available size and click DONE
    - expect: Shows the new size, Qty stays 2, and Total Amount does not change
  12. Untick the checkbox at the top left of Product B's card
    - expect: Header shows "1/2 Items Selected" and Price Details only counts Product A
  13. Untick the checkbox next to "ITEMS SELECTED" above the item list
    - expect: Shows "0/2 Items Selected" and Total MRP and Total Amount are ₹0 with no Platform Fee
  14. Tick the checkbox next to "ITEMS SELECTED" again
    - expect: Shows "2/2 Items Selected" and totals return to Step 11 values
  15. Click × at the top right of Product B's card
    - expect: "Move from Bag" popup shows "Are you sure you want to move this item from bag?" with REMOVE and MOVE TO WISHLIST
  16. Close the popup with × at its top right
    - expect: Product B remains in the bag and header still shows "2/2 Items Selected"
  17. Click × on Product B's card again and click REMOVE in the popup
    - expect: Product B is removed, "1/1 Items Selected" shows, and Price Details shows "(1 Item)"
  18. Reload the page (`F5`)
    - expect: Product A persists with the same size, Qty 2, and Total Amount without login
  19. Click × on Product A's card and click REMOVE in the popup
    - expect: Empty bag page from Step 1 shows again
  20. Click the Myntra logo at the top left
    - expect: Home page opens and the Bag icon at the top right shows no active item count
  21. Post-test data cleanup
    - expect: Any leftover bag items (on failure), localStorage/sessionStorage across tabs, and cookies are cleared cleanly
