# Household Grocery App Wireframes

Mobile-first wireframes for a cleaner, more modern, more efficient UI.

## Design Direction

- Keep the first action visible immediately
- Use one primary action per screen
- Favor bottom sheets and segmented tabs over crowded inline controls
- Make household context obvious at all times
- Keep list rows compact but still thumb-friendly
- Use soft gradients, rounded cards, floating surfaces, and strong hierarchy

## Screen 1: Household Picker

Purpose: Choose an existing household or create a new one before entering the app.

```text
+--------------------------------------------------+
|  soft gradient background                        |
|                                                  |
|   [logo mark]                                    |
|   Household Grocery                              |
|   Pick your home to see the right inventory      |
|                                                  |
|  +--------------------------------------------+  |
|  | Current households                         |  |
|  |                                            |  |
|  |  [ The Patels                    Open > ]  |  |
|  |  [ Apartment 4B                 Open > ]   |  |
|  |  [ Lake House                   Open > ]   |  |
|  +--------------------------------------------+  |
|                                                  |
|  +--------------------------------------------+  |
|  | Create a household                          | |
|  | [ Household name________________________ ]  | |
|  | [          Create Household             ]   | |
|  +--------------------------------------------+  |
|                                                  |
+--------------------------------------------------+
```

### UX Notes

- Existing households should feel like tappable destination cards, not plain buttons
- The create form should stay visible on the same screen so first-time setup is fast
- If only one household exists, auto-highlight it with a subtle selected state

## Screen 2: Main Home / Inventory Dashboard

Purpose: Give an instant view of `At Home` and `Shopping List` with one-tap actions.

```text
+--------------------------------------------------+
| [Household v]                      [ + Add Item ]|
|                                                  |
|  Hi, The Patels                                  |
|  Keep the kitchen stocked and shopping simple    |
|                                                  |
|  [ 12 At Home ]   [ 5 To Buy ]                  |
|                                                  |
|  [ Search items____________________________ ]    |
|                                                  |
|  [ At Home ] [ Shopping List ]                  |
|                                                  |
|  +--------------------------------------------+  |
|  | Milk                                        | |
|  | Location: Fridge                            | |
|  | Qty: 2 bottles                              | |
|  |  [ - ]  2  bottles  [ + ]                   | |
|  |  [ Finished ] [ Edit ] [ Delete ]           | |
|  +--------------------------------------------+  |
|                                                  |
|  +--------------------------------------------+  |
|  | Rice                                        | |
|  | Location: Pantry                            | |
|  | Qty: 1 bag                                  | |
|  |  [ - ]  1  bag      [ + ]                   | |
|  |  [ Finished ] [ Edit ] [ Delete ]           | |
|  +--------------------------------------------+  |
|                                                  |
|                    [ + Add Item ]               |
+--------------------------------------------------+
```

### UX Notes

- The household switcher and add button should stay pinned near the top
- Search should sit above the tabs for quick filtering across whichever list is open
- The segmented list tabs should feel like the main navigation inside the app
- Repeating the primary add action at the bottom helps one-handed use

## Screen 3: Shopping List View

Purpose: Same shell as the main screen, but optimized for quicker “Bought” actions.

```text
+--------------------------------------------------+
| [Household v]                      [ + Add Item ]|
|                                                  |
|  [ At Home ] [ Shopping List ]                  |
|                                                  |
|  +--------------------------------------------+  |
|  | Paper Towels                                | |
|  | Location: Hall Closet                       | |
|  | Qty: 6 rolls                                | |
|  |  [ Bought ] [ Edit ] [ Delete ]             | |
|  +--------------------------------------------+  |
|                                                  |
|  +--------------------------------------------+  |
|  | Dish Soap                                   | |
|  | Location: Under Sink                        | |
|  | Qty: 1 bottle                               | |
|  |  [ Bought ] [ Edit ] [ Delete ]             | |
|  +--------------------------------------------+  |
+--------------------------------------------------+
```

### UX Notes

- Shopping rows should be slightly simpler than inventory rows
- No inline quantity stepper here unless the team wants “bought 2 instead of 1”
- `Bought` should be the strongest button on each row

## Screen 4: Add Item Bottom Sheet

Purpose: Fast item creation without leaving context.

```text
                bottom sheet over current screen

        +--------------------------------------+
        |  Add Item                        [x] |
        |--------------------------------------|
        | Name                                 |
        | [ Eggs___________________________ ]  |
        |                                      |
        | Location                             |
        | [ Pantry                         v ] |
        |                                      |
        | Quantity                             |
        | [ 2________ ] [ cartons          v ] |
        |                                      |
        | Add to                               |
        | [ At Home ] [ Shopping List ]        |
        |                                      |
        | [           Save Item            ]   |
        +--------------------------------------+
```

### UX Notes

- A bottom sheet is faster and feels more modern than a full-page form
- Keep fields minimal: `Name`, `Location`, `Quantity`, `Unit`, `Destination`
- Use native selects or polished pickers for speed and consistency

## Screen 5: Edit Item Bottom Sheet

Purpose: Use the same interaction model as add, but with safer edit actions.

```text
        +--------------------------------------+
        |  Edit Item                       [x] |
        |--------------------------------------|
        | Name                                 |
        | [ Milk___________________________ ]  |
        |                                      |
        | Location                             |
        | [ Fridge                         v ] |
        |                                      |
        | Quantity                             |
        | [ 3________ ] [ bottles          v ] |
        |                                      |
        | Status                               |
        | [ At Home ] [ Shopping List ]        |
        |                                      |
        | [         Save Changes           ]   |
        | [         Delete Item            ]   |
        +--------------------------------------+
```

### UX Notes

- Reusing the add sheet for edit keeps the mental model simple
- Delete should be separated and visually quieter than save
- If editing from a row, preserve scroll position behind the sheet

## Screen 6: Empty State

Purpose: Make a blank list feel intentional and useful.

```text
+--------------------------------------------------+
| [Household v]                      [ + Add Item ]|
|                                                  |
|  [ At Home ] [ Shopping List ]                  |
|                                                  |
|          [ simple pantry illustration ]         |
|                                                  |
|          Nothing at home yet                     |
|          Add your first item to start tracking   |
|                                                  |
|          [          Add First Item          ]    |
|                                                  |
+--------------------------------------------------+
```

### UX Notes

- Use a friendly illustration or icon cluster instead of plain text only
- Give one obvious next step

## Screen 7: Loading / Sync State

Purpose: Make sync feel calm and trustworthy.

```text
+--------------------------------------------------+
| [Household v]                      [ + Add Item ]|
|                                                  |
|  Syncing household items...                      |
|                                                  |
|  [ shimmering card placeholder                ]  |
|  [ shimmering card placeholder                ]  |
|  [ shimmering card placeholder                ]  |
|                                                  |
+--------------------------------------------------+
```

### UX Notes

- Prefer skeleton cards over a single loading sentence
- Keep the overall layout stable to avoid jarring jumps

## Recommended Visual System

- Background: airy pink-to-lilac gradient with soft radial glow shapes
- Cards: milky glass surfaces with thin borders and deeper shadows
- Typography:
  - Headings: bold, rounded, editorial feeling
  - Body: simple and readable
- Accent buttons: pink-to-violet gradient
- Secondary buttons: pale lavender
- Destructive actions: rose tint, never the primary visual weight

## Recommended Interaction Upgrades

- Replace the inline add form on the main page with a floating `+ Add Item` button and bottom sheet
- Add search/filter at the top of the list
- Make the `At Home / Shopping List` switch sticky while scrolling
- Keep quantity stepper visible only for `At Home`
- Save household choice locally and show it clearly in the header

## Build Order Recommendation

1. Convert add/edit into a shared bottom sheet
2. Redesign the household picker as a cleaner card-based first screen
3. Add search and a sticky tab switcher
4. Refresh list rows and action hierarchy
5. Replace plain loading/empty states with richer visual states
