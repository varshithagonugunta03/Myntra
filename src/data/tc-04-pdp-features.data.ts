export interface Tc04TestData {
  testCaseId: string;
  title: string;
  targetUrl: string;
  searchKeyword: string;
  maxProductsToScanForMoreColors: number;
  pincodes: {
    invalidFiveDigit: string;
    leadingZero: string;
    unserviceable: string;
    fallbackUnserviceable: string;
    valid: string;
  };
}

export const TC_04_DATA: Tc04TestData = {
  testCaseId: 'TC-04',
  title: 'Product page features: image viewer, size chart, pincode check, offers, details and More Colors (no login)',
  targetUrl: 'https://www.myntra.com',
  searchKeyword: 'roadster sleeveless tshirt',
  maxProductsToScanForMoreColors: 15,
  pincodes: {
    invalidFiveDigit: '12345',
    leadingZero: '000000',
    unserviceable: '100000',
    fallbackUnserviceable: '888888',
    valid: '560001',
  },
};
