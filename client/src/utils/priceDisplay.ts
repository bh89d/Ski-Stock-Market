export const movementClass = (value: number) => value > 0 ? "gain" : value < 0 ? "loss" : "neutral";
export const signed = (value: number, digits = 2) => `${value > 0 ? "+" : ""}${value.toFixed(digits)}`;
export const priceChange = (current: number, reference: number) => reference > 0 ? (current - reference) / reference * 100 : 0;
