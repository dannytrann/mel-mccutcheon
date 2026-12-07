// Mel's CD, "Between Roots". Pricing lives here (not in Tina) because the
// order form's running total and the order email both depend on it.
// The section's wording and image are editable in Tina (homepage → "CD").

export const CD = {
  title: "Between Roots",
  artist: "Mel McCutcheon",
  tracks: [
    "Bye Bye Blackbird",
    "Blues for Mama",
    "If I Had You",
    "Come Rain or Come Shine",
    "Besame Mucho",
    "Have You Met 'Ol Jones?",
    "Green Dolphin Street",
    "Black Orpheus",
    "The Old Country",
    "Don't Explain",
  ],
  musicians: "Mel McCutcheon (vocals), Doug Anderson (guitar), Brock Meades (bass), Beau Stocker (drums)",
};

export const PRICE_LABEL = ["$30 each · 2 for $55 · 3 for $75", "4 or more: $20 each"];
export const MAX_QTY = 10;

// $30 each, 2 for $55, 3 for $75, then $20 for each CD after the third.
export function priceFor(qty: number) {
  if (qty <= 3) return [0, 30, 55, 75][qty];
  return 75 + (qty - 3) * 20;
}

// How much less than $30 apiece an order of `qty` CDs costs.
export function savingsFor(qty: number) {
  return qty * 30 - priceFor(qty);
}

export type Delivery = "pickup" | "mail";
