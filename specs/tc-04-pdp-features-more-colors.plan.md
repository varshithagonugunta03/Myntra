# TC-04 Test Plan: Product Page Features & More Colors (No Login)

## Overview
- **Test Case ID**: TC-04
- **Title**: Product page features: image viewer, size chart, pincode check, offers, details and More Colors (no login)
- **Module**: Search -> Product page
- **Preconditions**: Fresh non-logged-in Desktop Chrome session, empty bag, unpinned delivery pincode
- **Test Data**:
  - Search keyword: `roadster sleeveless tshirt`
  - Candidate filter: First product whose PDP renders a populated `MORE COLORS` section
  - Pincodes: `12345` (invalid 5-digit), `000000` (leading-zero blocked), `100000` (with fallback unserviceable 6-digit `888888` when `100000` routes as partially serviceable), and `560001` (valid serviceable)
- **Seed**: `tests/seed.spec.ts`

## Execution Steps
1. Open `https://www.myntra.com`, focus header search, search `roadster sleeveless tshirt`. Open products from results in new tabs until a PDP with visible `MORE COLORS` thumbnails is found; close tabs without `MORE COLORS` and return to results. Verify breadcrumb, brand, name, and conditional rating box (`X ★ | N Ratings`).
2. Verify right-column selling price (bold), green `"inclusive of all taxes"`, and when discounted crossed-out `MRP ₹xxx` plus orange `(X% OFF)`.
3. Click top-left gallery photo -> verify fullscreen image viewer with left thumbnails, `<`/`>` arrows, and `×` close button.
4. Click `>` arrow -> verify next image shows in the viewer.
5. Click `×` at top right -> verify viewer closes cleanly.
6. Click `SIZE CHART >` -> verify side panel shows product image, name, price, delivery info/date placeholder, `Size Chart` & `How to measure` tabs, inch measurement table, and crossed-out OOS rows if any.
7. Click `cm` toggle -> verify values convert (`cm ≈ inches × 2.54`) and note shows `* Garment Measurements in Cms`.
8. Click `How to measure` tab -> verify illustration and guide render.
9. Switch back to `Size Chart` tab, pick radio for first available size -> verify bold row and active `ADD TO BAG`.
10. Close Size Chart (`×` top left) -> verify PDP `SELECT SIZE` keeps the chosen size selected.
11. Under `DELIVERY OPTIONS`, click `Change` (or focus field), enter `12345` and click `Check` -> check for `"enter a valid 6-digit pincode"` error (reports live Myntra validation defect softly while continuing remaining steps).
12. Clear field and type `000000` -> verify input remains empty; enter unserviceable 6-digit pincode (`100000` / fallback `888888`) -> verify `"Unfortunately we do not ship to your pincode"` error, crossed-out sizes, and disabled `ADD TO BAG`.
13. Click `Change`, enter `560001` and press `Enter` -> verify green tick, `Change`, `"Get it by <date>"`, `"Pay on delivery available"`, return/exchange policy, and sizes + `ADD TO BAG` enabled again.
14. Check `BEST OFFERS` -> verify Best Price, coupon code + conditions, bank offers, and `"View Eligible Products"` link.
15. Scroll to `PRODUCT DETAILS` -> verify description, Size & Fit, Material & Care, `Product Code` matching URL product ID, and Seller.
16. Scroll to `RATINGS` -> when rated, match average rating and count with Step 1 rating box, verify 5★–1★ bars, Customer Reviews, and optional Customer Photos.
17. Scroll to `SIMILAR PRODUCTS` (when rendered) -> verify product tiles with image, brand, name, and price.
18. Scroll back to top, locate `MORE COLORS` below price & above `SELECT SIZE`, capture colour hint, product name, price, and URL product code.
19. Click first `MORE COLORS` thumbnail -> verify new PDP opens in the **same tab** with own name, price, sizes, and different URL product code.
20. Verify `MORE COLORS` thumbnails on new PDP, hover thumbnails to inspect colour titles and locate the Step 18 colour thumbnail, then click browser **Back** -> verify same tab restores original PDP name, price, and product code.

## Data Cleanup & Repeatability
- Automatic pre-test & post-test cleanup via `testDataCleaner` clears checked pincode/storage/cookies and ensures 0 cart items so repeat runs start completely unpinned.
