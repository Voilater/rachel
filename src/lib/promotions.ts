/**
 * Happy New Year offer: free shipping on every order from 1 Jan 2027 00:00 to
 * 7 Jan 2027 23:59 India time. Outside these dates the site behaves as usual
 * on its own: no banner, normal courier charges. To run a new offer, change
 * the dates and messages here.
 */
export const FREE_SHIPPING_PROMO = {
  startsAt: Date.parse("2027-01-01T00:00:00+05:30"),
  endsAt: Date.parse("2027-01-08T00:00:00+05:30"),
  banner: "Happy New Year 2027! Free shipping on all orders · 1–7 January",
  cartMessage: "Happy New Year 2027! Shipping is free on all orders until 7 January.",
};

export function isFreeShippingPromoActive(now: number = Date.now()) {
  return now >= FREE_SHIPPING_PROMO.startsAt && now < FREE_SHIPPING_PROMO.endsAt;
}
