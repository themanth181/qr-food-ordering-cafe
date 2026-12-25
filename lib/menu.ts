export const categories = [
  "Burgers",
  "Pizza",
  "Sandwiches",
  "Coffee",
  "Cold Drinks",
  "Desserts",
] as const;

export type Category = (typeof categories)[number];

export type MenuItem = {
  id: number;
  category: Category;
  name: string;
  description: string;
  price: number;
  image: string;
  badge?: string;
  stockQuantity?: number;
};

export const seedMenu: Omit<MenuItem, "id">[] = [
  {
    category: "Burgers",
    name: "The Good Burger",
    description: "Smash patty, aged cheddar, house sauce, brioche bun.",
    price: 14.5,
    image:
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=78",
    badge: "House favorite",
  },
  {
    category: "Burgers",
    name: "Mushroom Melt",
    description: "Swiss cheese, butter-roasted mushrooms, thyme aioli.",
    price: 15.25,
    image:
      "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=900&q=78",
  },
  {
    category: "Pizza",
    name: "Margherita, Simply",
    description: "San Marzano tomato, fior di latte, basil, olive oil.",
    price: 16,
    image:
      "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=900&q=78",
    badge: "Vegetarian",
  },
  {
    category: "Pizza",
    name: "Hot Honey Pepperoni",
    description: "Cup-and-char pepperoni, mozzarella, a little sweet heat.",
    price: 18.5,
    image:
      "https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=900&q=78",
  },
  {
    category: "Sandwiches",
    name: "The Little Italian",
    description: "Prosciutto, provolone, tomato, peppery greens, focaccia.",
    price: 13.75,
    image:
      "https://images.unsplash.com/photo-1554433607-66b5efe9d304?auto=format&fit=crop&w=900&q=78",
  },
  {
    category: "Sandwiches",
    name: "Avocado Club",
    description: "Smashed avocado, crisp greens, tomato, seeded sourdough.",
    price: 12.5,
    image:
      "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=78",
    badge: "Plant-based",
  },
  {
    category: "Coffee",
    name: "Honey Oat Latte",
    description: "Double espresso, silky oat milk, local wildflower honey.",
    price: 5.75,
    image:
      "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=78",
    badge: "Most loved",
  },
  {
    category: "Coffee",
    name: "Flat White",
    description: "Sweet, balanced espresso with finely textured milk.",
    price: 4.75,
    image:
      "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=900&q=78",
  },
  {
    category: "Cold Drinks",
    name: "Orange Blossom Soda",
    description: "Fresh orange, sparkling water, a hint of floral syrup.",
    price: 5.25,
    image:
      "https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=900&q=78",
  },
  {
    category: "Cold Drinks",
    name: "Cold Brew Tonic",
    description: "Slow-steeped coffee over citrus tonic and plenty of ice.",
    price: 5.5,
    image:
      "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=900&q=78",
    badge: "Bright & bold",
  },
  {
    category: "Desserts",
    name: "Brown Butter Cookie",
    description: "Warm chocolate chunks, flaky salt, crisp-chewy edges.",
    price: 4.5,
    image:
      "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=900&q=78",
    badge: "Baked today",
  },
  {
    category: "Desserts",
    name: "Basque Cheesecake",
    description: "Burnished top, soft center, seasonal berry compote.",
    price: 7,
    image:
      "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=900&q=78",
  },
];
