# Myntra Shopping Journey Test Plan

## Application Overview

End-to-end guest shopping workflow on Myntra desktop web (`https://www.myntra.com`) covering homepage navigation, keyword search, product listing tile verification, left-panel brand filtering, sort ordering, multi-tab product detail inspection, size & pincode serviceability validation, add-to-bag, checkout bag price math, and guest checkout auth redirection with cart persistence.

## Test Scenarios

### 1. Shopping Journey (Logged-Out User)

**Seed:** `tests/seed.spec.ts`

#### 1.1. tc-01-search-filter-sort-add-to-bag

**File:** `tests/ui-testing/shopping-journey/tc-01-search-filter-sort-add-to-bag.spec.ts`

**Steps:**
  1. Open `https://www.myntra.com`
    - expect: Home page loads with logo, MEN/WOMEN/KIDS/HOME/BEAUTY/GENZ/STUDIO menu, search bar, Profile, Wishlist and empty Bag
  2. Click the search bar
    - expect: Search field is focused
  3. Type `men tshirts` and press Enter
    - expect: Product list opens titled "Men T-Shirts" with a product count
  4. Scroll through the product tiles in the grid so all images load, and check each tile
    - expect: Each tile shows an image, brand, product name and price; crossed-out MRP and discount % appear only on discounted items; rating and rating count appear only on rated items
  5. Check the Filters panel on the left
    - expect: Categories, Brand, Price, Color and Discount Range sections are shown
  6. Tick `Roadster` under Brand
    - expect: Results show only Roadster, a "Roadster ×" chip appears, the count updates and CLEAR ALL appears
  7. Hover over "Sort by: Recommended"
    - expect: List opens with Recommended, What's New, Popularity, Better Discount, Price: High to Low, Price: Low to High, Customer Rating
  8. Choose "Price: Low to High"
    - expect: Label changes to "Sort by: Price: Low to High" and list goes from cheapest to most expensive
  9. Click the first product
    - expect: Product page opens (in a new tab) with brand, name, rating, price, MRP, discount and "inclusive of all taxes"
  10. Check the image gallery
    - expect: Several product images load and none are broken
  11. Click ADD TO BAG without picking a size
    - expect: Red "Please select a size" message appears and nothing is added
  12. Check the size buttons
    - expect: Out-of-stock sizes are crossed out and cannot be clicked; low-stock sizes show an "N left" badge
  13. Pick an available size (`L`)
    - expect: Size is highlighted, "Please select a size" goes away, and seller name is shown
  14. Enter pincode `560001` and click Check
    - expect: Pincode shows green tick, Change link, delivery date, "Pay on delivery available" and "Easy 7 days return & exchange"
  15. Click ADD TO BAG
    - expect: "Added to bag" toast shows, Bag icon count becomes 1, and button changes to "GO TO BAG →"
  16. Click GO TO BAG
    - expect: Checkout bag page opens with BAG → ADDRESS → PAYMENT steps and "100% SECURE"
  17. Check the item card
    - expect: Correct brand, name, size and price are shown, item is ticked, and "1/1 Items Selected" header has REMOVE and MOVE TO WISHLIST
  18. Check Price Details
    - expect: Total MRP minus Discount on MRP plus Platform Fee equals Total Amount
  19. Click PLACE ORDER
    - expect: Login or Signup page opens with mobile number field, Terms & Privacy checkbox and CONTINUE button
  20. Click the Bag icon at the top right without logging in
    - expect: Bag page opens with the same item, size, qty, items-selected count and Total Amount as before
  21. Post-test data cleanup
    - expect: Added item is removed from the bag via UI confirmation modal, empty bag state is verified, and browser storage/cookies are cleared
