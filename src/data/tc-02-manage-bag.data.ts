export interface Tc02TestData {
  testCaseId: string;
  title: string;
  cartUrl: string;
  searchKeyword: string;
  targetQuantityForProductA: number;
  maxCandidatesToProbe: number;
}

export const TC_02_DATA: Tc02TestData = {
  testCaseId: 'TC-02',
  title: 'Manage items in the bag: change quantity and size, deselect, remove (no login)',
  cartUrl: 'https://www.myntra.com/checkout/cart',
  searchKeyword: 'men tshirts',
  targetQuantityForProductA: 2,
  maxCandidatesToProbe: 12,
};
