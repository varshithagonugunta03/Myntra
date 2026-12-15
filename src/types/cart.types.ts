export interface CartItemSnapshot {
  brand: string;
  name: string;
  size: string;
  quantity: number;
  sellingPriceText: string;
  sellingPrice: number;
  mrpValue?: number | null;
  isSelected: boolean;
}

export interface CartPriceBreakdown {
  headerText: string;
  totalMrp: number;
  discountOnMrp: number;
  couponDiscount: number;
  platformFee: number;
  hasPlatformFeeRow: boolean;
  totalAmount: number;
  rawTexts: {
    totalMrp: string;
    discountOnMrp: string;
    couponDiscount: string;
    platformFee: string;
    totalAmount: string;
  };
}
