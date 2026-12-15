export interface Tc01TestData {
  testCaseId: string;
  title: string;
  targetUrl: string;
  searchKeyword: string;
  brandFilter: string;
  sortValue: string;
  sortDisplayLabel: string;
  preferredSize: string;
  pincode: string;
  tilesToVerifyOnGrid: number;
  sortedTilesToCheck: number;
}

export const TC_01_DATA: Tc01TestData = {
  testCaseId: 'TC-01',
  title: 'Search, filter and sort to add a product to the bag (logged-out user)',
  targetUrl: 'https://www.myntra.com',
  searchKeyword: 'men tshirts',
  brandFilter: 'Roadster',
  sortValue: 'price_asc',
  sortDisplayLabel: 'Price: Low to High',
  preferredSize: 'L',
  pincode: '560001',
  tilesToVerifyOnGrid: 50,
  sortedTilesToCheck: 12,
};
