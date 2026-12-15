# Myntra Menu Browse, Multi-Filter, Sort & Pagination Test Plan (TC-03)

## Application Overview

End-to-end guest browsing workflow on Myntra desktop web (`https://www.myntra.com`) starting from the top `MEN` mega-menu to `Casual Shirts`, verifying left and top filter bars, pagination, multi-filter stacking (`Color: Blue`, `Discount Range: 50% and above`, `Brand: Roadster`), `Better Discount` sorting, chip removal, `Page 2` navigation, reload persistence, multi-tab PDP inspection & closing, `CLEAR ALL` reset, and returning to the homepage.

## Test Scenarios

### 1. Menu Browse, Filters, Sort & Pagination (Logged-Out User)

**Seed:** `tests/seed.spec.ts`

#### 1.1. tc-03-menu-filters-pagination

**File:** `tests/ui-testing/shopping-journey/tc-03-menu-filters-pagination.spec.ts`

**Steps:**
  1. Open `https://www.myntra.com`
    - expect: Home page loads with MEN, WOMEN, KIDS, HOME, BEAUTY, GENZ and STUDIO in the top menu
  2. Hover over `MEN` in the top menu
    - expect: Menu panel opens with columns such as Topwear, Indian & Festive Wear, Bottomwear, Innerwear & Sleepwear, Footwear, Sports & Active Wear and Gadgets
  3. Click `Casual Shirts` under Topwear
    - expect: Page opens with breadcrumb "Home / Clothing / Shirts / Casual Shirts for Men" and title "Casual Shirts for Men - N items"
  4. Check the Filters panel on the left and the filter bar above the grid
    - expect: Left side shows BRAND, PRICE (₹100 - ₹10,100+), COLOR and DISCOUNT RANGE (10%–90% and above); top bar shows Add-Ons, Bundles, Collar, Country of Origin, Craft, Fabrics, "+ N more" and "Sort by : Recommended"
  5. Scroll to the bottom of the grid
    - expect: Pagination shows "Page 1 of N" with Previous and Next
  6. Under COLOR, tick `Blue`
    - expect: "Blue" chip appears above the grid, item count drops, and CLEAR ALL appears next to FILTERS
  7. Under DISCOUNT RANGE, select `50% and above`
    - expect: "50 % and above" chip is added and item count drops further
  8. Check the discount % on the product cards
    - expect: Every inspected card shows 50% OFF or more
  9. Under BRAND, tick `Roadster`
    - expect: "Roadster" chip is added (3 chips in total) and item count drops further
  10. Check the brand name on the product cards
    - expect: Every card's brand is Roadster
  11. Hover over "Sort by : Recommended" and choose `Better Discount`
    - expect: Label changes to "Sort by : Better Discount" and cards are ordered by discount % highest first
  12. Click the `×` on the "Blue" chip
    - expect: Blue chip is removed, Blue is unticked under COLOR, count goes up, and the other two chips and sort stay
  13. Scroll to the bottom and click `Next`
    - expect: Pagination shows "Page 2 of N", and chips and sort stay the same
  14. Reload the page
    - expect: Both chips and "Better Discount" sort stay applied (with observed pagination page annotated)
  15. Click any product card
    - expect: Product opens in a new tab as a Roadster item with 50% OFF or more
  16. Close the product tab and return to the results tab
    - expect: Results tab still shows the same chips, sort and item count
  17. Click `CLEAR ALL` next to FILTERS
    - expect: All chips are removed, CLEAR ALL disappears, and item count goes back to full category total
  18. Check BRAND, COLOR and DISCOUNT RANGE sections
    - expect: No checkbox or option is selected
  19. Scroll to the bottom of the grid
    - expect: Pagination shows "Page 1 of N" for the full category as in Step 5
  20. Click the Myntra logo at the top left
    - expect: Home page opens
  21. Post-test data cleanup
    - expect: Guest storage and cookies are cleared so repeated runs start clean
