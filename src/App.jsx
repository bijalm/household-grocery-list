import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_LOCATION,
  DEFAULT_QUANTITY_UNIT,
  HOUSEHOLD_STORAGE_KEY,
  QUANTITY_UNIT_OPTIONS,
  STATUS,
} from "./constants";
import { hasSupabaseConfig, supabase } from "./supabase";

const EMPTY_FORM = {
  name: "",
  locations: [DEFAULT_LOCATION],
  location: DEFAULT_LOCATION,
  newLocation: "",
  quantity: "",
  quantityUnit: DEFAULT_QUANTITY_UNIT,
};

function getFriendlyErrorMessage(message) {
  if (!message) {
    return "Something went wrong while syncing with Supabase.";
  }

  if (message.includes("permission denied for table items")) {
    return "Supabase connected, but public.items is blocking access. Apply the SQL in supabase/setup.sql so the anon key can read and write items.";
  }

  if (message.includes("permission denied for table households")) {
    return "Supabase connected, but public.households is blocking access. Apply the SQL in supabase/setup.sql so the household selector can load and create homes.";
  }

  if (message.includes("permission denied for table household_locations")) {
    return "Supabase connected, but public.household_locations is blocking access. Apply the SQL in supabase/setup.sql so homes can keep shared location labels.";
  }

  if (
    message.includes('relation "items" does not exist') ||
    message.includes('relation "households" does not exist') ||
    message.includes('relation "household_locations" does not exist')
  ) {
    return "Supabase needs the latest tables. Run the SQL in supabase/setup.sql, then refresh the app.";
  }

  if (
    message.includes("Could not find the 'location' column of 'items' in the schema cache") ||
    message.includes("Could not find the 'locations' column of 'items' in the schema cache") ||
    message.includes("Could not find the 'quantity_unit' column of 'items' in the schema cache") ||
    message.includes("Could not find the 'household_id' column of 'items' in the schema cache") ||
    message.includes("Could not find the 'label' column of 'household_locations' in the schema cache")
  ) {
    return "Supabase is missing the latest schema. Re-run supabase/setup.sql, then refresh the app.";
  }

  return message;
}

function normalizeQuantityInput(value) {
  if (value === "") {
    return "";
  }

  return value.replace(/[^\d]/g, "");
}

function normalizeLocationLabel(value) {
  return value.trim().replace(/\s+/g, " ");
}

function getQuantityValue(quantity) {
  const parsed = Number.parseInt(quantity ?? "0", 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function getQuantityLabel(item) {
  if (!item.quantity) {
    return "Quantity not set";
  }

  return `${item.quantity} ${item.quantity_unit || DEFAULT_QUANTITY_UNIT}`;
}

function getItemLocations(item) {
  if (Array.isArray(item.locations) && item.locations.length > 0) {
    return item.locations.filter(Boolean);
  }

  if (item.location) {
    return [item.location];
  }

  return [DEFAULT_LOCATION];
}

function getInitialHouseholdId() {
  if (typeof window === "undefined") {
    return "";
  }

  return window.localStorage.getItem(HOUSEHOLD_STORAGE_KEY) ?? "";
}

function getResolvedStatus(quantity, currentStatus) {
  return quantity === "0" ? STATUS.SHOPPING : currentStatus;
}

function dedupeLocations(locations) {
  return [...new Set((locations ?? []).filter(Boolean))];
}

function replaceItemLocationLabel(item, previousLabel, nextLabel) {
  const nextLocations = dedupeLocations(
    getItemLocations(item).map((location) =>
      location === previousLabel ? nextLabel : location,
    ),
  );

  return {
    location: nextLocations[0] ?? nextLabel,
    locations: nextLocations,
  };
}

function removeItemLocationLabel(item, labelToRemove, fallbackLabel) {
  const nextLocations = dedupeLocations(
    getItemLocations(item).filter((location) => location !== labelToRemove),
  );

  const resolvedLocations =
    nextLocations.length > 0 ? nextLocations : [fallbackLabel];

  return {
    location: resolvedLocations[0],
    locations: resolvedLocations,
  };
}

function App() {
  const [items, setItems] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [locationRecords, setLocationRecords] = useState([]);
  const [locationOptions, setLocationOptions] = useState([]);
  const [selectedHouseholdId, setSelectedHouseholdId] = useState(getInitialHouseholdId);
  const [newHouseholdName, setNewHouseholdName] = useState("");
  const [newHouseholdLocationLabel, setNewHouseholdLocationLabel] = useState("");
  const [editingHouseholdId, setEditingHouseholdId] = useState(null);
  const [editingHouseholdName, setEditingHouseholdName] = useState("");
  const [locationManagerOpen, setLocationManagerOpen] = useState(false);
  const [editingLocationId, setEditingLocationId] = useState(null);
  const [editingLocationName, setEditingLocationName] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [destination, setDestination] = useState(STATUS.INVENTORY);
  const [editingId, setEditingId] = useState(null);
  const [loadingHouseholds, setLoadingHouseholds] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [creatingHousehold, setCreatingHousehold] = useState(false);
  const [savingHousehold, setSavingHousehold] = useState(false);
  const [deletingHouseholdId, setDeletingHouseholdId] = useState(null);
  const [workingLocationId, setWorkingLocationId] = useState(null);
  const [activeItemId, setActiveItemId] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeView, setActiveView] = useState(STATUS.INVENTORY);
  const [error, setError] = useState("");

  const selectedHousehold = useMemo(
    () =>
      households.find((household) => String(household.id) === String(selectedHouseholdId)) ??
      null,
    [households, selectedHouseholdId],
  );

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return items;
    }

    return items.filter((item) =>
      [item.name, ...getItemLocations(item), item.quantity, item.quantity_unit]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [items, searchQuery]);

  const inventoryItems = useMemo(
    () => filteredItems.filter((item) => item.status === STATUS.INVENTORY),
    [filteredItems],
  );

  const shoppingItems = useMemo(
    () => filteredItems.filter((item) => item.status === STATUS.SHOPPING),
    [filteredItems],
  );

  const visibleItems =
    activeView === STATUS.INVENTORY ? inventoryItems : shoppingItems;

  useEffect(() => {
    let ignore = false;

    async function loadHouseholds() {
      if (!hasSupabaseConfig) {
        setError(
          "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Add both environment variables to start syncing household items.",
        );
        setLoadingHouseholds(false);
        return;
      }

      setLoadingHouseholds(true);
      setError("");

      const { data, error: fetchError } = await supabase
        .from("households")
        .select("id, name, created_at")
        .order("name", { ascending: true });

      if (ignore) {
        return;
      }

      if (fetchError) {
        setError(getFriendlyErrorMessage(fetchError.message));
        setHouseholds([]);
        setLoadingHouseholds(false);
        return;
      }

      const nextHouseholds = data ?? [];
      setHouseholds(nextHouseholds);

      if (nextHouseholds.length === 0) {
        setSelectedHouseholdId("");
        setLoadingHouseholds(false);
        return;
      }

      const storedId = getInitialHouseholdId();
      const validStored = nextHouseholds.some(
        (household) => String(household.id) === String(storedId),
      );
      const validSelected = nextHouseholds.some(
        (household) => String(household.id) === String(selectedHouseholdId),
      );

      const nextSelectedId = validStored
        ? String(storedId)
        : validSelected
          ? String(selectedHouseholdId)
          : String(nextHouseholds[0].id);

      setSelectedHouseholdId(nextSelectedId);
      window.localStorage.setItem(HOUSEHOLD_STORAGE_KEY, nextSelectedId);
      setLoadingHouseholds(false);
    }

    loadHouseholds();

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadLocations() {
      if (!hasSupabaseConfig || !selectedHouseholdId) {
        setLocationOptions([]);
        return;
      }

      const { data, error: fetchError } = await supabase
        .from("household_locations")
        .select("id, household_id, label")
        .eq("household_id", selectedHouseholdId)
        .order("label", { ascending: true });

      if (ignore) {
        return;
      }

      if (fetchError) {
        setError(getFriendlyErrorMessage(fetchError.message));
        setLocationRecords([]);
        setLocationOptions([]);
        return;
      }

      const nextRecords = data ?? [];
      const labels = nextRecords.map((entry) => entry.label);
      setLocationRecords(nextRecords);
      setLocationOptions(labels);
      setForm((current) => ({
        ...current,
        locations:
          Array.isArray(current.locations) && current.locations.length > 0
            ? current.locations.filter((location) => labels.includes(location))
            : [labels[0] ?? DEFAULT_LOCATION],
        location:
          current.location && current.location !== "__new__" && labels.includes(current.location)
            ? current.location
            : labels[0] ?? DEFAULT_LOCATION,
      }));
    }

    loadLocations();

    return () => {
      ignore = true;
    };
  }, [selectedHouseholdId]);

  useEffect(() => {
    let ignore = false;

    async function loadItems() {
      if (!hasSupabaseConfig || !selectedHouseholdId) {
        setItems([]);
        setLoadingItems(false);
        return;
      }

      setLoadingItems(true);
      setError("");

      const { data, error: fetchError } = await supabase
        .from("items")
        .select(
          "id, household_id, name, location, locations, quantity, quantity_unit, status, created_at",
        )
        .eq("household_id", selectedHouseholdId)
        .order("created_at", { ascending: false });

      if (ignore) {
        return;
      }

      if (fetchError) {
        setError(getFriendlyErrorMessage(fetchError.message));
        setItems([]);
      } else {
        setItems(data ?? []);
      }

      setLoadingItems(false);
    }

    loadItems();

    return () => {
      ignore = true;
    };
  }, [selectedHouseholdId]);

  useEffect(() => {
    if (!sheetOpen) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [sheetOpen]);

  function persistHouseholdSelection(householdId) {
    const nextId = String(householdId);
    setSelectedHouseholdId(nextId);
    window.localStorage.setItem(HOUSEHOLD_STORAGE_KEY, nextId);
    setItems([]);
    setLocationRecords([]);
    setLocationOptions([]);
    setSearchQuery("");
    setEditingId(null);
    setSheetOpen(false);
    setLocationManagerOpen(false);
  }

  function returnToHouseholdChooser() {
    setSelectedHouseholdId("");
    setItems([]);
    setLocationRecords([]);
    setLocationOptions([]);
    setSearchQuery("");
    setEditingId(null);
    setEditingHouseholdId(null);
    setEditingHouseholdName("");
    setLocationManagerOpen(false);
    setEditingLocationId(null);
    setEditingLocationName("");
    setNewHouseholdLocationLabel("");
    setSheetOpen(false);
    window.localStorage.removeItem(HOUSEHOLD_STORAGE_KEY);
  }

  function startHouseholdEdit(household) {
    setEditingHouseholdId(household.id);
    setEditingHouseholdName(household.name);
    setLocationManagerOpen(false);
    setEditingLocationId(null);
    setEditingLocationName("");
  }

  function cancelHouseholdEdit() {
    setEditingHouseholdId(null);
    setEditingHouseholdName("");
  }

  function openLocationManager() {
    setLocationManagerOpen(true);
    setEditingHouseholdId(null);
    setEditingHouseholdName("");
    setEditingLocationId(null);
    setEditingLocationName("");
  }

  function closeLocationManager() {
    setLocationManagerOpen(false);
    setEditingLocationId(null);
    setEditingLocationName("");
    setNewHouseholdLocationLabel("");
  }

  function startLocationEdit(locationRecord) {
    setEditingLocationId(locationRecord.id);
    setEditingLocationName(locationRecord.label);
  }

  function cancelLocationEdit() {
    setEditingLocationId(null);
    setEditingLocationName("");
  }

  function handleFieldChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: name === "quantity" ? normalizeQuantityInput(value) : value,
    }));
  }

  function toggleLocationSelection(location) {
    setForm((current) => {
      const selectedLocations = current.locations ?? [];
      const exists = selectedLocations.includes(location);
      const nextLocations = exists
        ? selectedLocations.filter((entry) => entry !== location)
        : [...selectedLocations, location];

      return {
        ...current,
        locations: nextLocations,
      };
    });
  }

  function closeSheet() {
    setSheetOpen(false);
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      locations: [locationOptions[0] ?? DEFAULT_LOCATION],
      location: locationOptions[0] ?? DEFAULT_LOCATION,
    });
    setDestination(STATUS.INVENTORY);
  }

  function openAddSheet(status = activeView) {
    setForm({
      ...EMPTY_FORM,
      locations: [locationOptions[0] ?? DEFAULT_LOCATION],
      location: locationOptions[0] ?? DEFAULT_LOCATION,
    });
    setDestination(status);
    setEditingId(null);
    setSheetOpen(true);
  }

  async function ensureLocationLabel(rawLabel) {
    const label = normalizeLocationLabel(rawLabel);

    if (!label) {
      throw new Error("Location label is required.");
    }

    if (!selectedHouseholdId) {
      throw new Error("Choose a household before creating a location label.");
    }

    const existingMatch = locationOptions.find(
      (option) => option.toLowerCase() === label.toLowerCase(),
    );

    if (existingMatch) {
      return existingMatch;
    }

    const { data, error: insertError } = await supabase
      .from("household_locations")
      .insert({
        household_id: selectedHouseholdId,
        label,
      })
      .select("id, household_id, label")
      .single();

    if (insertError) {
      throw insertError;
    }

    setLocationRecords((current) =>
      [...current, data].sort((a, b) => a.label.localeCompare(b.label)),
    );
    setLocationOptions((current) =>
      [...current, data.label].sort((a, b) => a.localeCompare(b)),
    );

    return data.label;
  }

  async function handleCreateLocationLabel() {
    if (!hasSupabaseConfig) {
      setError(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
      );
      return;
    }

    setSavingLocation(true);
    setError("");

    try {
      const createdLabel = await ensureLocationLabel(form.newLocation);
      setForm((current) => ({
        ...current,
        locations: current.locations.includes(createdLabel)
          ? current.locations
          : [...current.locations, createdLabel],
        newLocation: "",
      }));
    } catch (locationError) {
      setError(getFriendlyErrorMessage(locationError.message));
    }

    setSavingLocation(false);
  }

  async function handleCreateManagedLocation(event) {
    event.preventDefault();

    if (!hasSupabaseConfig) {
      setError(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
      );
      return;
    }

    setSavingLocation(true);
    setError("");

    try {
      await ensureLocationLabel(newHouseholdLocationLabel);
      setNewHouseholdLocationLabel("");
    } catch (locationError) {
      setError(getFriendlyErrorMessage(locationError.message));
    }

    setSavingLocation(false);
  }

  async function handleCreateHousehold(event) {
    event.preventDefault();

    const trimmedName = newHouseholdName.trim();
    if (!trimmedName) {
      setError("Household name is required.");
      return;
    }

    setCreatingHousehold(true);
    setError("");

    const { data, error: createError } = await supabase
      .from("households")
      .insert({ name: trimmedName })
      .select("id, name, created_at")
      .single();

    if (createError) {
      setCreatingHousehold(false);
      setError(getFriendlyErrorMessage(createError.message));
      return;
    }

    const defaultLocations = ["Kitchen", "Fridge", "Pantry"];
    const { error: seedError } = await supabase.from("household_locations").insert(
      defaultLocations.map((label) => ({
        household_id: data.id,
        label,
      })),
    );

    if (seedError) {
      setCreatingHousehold(false);
      setError(getFriendlyErrorMessage(seedError.message));
      return;
    }

    const nextHouseholds = [...households, data].sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    setHouseholds(nextHouseholds);
    setNewHouseholdName("");
    persistHouseholdSelection(data.id);
    setCreatingHousehold(false);
  }

  async function renameLocationLabel(locationRecord) {
    const nextLabel = normalizeLocationLabel(editingLocationName);

    if (!locationRecord?.id || !locationRecord?.label) {
      return;
    }

    if (!nextLabel) {
      setError("Location label is required.");
      return;
    }

    const duplicateMatch = locationRecords.find(
      (entry) =>
        entry.id !== locationRecord.id &&
        entry.label.toLowerCase() === nextLabel.toLowerCase(),
    );

    if (duplicateMatch) {
      setError("That location label already exists in this household.");
      return;
    }

    setWorkingLocationId(locationRecord.id);
    setError("");

    const previousLabel = locationRecord.label;
    const { data, error: updateError } = await supabase
      .from("household_locations")
      .update({ label: nextLabel })
      .eq("id", locationRecord.id)
      .select("id, household_id, label")
      .single();

    if (updateError) {
      setWorkingLocationId(null);
      setError(getFriendlyErrorMessage(updateError.message));
      return;
    }

    const affectedItems = items.filter((item) =>
      getItemLocations(item).includes(previousLabel),
    );

    try {
      const updatedItems = await Promise.all(
        affectedItems.map(async (item) => {
          const patch = replaceItemLocationLabel(item, previousLabel, data.label);
          const { data: updatedItem, error: itemError } = await supabase
            .from("items")
            .update(patch)
            .eq("id", item.id)
            .select(
              "id, household_id, name, location, locations, quantity, quantity_unit, status, created_at",
            )
            .single();

          if (itemError) {
            throw itemError;
          }

          return updatedItem;
        }),
      );

      setItems((current) =>
        current.map(
          (item) => updatedItems.find((entry) => entry.id === item.id) ?? item,
        ),
      );
      setLocationRecords((current) =>
        current
          .map((entry) => (entry.id === locationRecord.id ? data : entry))
          .sort((a, b) => a.label.localeCompare(b.label)),
      );
      setLocationOptions((current) =>
        current
          .map((label) => (label === previousLabel ? data.label : label))
          .sort((a, b) => a.localeCompare(b)),
      );
      setForm((current) => ({
        ...current,
        locations: dedupeLocations(
          (current.locations ?? []).map((label) =>
            label === previousLabel ? data.label : label,
          ),
        ),
        location:
          current.location === previousLabel ? data.label : current.location,
      }));
      cancelLocationEdit();
    } catch (itemError) {
      setError(getFriendlyErrorMessage(itemError.message));
    }

    setWorkingLocationId(null);
  }

  async function deleteLocationLabel(locationRecord) {
    if (!locationRecord?.id || !locationRecord?.label) {
      return;
    }

    if (locationOptions.length <= 1) {
      setError("Create another location before deleting the last one.");
      return;
    }

    const fallbackLabel =
      locationOptions.find((label) => label !== locationRecord.label) ??
      DEFAULT_LOCATION;

    setWorkingLocationId(locationRecord.id);
    setError("");

    const affectedItems = items.filter((item) =>
      getItemLocations(item).includes(locationRecord.label),
    );

    try {
      const updatedItems = await Promise.all(
        affectedItems.map(async (item) => {
          const patch = removeItemLocationLabel(
            item,
            locationRecord.label,
            fallbackLabel,
          );
          const { data: updatedItem, error: itemError } = await supabase
            .from("items")
            .update(patch)
            .eq("id", item.id)
            .select(
              "id, household_id, name, location, locations, quantity, quantity_unit, status, created_at",
            )
            .single();

          if (itemError) {
            throw itemError;
          }

          return updatedItem;
        }),
      );

      const { error: deleteError } = await supabase
        .from("household_locations")
        .delete()
        .eq("id", locationRecord.id);

      if (deleteError) {
        throw deleteError;
      }

      setItems((current) =>
        current.map(
          (item) => updatedItems.find((entry) => entry.id === item.id) ?? item,
        ),
      );
      setLocationRecords((current) =>
        current.filter((entry) => entry.id !== locationRecord.id),
      );
      setLocationOptions((current) =>
        current.filter((label) => label !== locationRecord.label),
      );
      setForm((current) => {
        const nextLocations = dedupeLocations(
          (current.locations ?? []).filter(
            (label) => label !== locationRecord.label,
          ),
        );

        return {
          ...current,
          locations: nextLocations.length > 0 ? nextLocations : [fallbackLabel],
          location:
            current.location === locationRecord.label
              ? fallbackLabel
              : current.location,
        };
      });

      if (editingLocationId === locationRecord.id) {
        cancelLocationEdit();
      }
    } catch (locationError) {
      setError(getFriendlyErrorMessage(locationError.message));
    }

    setWorkingLocationId(null);
  }

  async function handleSaveHouseholdName(event) {
    event.preventDefault();

    const trimmedName = editingHouseholdName.trim();
    if (!trimmedName || !editingHouseholdId) {
      setError("Household name is required.");
      return;
    }

    setSavingHousehold(true);
    setError("");

    const { data, error: updateError } = await supabase
      .from("households")
      .update({ name: trimmedName })
      .eq("id", editingHouseholdId)
      .select("id, name, created_at")
      .single();

    if (updateError) {
      setSavingHousehold(false);
      setError(getFriendlyErrorMessage(updateError.message));
      return;
    }

    setHouseholds((current) =>
      current
        .map((household) =>
          household.id === editingHouseholdId ? data : household,
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    );

    cancelHouseholdEdit();
    setSavingHousehold(false);
  }

  async function deleteHousehold(householdId) {
    if (!householdId) {
      return;
    }

    setDeletingHouseholdId(householdId);
    setError("");

    const { error: deleteError } = await supabase
      .from("households")
      .delete()
      .eq("id", householdId);

    if (deleteError) {
      setDeletingHouseholdId(null);
      setError(getFriendlyErrorMessage(deleteError.message));
      return;
    }

    const nextHouseholds = households.filter(
      (household) => household.id !== householdId,
    );
    setHouseholds(nextHouseholds);
    cancelHouseholdEdit();
    setDeletingHouseholdId(null);

    if (String(selectedHouseholdId) === String(householdId)) {
      if (nextHouseholds.length > 0) {
        persistHouseholdSelection(nextHouseholds[0].id);
      } else {
        returnToHouseholdChooser();
      }
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setError("Item name is required.");
      return;
    }

    if (!selectedHouseholdId) {
      setError("Choose a household before adding items.");
      return;
    }

    if (!hasSupabaseConfig) {
      setError(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
      );
      return;
    }

    setSaving(true);
    setError("");

    const cleanedLocations = (Array.isArray(form.locations) ? form.locations : []).filter(Boolean);
    if (cleanedLocations.length === 0) {
      setSaving(false);
      setError("Select at least one location for this item.");
      return;
    }

    const normalizedQuantity = form.quantity.trim() || null;
    const payload = {
      household_id: selectedHouseholdId,
      name: trimmedName,
      location: cleanedLocations[0],
      locations: cleanedLocations,
      quantity: normalizedQuantity,
      quantity_unit: form.quantityUnit,
      status: normalizedQuantity === "0" ? STATUS.SHOPPING : destination,
    };

    const query = editingId
      ? supabase
          .from("items")
          .update(payload)
          .eq("id", editingId)
          .select(
            "id, household_id, name, location, locations, quantity, quantity_unit, status, created_at",
          )
          .single()
      : supabase
          .from("items")
          .insert(payload)
          .select(
            "id, household_id, name, location, locations, quantity, quantity_unit, status, created_at",
          )
          .single();

    const { data, error: submitError } = await query;

    if (submitError) {
      setSaving(false);
      setError(getFriendlyErrorMessage(submitError.message));
      return;
    }

    setItems((current) => {
      if (editingId) {
        return current.map((item) => (item.id === editingId ? data : item));
      }

      return [data, ...current];
    });

    if (data.status === STATUS.SHOPPING) {
      setActiveView(STATUS.SHOPPING);
    }

    closeSheet();
    setSaving(false);
  }

  function startEditing(item) {
    const itemLocations = getItemLocations(item);

    setForm({
      name: item.name,
      locations: itemLocations,
      location: itemLocations[0] ?? locationOptions[0] ?? DEFAULT_LOCATION,
      newLocation: "",
      quantity: item.quantity ?? "",
      quantityUnit: item.quantity_unit || DEFAULT_QUANTITY_UNIT,
    });
    setDestination(item.status);
    setEditingId(item.id);
    setSheetOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function updateItem(itemId, patch) {
    const { data, error: updateError } = await supabase
      .from("items")
      .update(patch)
      .eq("id", itemId)
      .select(
        "id, household_id, name, location, locations, quantity, quantity_unit, status, created_at",
      )
      .single();

    if (updateError) {
      throw updateError;
    }

    setItems((current) =>
      current.map((entry) => (entry.id === itemId ? data : entry)),
    );
  }

  async function updateStatus(item, nextStatus) {
    if (!hasSupabaseConfig) {
      setError(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
      );
      return;
    }

    setActiveItemId(item.id);
    setError("");

    try {
      await updateItem(item.id, { status: nextStatus });
    } catch (updateError) {
      setError(getFriendlyErrorMessage(updateError.message));
    }

    setActiveItemId(null);
  }

  async function adjustQuantity(item, delta) {
    if (!hasSupabaseConfig) {
      setError(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
      );
      return;
    }

    const nextQuantity = Math.max(0, getQuantityValue(item.quantity) + delta);

    setActiveItemId(item.id);
    setError("");

    try {
      await updateItem(item.id, {
        quantity: String(nextQuantity),
        status: getResolvedStatus(String(nextQuantity), item.status),
      });

      if (nextQuantity === 0) {
        setActiveView(STATUS.SHOPPING);
      }
    } catch (updateError) {
      setError(getFriendlyErrorMessage(updateError.message));
    }

    setActiveItemId(null);
  }

  async function deleteItem(itemId) {
    if (!hasSupabaseConfig) {
      setError(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
      );
      return;
    }

    setActiveItemId(itemId);
    setError("");

    const previousItems = items;
    setItems((current) => current.filter((item) => item.id !== itemId));

    if (editingId === itemId) {
      closeSheet();
    }

    const { error: deleteError } = await supabase
      .from("items")
      .delete()
      .eq("id", itemId);

    if (deleteError) {
      setItems(previousItems);
      setError(getFriendlyErrorMessage(deleteError.message));
    }

    setActiveItemId(null);
  }

  if (!selectedHousehold) {
    return (
      <div className="app-shell app-shell--centered">
        <main className="app-card app-card--narrow">
          <section className="hero hero--welcome">
            <div className="brand-orb">H</div>
            <p className="eyebrow">Choose Your Home</p>
            <h1>Pick the right household.</h1>
            <p className="hero-copy">
              Open an existing space or create one in a few seconds so the right
              people see the right inventory.
            </p>
          </section>

          {error ? <div className="feedback error">{error}</div> : null}
          {loadingHouseholds ? (
            <div className="feedback">Loading households...</div>
          ) : null}

          <section className="household-grid">
            <section className="surface-card">
              <div className="section-heading">
                <div>
                  <p className="section-kicker">Existing Households</p>
                  <h2>Pick your home</h2>
                </div>
                <span className="count-pill">{households.length}</span>
              </div>

              {households.length === 0 && !loadingHouseholds ? (
                <div className="empty-state">
                  <h3>No households yet</h3>
                  <p>Create the first one below to get everyone started.</p>
                </div>
              ) : (
                <div className="household-list">
                  {households.map((household) => (
                    <div
                      key={household.id}
                      className="household-option household-option--card"
                    >
                      <button
                        className="household-option__main"
                        type="button"
                        onClick={() => persistHouseholdSelection(household.id)}
                      >
                        <span>
                          <strong>{household.name}</strong>
                          <small>Open household</small>
                        </span>
                        <b>Open</b>
                      </button>
                      <div className="household-option__actions">
                        <button
                          className="mini-action-button"
                          type="button"
                          onClick={() => startHouseholdEdit(household)}
                        >
                          Edit
                        </button>
                        <button
                          className="mini-action-button mini-action-button--danger"
                          type="button"
                          onClick={() => deleteHousehold(household.id)}
                          disabled={deletingHouseholdId === household.id}
                        >
                          {deletingHouseholdId === household.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="surface-card">
              <div className="section-heading">
                <div>
                  <p className="section-kicker">Create Household</p>
                  <h2>Start a new one</h2>
                </div>
              </div>

              <form className="sheet-form" onSubmit={handleCreateHousehold}>
                <label>
                  <span>Household name</span>
                  <input
                    name="householdName"
                    type="text"
                    placeholder="The Garcias, Apartment 4B, Lake House..."
                    value={newHouseholdName}
                    onChange={(event) => setNewHouseholdName(event.target.value)}
                  />
                </label>

                <button
                  className="primary-button primary-button--full"
                  type="submit"
                  disabled={creatingHousehold}
                >
                  {creatingHousehold ? "Creating..." : "Create household"}
                </button>
              </form>

              {editingHouseholdId ? (
                <form className="sheet-form household-edit-form" onSubmit={handleSaveHouseholdName}>
                  <div className="section-heading section-heading--compact">
                    <div>
                      <p className="section-kicker">Edit Household</p>
                      <h2>Rename household</h2>
                    </div>
                    <button
                      className="icon-button"
                      type="button"
                      onClick={cancelHouseholdEdit}
                      aria-label="Cancel household edit"
                    >
                      x
                    </button>
                  </div>

                  <label>
                    <span>Household name</span>
                    <input
                      name="editingHouseholdName"
                      type="text"
                      value={editingHouseholdName}
                      onChange={(event) => setEditingHouseholdName(event.target.value)}
                    />
                  </label>

                  <button
                    className="primary-button primary-button--full"
                    type="submit"
                    disabled={savingHousehold}
                  >
                    {savingHousehold ? "Saving..." : "Save household name"}
                  </button>
                </form>
              ) : null}
            </section>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <main className="app-card">
        <section className="hero hero--dashboard">
          <div>
            <p className="eyebrow">Shared Household Tracker</p>
            <h1>{selectedHousehold.name}</h1>
            <p className="hero-copy">
              Keep daily essentials visible, move things between home and shopping
              fast, and give everyone one place to check.
            </p>
            <div className="hero-badges">
              <span>{items.filter((item) => item.status === STATUS.INVENTORY).length} at home</span>
              <span>{items.filter((item) => item.status === STATUS.SHOPPING).length} to buy</span>
            </div>
          </div>

          <div className="hero-tools">
            <div className="household-switcher household-switcher--summary">
              <span>Current household</span>
              <strong>{selectedHousehold.name}</strong>
            </div>

            <div className="hero-actions">
              <button
                className="header-button"
                type="button"
                onClick={() => startHouseholdEdit(selectedHousehold)}
              >
                Rename
              </button>
              <button
                className="header-button"
                type="button"
                onClick={openLocationManager}
              >
                Locations
              </button>
              <button
                className="header-button"
                type="button"
                onClick={returnToHouseholdChooser}
              >
                Change
              </button>
              <button
                className="floating-mini-button"
                type="button"
                onClick={() => openAddSheet(activeView)}
              >
                +
              </button>
            </div>
          </div>
        </section>

        {editingHouseholdId ? (
          <section className="surface-card household-inline-editor">
            <div className="section-heading section-heading--compact">
              <div>
                <p className="section-kicker">Edit Household</p>
                <h2>Update household details</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={cancelHouseholdEdit}
                aria-label="Close household editor"
              >
                x
              </button>
            </div>

            <form className="sheet-form" onSubmit={handleSaveHouseholdName}>
              <label>
                <span>Household name</span>
                <input
                  name="editingHouseholdName"
                  type="text"
                  value={editingHouseholdName}
                  onChange={(event) => setEditingHouseholdName(event.target.value)}
                />
              </label>

              <div className="grid-two">
                <button
                  className="primary-button primary-button--full"
                  type="submit"
                  disabled={savingHousehold}
                >
                  {savingHousehold ? "Saving..." : "Save household name"}
                </button>
                <button
                  className="danger-button"
                  type="button"
                  onClick={() => deleteHousehold(editingHouseholdId)}
                  disabled={deletingHouseholdId === editingHouseholdId}
                >
                  {deletingHouseholdId === editingHouseholdId ? "Deleting..." : "Delete household"}
                </button>
              </div>
            </form>
          </section>
        ) : null}

        {locationManagerOpen ? (
          <section className="surface-card household-inline-editor">
            <div className="section-heading section-heading--compact">
              <div>
                <p className="section-kicker">Manage Locations</p>
                <h2>Rename or remove labels</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={closeLocationManager}
                aria-label="Close location manager"
              >
                x
              </button>
            </div>

            <section className="location-manager">
              <form className="sheet-form location-manager__create" onSubmit={handleCreateManagedLocation}>
                <div className="grid-two grid-two--location">
                  <label>
                    <span>New location label</span>
                    <input
                      name="newHouseholdLocationLabel"
                      type="text"
                      placeholder="Laundry room, Hall closet..."
                      value={newHouseholdLocationLabel}
                      onChange={(event) => setNewHouseholdLocationLabel(event.target.value)}
                    />
                  </label>
                  <button
                    className="secondary-button location-create-button"
                    type="submit"
                    disabled={savingLocation}
                  >
                    {savingLocation ? "Adding..." : "Add location"}
                  </button>
                </div>
              </form>

              {locationRecords.length === 0 ? (
                <div className="empty-state">
                  <h3>No locations yet</h3>
                  <p>Add a location label so items can be organized by place.</p>
                </div>
              ) : (
                <div className="location-manager__list">
                  {locationRecords.map((locationRecord) => {
                    const isEditingLocation = editingLocationId === locationRecord.id;
                    const isWorkingLocation = workingLocationId === locationRecord.id;

                    return (
                      <div key={locationRecord.id} className="location-manager__item">
                        {isEditingLocation ? (
                          <div className="location-manager__editor">
                            <label>
                              <span>Location label</span>
                              <input
                                name={`location-${locationRecord.id}`}
                                type="text"
                                value={editingLocationName}
                                onChange={(event) => setEditingLocationName(event.target.value)}
                              />
                            </label>
                            <div className="location-manager__actions">
                              <button
                                className="primary-button"
                                type="button"
                                onClick={() => renameLocationLabel(locationRecord)}
                                disabled={isWorkingLocation}
                              >
                                {isWorkingLocation ? "Saving..." : "Save"}
                              </button>
                              <button
                                className="ghost-button"
                                type="button"
                                onClick={cancelLocationEdit}
                                disabled={isWorkingLocation}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="location-manager__label">
                              <strong>{locationRecord.label}</strong>
                              <small>Used across this household</small>
                            </div>
                            <div className="location-manager__actions">
                              <button
                                className="mini-action-button"
                                type="button"
                                onClick={() => startLocationEdit(locationRecord)}
                                disabled={isWorkingLocation}
                              >
                                Edit
                              </button>
                              <button
                                className="mini-action-button mini-action-button--danger"
                                type="button"
                                onClick={() => deleteLocationLabel(locationRecord)}
                                disabled={isWorkingLocation || locationOptions.length <= 1}
                              >
                                {isWorkingLocation ? "Removing..." : "Delete"}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </section>
        ) : null}

        <section className="toolbar-card">
          <div className="search-shell">
            <input
              aria-label="Search items"
              className="search-input"
              type="text"
              placeholder="Search milk, soap, towels..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          <div className="sticky-tabs">
            <button
              className={activeView === STATUS.INVENTORY ? "tab-button is-active" : "tab-button"}
              type="button"
              onClick={() => setActiveView(STATUS.INVENTORY)}
            >
              At Home
            </button>
            <button
              className={activeView === STATUS.SHOPPING ? "tab-button is-active" : "tab-button"}
              type="button"
              onClick={() => setActiveView(STATUS.SHOPPING)}
            >
              Shopping List
            </button>
          </div>
        </section>

        {error ? <div className="feedback error">{error}</div> : null}
        {loadingItems ? (
          <div className="loading-stack">
            <div className="skeleton-card"></div>
            <div className="skeleton-card"></div>
            <div className="skeleton-card skeleton-card--short"></div>
          </div>
        ) : (
          <section className="list-column">
            {visibleItems.length === 0 ? (
              <div className="empty-state empty-state--large">
                <div className="empty-state__icon">H</div>
                <h3>
                  {activeView === STATUS.INVENTORY
                    ? "Nothing at home yet"
                    : "Shopping list is clear"}
                </h3>
                <p>
                  {activeView === STATUS.INVENTORY
                    ? "Add your first item so everyone knows what is already stocked."
                    : "You are all caught up. Add something new or move an item over when it runs out."}
                </p>
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => openAddSheet(activeView)}
                >
                  {activeView === STATUS.INVENTORY ? "Add First Item" : "Add Shopping Item"}
                </button>
              </div>
            ) : (
              <div className="item-list item-list--single">
                {visibleItems.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    isInventory={activeView === STATUS.INVENTORY}
                    isBusy={activeItemId === item.id}
                    isEditing={editingId === item.id}
                    onAdjustQuantity={adjustQuantity}
                    onEdit={startEditing}
                    onDelete={deleteItem}
                    onStatusChange={updateStatus}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        <button
          className="floating-cta"
          type="button"
          onClick={() => openAddSheet(activeView)}
        >
          + Add Item
        </button>

        {sheetOpen ? (
          <div className="sheet-overlay" onClick={closeSheet} role="presentation">
            <section
              className="bottom-sheet"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="sheet-handle"></div>
              <div className="section-heading section-heading--sheet">
                <div>
                  <p className="section-kicker">
                    {editingId ? "Edit item" : "Add item"}
                  </p>
                  <h2>{editingId ? "Update this entry" : "Quick add"}</h2>
                </div>
                <button
                  className="icon-button"
                  type="button"
                  onClick={closeSheet}
                  aria-label="Close"
                >
                  x
                </button>
              </div>

              <form className="sheet-form" onSubmit={handleSubmit}>
                <label>
                  <span>Name</span>
                  <input
                    name="name"
                    type="text"
                    placeholder="Milk, bananas, dish soap..."
                    value={form.name}
                    onChange={handleFieldChange}
                  />
                </label>

                <div className="sheet-form__section">
                  <span>Locations</span>
                  <div className="location-chip-grid">
                    {locationOptions.map((location) => (
                      <button
                        key={location}
                        className={
                          form.locations.includes(location)
                            ? "location-chip is-selected"
                            : "location-chip"
                        }
                        type="button"
                        onClick={() => toggleLocationSelection(location)}
                      >
                        {location}
                      </button>
                    ))}
                  </div>
                  <div className="grid-two grid-two--location">
                    <label>
                      <span>New location label</span>
                      <input
                        name="newLocation"
                        type="text"
                        placeholder="Shelf A, Garage bin, Guest bathroom..."
                        value={form.newLocation}
                        onChange={handleFieldChange}
                      />
                    </label>
                    <button
                      className="secondary-button location-create-button"
                      type="button"
                      onClick={handleCreateLocationLabel}
                      disabled={savingLocation}
                    >
                      {savingLocation ? "Adding..." : "Add location"}
                    </button>
                  </div>
                </div>

                <div className="grid-two">
                  <label>
                    <span>Quantity</span>
                    <input
                      name="quantity"
                      type="number"
                      min="0"
                      inputMode="numeric"
                      placeholder="Optional"
                      value={form.quantity}
                      onChange={handleFieldChange}
                    />
                  </label>

                  <label>
                    <span>Unit</span>
                    <select
                      name="quantityUnit"
                      value={form.quantityUnit}
                      onChange={handleFieldChange}
                    >
                      {QUANTITY_UNIT_OPTIONS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <fieldset className="destination-picker">
                  <legend>Add to</legend>
                  <div className="sticky-tabs sticky-tabs--sheet">
                    <button
                      type="button"
                      className={
                        destination === STATUS.INVENTORY
                          ? "tab-button is-active"
                          : "tab-button"
                      }
                      onClick={() => setDestination(STATUS.INVENTORY)}
                    >
                      At Home
                    </button>
                    <button
                      type="button"
                      className={
                        destination === STATUS.SHOPPING
                          ? "tab-button is-active"
                          : "tab-button"
                      }
                      onClick={() => setDestination(STATUS.SHOPPING)}
                    >
                      Shopping List
                    </button>
                  </div>
                </fieldset>

                {form.quantity === "0" ? (
                  <div className="feedback">
                    Quantity `0` will automatically place this item in Shopping List.
                  </div>
                ) : null}

                <button
                  className="primary-button primary-button--full"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Save Item"}
                </button>

                {editingId ? (
                  <button
                    className="danger-button"
                    type="button"
                    onClick={() => deleteItem(editingId)}
                    disabled={activeItemId === editingId}
                  >
                    Delete Item
                  </button>
                ) : null}
              </form>
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function ItemCard({
  item,
  isInventory,
  isBusy,
  isEditing,
  onAdjustQuantity,
  onEdit,
  onDelete,
  onStatusChange,
}) {
  return (
    <article className={`item-card item-card--modern ${isInventory ? "" : "item-card--shopping"}`}>
      <div className="item-title-row">
        <h3>{item.name}</h3>
        <div className="soft-tag-list">
          {getItemLocations(item).map((location) => (
            <span key={location} className="soft-tag">
              {location}
            </span>
          ))}
        </div>
      </div>

      <p>{getQuantityLabel(item)}</p>

      {isInventory ? (
        <div className="qty-card">
          <span>Adjust quantity</span>
          <div className="stepper">
            <button
              type="button"
              onClick={() => onAdjustQuantity(item, -1)}
              disabled={isBusy}
            >
              -
            </button>
            <strong>{getQuantityValue(item.quantity)}</strong>
            <em>{item.quantity_unit || DEFAULT_QUANTITY_UNIT}</em>
            <button
              type="button"
              onClick={() => onAdjustQuantity(item, 1)}
              disabled={isBusy}
            >
              +
            </button>
          </div>
        </div>
      ) : null}

      <div className="action-row">
        <button
          className="primary-button action-button"
          type="button"
          onClick={() =>
            onStatusChange(
              item,
              isInventory ? STATUS.SHOPPING : STATUS.INVENTORY,
            )
          }
          disabled={isBusy}
        >
          {isBusy ? "Working..." : isInventory ? "Finished" : "Bought"}
        </button>
        <button
          className="secondary-button action-button"
          type="button"
          onClick={() => onEdit(item)}
          disabled={isBusy || isEditing}
        >
          {isEditing ? "Editing" : "Edit"}
        </button>
        <button
          className="ghost-button action-button"
          type="button"
          onClick={() => onDelete(item.id)}
          disabled={isBusy}
        >
          Delete
        </button>
      </div>
    </article>
  );
}

export default App;
