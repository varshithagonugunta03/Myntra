export interface ProductTileSnapshot {
  index: number;
  productId: string | null;
  brand: string;
  name: string;
  href: string;
  hasVisibleImage: boolean;
  imageLoaded: boolean;
  priceText: string;
  sellingPrice: number;
  hasDiscount: boolean;
  strikeMrpText: string | null;
  strikeMrpValue: number | null;
  discountBadgeText: string | null;
  discountPercent: number | null;
  hasRatingContainer: boolean;
  ratingText: string | null;
  ratingCountText: string | null;
  isAd: boolean;
}

export interface SizeButtonSnapshot {
  label: string;
  isOutOfStock: boolean;
  isSelected: boolean;
  hasStrikeLine: boolean;
  lowStockText: string | null;
}

export interface ProductDetailSnapshot {
  brand: string;
  name: string;
  ratingText: string | null;
  ratingCountText: string | null;
  sellingPriceText: string;
  sellingPrice: number;
  mrpText: string | null;
  mrpValue: number | null;
  discountText: string | null;
  taxNote: string;
  galleryImageCount: number;
  brokenGalleryImages: number;
}

export interface PincodeServiceabilitySnapshot {
  pincode: string;
  hasGreenTick: boolean;
  hasChangeButton: boolean;
  deliveryDateText: string;
  payOnDeliveryText: string;
  returnPolicyText: string;
}

export interface ProductHeaderAndPricingSnapshot {
  brand: string;
  name: string;
  breadcrumbs: string[];
  hasRatingBox: boolean;
  ratingText: string | null;
  ratingCountText: string | null;
  sellingPriceText: string;
  sellingPrice: number;
  isDiscounted: boolean;
  mrpText: string | null;
  discountText: string | null;
  taxNote: string;
}

export interface ProductMoreColorsBaseline {
  productCode: string;
  name: string;
  sellingPriceText: string;
  sellingPrice: number;
  colorHint: string;
  thumbnailColors: string[];
}
