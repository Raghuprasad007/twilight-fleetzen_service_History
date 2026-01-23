# 5 UI Patterns for Parts Display - Ideas Only

## Problem
Service cards with 10-15 parts in table rows create excessive vertical scrolling on mobile.

---

## Pattern 1: Collapsible Accordion Cards
**Concept:** Replace table with vertical stack of compact part cards. Each card shows Part No., Description, Qty, and Bill To. Tap to expand for full details (Last Used At, Claim No.).

**Interaction:**
- Shows first 3-4 parts as compact cards (~40px each)
- Tap card to expand inline details
- "Show X more" button to reveal remaining parts
- Tap again to collapse

**Why it works:** Space efficient (~40px vs 60-80px table rows), progressive disclosure, all data accessible without modals.

---

## Pattern 2: Horizontal Scrollable Chips
**Concept:** Display parts as horizontal scrollable chips/tags. Each chip shows Part Number + Quantity badge. Tap chip to open bottom sheet modal with full details.

**Interaction:**
- Parts shown as horizontal scrollable chips (shows 3-4 visible, rest scrollable)
- Chip format: "P100-456 (2)"
- Tap chip → opens bottom sheet modal with all details
- Swipe left/right to navigate between parts in modal
- Swipe down or tap X to close

**Why it works:** Minimal vertical space (~60px fixed height), fast visual scanning, detail on demand, native mobile pattern.

---

## Pattern 3: Grouped Tabs by Billing Type
**Concept:** Group parts by billing type (WTY/PAID/FOC) with tab navigation. Each tab shows compact list of parts in that category.

**Interaction:**
- Shows tabs: [WTY: 5] [PAID: 6] [FOC: 1]
- Default shows first tab (WTY if exists, else PAID)
- Tap tab to switch category
- Each tab shows compact rows: Part No., Description, Quantity, Bill To badge
- Tap part row to expand inline for Last Used At and Claim Number

**Why it works:** Reduces cognitive load (one category at a time), space efficient (~4-6 parts per tab), natural filtering, scalable to 20+ parts.

---

## Pattern 4: Summary Badge with Expandable Grid
**Concept:** Show summary badge (e.g., "12 parts: 5 WTY • 6 PAID • 1 FOC") that expands to responsive 2-column grid of part cards.

**Interaction:**
- Collapsed: Shows summary badge only (~50px)
- Tap "View Details" → expands to 2-column grid (mobile) or 3-column (tablet)
- Each grid card shows: Part No., Description, Quantity, Bill To badge
- Tap card → opens modal or expands inline for Last Used At and Claim Number
- Tap "Hide Details" to collapse

**Why it works:** Minimal initial height (~50px), efficient grid layout, quick overview from summary, handles 15+ parts well.

---

## Pattern 5: Swipeable Carousel with Detail Panel
**Concept:** Display parts in horizontal carousel. Swipe to browse parts, with detail panel below showing full info for selected part.

**Interaction:**
- Carousel shows 2-3 part cards horizontally
- Swipe left/right to navigate through parts
- Tap part card to select it
- Detail panel below always shows full info for selected part
- Dot indicators show position (e.g., 3 of 12)

**Why it works:** Fixed height (~200px total), focused one-part-at-a-time view, native swipe gesture, complete info always visible.

---

## Quick Comparison

| Pattern | Initial Height | Best For |
|---------|---------------|----------|
| 1. Accordion Cards | ~200px | Flexible part counts |
| 2. Horizontal Chips | ~60px | Minimal space needed |
| 3. Grouped Tabs | ~180px | Filtering by billing type |
| 4. Summary Grid | ~50px | **Best overall balance** ⭐ |
| 5. Carousel | ~200px | Focused viewing |

---

## Recommendation
**Pattern 4 (Summary Grid)** - Best balance of space efficiency and data accessibility. Familiar expand/collapse pattern, works excellently with 10-15 parts.
