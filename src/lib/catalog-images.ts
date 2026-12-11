
type PizzaItem = {
  itemName?: string;
  price?: number;
  category?: string;
};

const catalog: Record<string, [number, string, string]> =
  {
  "margherita pizza": [
    450,
    "Classic Pizzas",
    "margherita.jpg"
  ],
  "pepperoni pizza": [
    650,
    "Meat Lovers",
    "pepperoni.jpg"
  ],
  "bbq chicken pizza": [
    690,
    "Meat Lovers",
    "bbq-chicken.jpg"
  ],
  "four cheese pizza": [
    750,
    "Specialty / Gourmet Pizzas",
    "four-cheese.jpg"
  ],
  "meat lovers pizza": [
    850,
    "Meat Lovers",
    "meat-lovers.jpg"
  ],
  "veggie delight pizza": [
    490,
    "Vegetarian Pizzas",
    "veggie-delight.jpg"
  ],
  "spicy chicken pizza": [
    620,
    "Meat Lovers",
    "spicy-chicken.jpg"
  ],
  "mushroom cheese pizza": [
    580,
    "Vegetarian Pizzas",
    "mushroom-cheese.jpg"
  ],
  "mexican hot pizza": [
    720,
    "Specialty / Gourmet Pizzas",
    "mexican-hot.jpg"
  ],
  "italian supreme pizza": [
    890,
    "Specialty / Gourmet Pizzas",
    "italian-supreme.jpg"
  ],
  "chicken alfredo pizza": [
    790,
    "Specialty / Gourmet Pizzas",
    "chicken-alfredo.jpg"
  ]
};

export function getCatalogImage(
  item: PizzaItem | null | undefined
): string | undefined {
  if (!item?.itemName) return undefined;

  const match = catalog[item.itemName.trim().toLowerCase()];

  if (!match) return undefined;
  if (Number(item.price) !== match[0]) return undefined;
  if (item.category !== match[1]) return undefined;

  return "/images/premium-menu/" + match[2];
}
