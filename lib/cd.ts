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

export const PRICE_LABEL = "$30 each · 2 for $55 · 3 for $75";
export const MAX_QTY = 10;

// $30 each, 2 for $55, 3 for $75; bigger orders are bundles of 3 plus the rest.
export function priceFor(qty: number) {
  const rest = [0, 30, 55][qty % 3];
  return Math.floor(qty / 3) * 75 + rest;
}

export type Delivery = "pickup" | "mail";
