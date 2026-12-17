export function cardsCopy(text: string): string {
  return text
    .replace(/\beGift[\s-]?cards?\b/gi, (match) =>
      match.toLowerCase().endsWith("s") ? "Cards" : "Card",
    )
    .replace(/\bgift[\s-]?cards?\b/gi, (match) => {
      const isPlural = match.toLowerCase().endsWith("s");
      const isCapitalized = match[0] === match[0].toUpperCase();
      if (isPlural) return isCapitalized ? "Cards" : "cards";
      return isCapitalized ? "Card" : "card";
    });
}
