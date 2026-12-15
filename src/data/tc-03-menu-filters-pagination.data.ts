export interface Tc03TestData {
  testCaseId: string;
  title: string;
  targetUrl: string;
  menuGroup: string;
  subCategoryHref: string;
  subCategoryLabel: string;
  colorFilter: string;
  minDiscountPercent: number;
  brandFilter: string;
  sortValue: string;
  sortDisplayLabel: string;
  tilesToCheckPerStep: number;
}

export const TC_03_DATA: Tc03TestData = {
  testCaseId: 'TC-03',
  title: 'Browse a category from the MEN menu, apply several filters and sort, then clear them (no login)',
  targetUrl: 'https://www.myntra.com',
  menuGroup: 'men',
  subCategoryHref: '/men-casual-shirts',
  subCategoryLabel: 'Casual Shirts',
  colorFilter: 'Blue',
  minDiscountPercent: 50,
  brandFilter: 'Roadster',
  sortValue: 'discount',
  sortDisplayLabel: 'Better Discount',
  tilesToCheckPerStep: 12,
};
