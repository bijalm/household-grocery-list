export const LOCATION_OPTIONS = [
  "Fridge",
  "Freezer",
  "Pantry",
  "Spice Rack",
  "Kitchen Counter",
  "Under Sink",
  "Bathroom",
  "Linen Closet",
  "Laundry Room",
  "Hall Closet",
  "Garage",
  "Garage Closet",
  "Utility Shelf",
  "Other",
];

export const QUANTITY_UNIT_OPTIONS = [
  "pcs",
  "bottles",
  "packages",
  "boxes",
  "bags",
  "cans",
  "jars",
  "cartons",
  "rolls",
  "kg",
  "lb",
  "g",
  "oz",
  "L",
  "ml",
  "gal",
];

export const STATUS = {
  INVENTORY: "inventory",
  SHOPPING: "shopping",
};

export const DEFAULT_LOCATION = LOCATION_OPTIONS[0];
export const DEFAULT_QUANTITY_UNIT = QUANTITY_UNIT_OPTIONS[0];
export const HOUSEHOLD_STORAGE_KEY = "household-grocery-list:selected-household-id";
