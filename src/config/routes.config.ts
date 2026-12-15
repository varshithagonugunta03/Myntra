export const ROUTES = {
  home: '/',
  cart: '/checkout/cart',
  login: '/login',
} as const;

export const ROUTE_PATTERNS = {
  home: /^https:\/\/(www\.)?myntra\.com\/?(\?.*)?$/i,
  searchResults: /\/men-tshirts\b/i,
  casualShirts: /\/men-casual-shirts\b/i,
  productDetail: /\/buy(\?.*)?$/i,
  cart: /\/checkout\/cart\b/i,
  login: /\/login\b/i,
} as const;
