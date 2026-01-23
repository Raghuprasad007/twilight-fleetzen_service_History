# Parts Display UI Patterns - Design Solutions
## Vehicle Maintenance App - Service History Feed

**Problem Statement:** Service cards with 10-15 parts displayed in table rows create excessive vertical scrolling on mobile devices, making it difficult to navigate between service events.

**Constraints:**
- Mobile-first responsive design
- Dark mode, professional, clean aesthetic
- Must display: Part Number, Description, Quantity, Billing Type (Warranty/Paid/FOC)
- Optional: Last Used At, Claim Number

---

## Pattern 1: Collapsible Accordion with Compact Cards

### Concept
Replace the table with a vertical stack of compact part cards. Each card shows essential info inline, with a tap-to-expand detail view.

### Visual Layout
```
┌─────────────────────────────────────┐
│ Service Event Header                │
│ 📦 12 parts used          [▼]       │
├─────────────────────────────────────┤
│ ┌───────────────────────────────┐ │
│ │ P100-456  Oil Filter           │ │
│ │ Qty: 2  •  WTY  •  [Tap for ▼] │ │
│ └───────────────────────────────┘ │
│ ┌───────────────────────────────┐ │
│ │ P200-789  Brake Pads          │ │
│ │ Qty: 1  •  PAID  •  [Tap for ▼]│ │
│ └───────────────────────────────┘ │
│ ... (shows 3-4 initially)         │
│ [Show 8 more parts ▼]             │
└─────────────────────────────────────┘
```

### Interaction Flow
1. **Initial State:** Shows first 3-4 parts as compact cards (single line each)
2. **Tap Part Card:** Expands to show full details (Part No., Description, Qty, Bill To, Last Used At, Claim No.)
3. **"Show X more" Button:** Expands remaining parts (if >4 total)
4. **Collapse:** Tap again or tap outside to collapse

### Why It Solves the Problem
- **Space Efficient:** Compact cards use ~40px each vs 60-80px table rows
- **Progressive Disclosure:** Only shows details when needed
- **Mobile-Friendly:** Large tap targets, no horizontal scrolling
- **Visual Hierarchy:** Important info (Part No., Description, Qty, Bill To) visible at a glance

### Dark Mode Styling
- Compact card: `bg-gray-800 border border-gray-700 rounded-lg p-3`
- Expanded card: `bg-gray-750 border-gray-600` with subtle shadow
- Bill To badge: Color-coded (Blue/WTY, Green/PAID, Orange/FOC)

---

## Pattern 2: Horizontal Scrollable Chips with Modal Detail

### Concept
Display parts as horizontal scrollable chips/tags. Tap a chip to open a bottom sheet modal with full details.

### Visual Layout
```
┌─────────────────────────────────────┐
│ Service Event Header                │
│ 📦 Parts Used:                      │
│ ┌─────────────────────────────────┐ │
│ │ [P100-456] [P200-789] [P300-123]│ │
│ │ [P400-456] [P500-789] →         │ │
│ └─────────────────────────────────┘ │
│ ← Scroll horizontally to see more → │
└─────────────────────────────────────┘

[Bottom Sheet Modal on Tap]
┌─────────────────────────────────────┐
│ Part Details              [×]       │
├─────────────────────────────────────┤
│ Part Number: P100-456               │
│ Description: Oil Filter             │
│ Quantity: 2                         │
│ Billing Type: WTY                   │
│ Last Used At: 45,000 km             │
│ Claim Number: CL-2024-001           │
└─────────────────────────────────────┘
```

### Interaction Flow
1. **Initial State:** Parts displayed as horizontal scrollable chips (shows 3-4 visible, rest scrollable)
2. **Chip Display:** Shows Part Number + Quantity badge (e.g., "P100-456 (2)")
3. **Tap Chip:** Opens bottom sheet modal with full part details
4. **Swipe Left/Right:** Navigate between parts in modal
5. **Close:** Swipe down or tap X to close modal

### Why It Solves the Problem
- **Minimal Vertical Space:** Only ~60px height regardless of part count
- **Fast Scanning:** Visual chips allow quick part identification
- **Detail on Demand:** Full info available without cluttering the feed
- **Native Mobile Pattern:** Bottom sheets are familiar iOS/Android pattern

### Dark Mode Styling
- Chip: `bg-gray-700 text-gray-200 rounded-full px-3 py-1.5`
- Active chip: `bg-blue-600 text-white`
- Bottom sheet: `bg-gray-900 border-t border-gray-700`

---

## Pattern 3: Grouped Tabs by Billing Type

### Concept
Group parts by billing type (WTY/PAID/FOC) with tab navigation. Each tab shows a compact list of parts in that category.

### Visual Layout
```
┌─────────────────────────────────────┐
│ Service Event Header                │
│ 📦 12 parts used                    │
├─────────────────────────────────────┤
│ [WTY: 5] [PAID: 6] [FOC: 1]        │
├─────────────────────────────────────┤
│ WTY Tab (Active)                    │
│ ┌─────────────────────────────────┐ │
│ │ P100-456  Oil Filter      Qty: 2│ │
│ │ P200-789  Brake Pads      Qty: 1│ │
│ │ P300-123  Air Filter      Qty: 1│ │
│ │ ...                             │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### Interaction Flow
1. **Initial State:** Shows first tab (WTY if exists, else PAID) with parts list
2. **Tab Navigation:** Tap tabs to switch between WTY/PAID/FOC groups
3. **Part List:** Compact rows showing Part No., Description, Quantity
4. **Tap Part Row:** Expands inline to show Last Used At and Claim Number
5. **Visual Count:** Tab badges show part count per category

### Why It Solves the Problem
- **Reduced Cognitive Load:** Users see relevant parts by billing type
- **Space Efficient:** Only shows one category at a time (~4-6 parts max per tab)
- **Quick Filtering:** Natural grouping helps users find warranty vs paid parts
- **Scalable:** Works well even with 20+ parts (distributed across tabs)

### Dark Mode Styling
- Active tab: `bg-blue-600 text-white`
- Inactive tab: `bg-gray-700 text-gray-300`
- Part row: `border-b border-gray-700 py-2`

---

## Pattern 4: Summary Badge with Expandable Grid

### Concept
Show a summary badge (e.g., "12 parts: 5 WTY, 6 PAID, 1 FOC") that expands to a responsive grid of part cards.

### Visual Layout
```
┌─────────────────────────────────────┐
│ Service Event Header                │
│ 📦 12 parts: 5 WTY • 6 PAID • 1 FOC│
│            [View Details ▼]         │
├─────────────────────────────────────┤
│ [Expanded Grid View]                │
│ ┌──────┐ ┌──────┐ ┌──────┐         │
│ │P100- │ │P200- │ │P300- │         │
│ │456   │ │789   │ │123   │         │
│ │Oil   │ │Brake │ │Air   │         │
│ │Filter│ │Pads  │ │Filter│         │
│ │Qty:2 │ │Qty:1 │ │Qty:1 │         │
│ │[WTY] │ │[PAID]│ │[WTY] │         │
│ └──────┘ └──────┘ └──────┘         │
│ ┌──────┐ ┌──────┐ ┌──────┐         │
│ │ ...  │ │ ...  │ │ ...  │         │
│ └──────┘ └──────┘ └──────┘         │
└─────────────────────────────────────┘
```

### Interaction Flow
1. **Collapsed State:** Shows summary badge with part counts by type
2. **Tap "View Details":** Expands to 2-column grid (mobile) or 3-column (tablet)
3. **Part Card:** Each card shows Part No., Description, Quantity, Bill To badge
4. **Tap Card:** Opens modal or expands inline for Last Used At and Claim Number
5. **Collapse:** Tap "Hide Details" to collapse back to summary

### Why It Solves the Problem
- **Minimal Initial Height:** Summary badge is only ~50px
- **Visual Grid:** Efficient use of horizontal space (2-3 columns)
- **Quick Overview:** Summary badge gives instant context
- **Scalable:** Grid layout handles 15+ parts without feeling overwhelming

### Dark Mode Styling
- Summary badge: `bg-gray-800 border border-gray-700 rounded-lg p-3`
- Part card: `bg-gray-750 border border-gray-600 rounded-lg p-3`
- Grid: `grid grid-cols-2 gap-3` (mobile), `grid-cols-3` (tablet)

---

## Pattern 5: Swipeable Carousel with Detail Panel

### Concept
Display parts in a horizontal carousel. Swipe to browse parts, with a detail panel below showing full info for the selected part.

### Visual Layout
```
┌─────────────────────────────────────┐
│ Service Event Header                │
│ 📦 12 parts used                    │
├─────────────────────────────────────┤
│ [Carousel - Swipeable]              │
│ ┌─────────────────────────────────┐ │
│ │  ← [P100-456] [P200-789] [P300]→│ │
│ │     Oil Filter    Brake Pads    │ │
│ │     Qty: 2        Qty: 1        │ │
│ └─────────────────────────────────┘ │
│ • • • (dots indicator)              │
├─────────────────────────────────────┤
│ [Detail Panel - Selected Part]      │
│ ┌─────────────────────────────────┐ │
│ │ Part Number: P100-456           │ │
│ │ Description: Oil Filter         │ │
│ │ Quantity: 2                     │ │
│ │ Billing Type: WTY               │ │
│ │ Last Used At: 45,000 km         │ │
│ │ Claim Number: CL-2024-001       │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### Interaction Flow
1. **Initial State:** Carousel shows 2-3 part cards, detail panel shows first part
2. **Swipe Left/Right:** Navigate through parts in carousel
3. **Tap Part Card:** Selects that part and updates detail panel
4. **Dot Indicators:** Shows current position in carousel (e.g., 3 of 12)
5. **Detail Panel:** Always shows full info for currently selected part

### Why It Solves the Problem
- **Fixed Height:** Carousel + detail panel = ~200px total (vs 600-900px for table)
- **Focused View:** One part at a time reduces cognitive load
- **Native Gesture:** Swipe is intuitive on mobile
- **Complete Info:** Detail panel ensures all data is accessible

### Dark Mode Styling
- Carousel card: `bg-gray-800 border border-gray-700 rounded-lg p-4`
- Active card: `border-blue-500 ring-2 ring-blue-500/20`
- Detail panel: `bg-gray-750 border-t border-gray-700 p-4`

---

## Comparison Matrix

| Pattern | Initial Height | Mobile UX | Data Access | Implementation Complexity |
|---------|---------------|-----------|-------------|--------------------------|
| **1. Accordion Cards** | ~200px (4 parts) | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | Medium |
| **2. Horizontal Chips** | ~60px | ⭐⭐⭐⭐ | ⭐⭐⭐ | Low |
| **3. Grouped Tabs** | ~180px (per tab) | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | Medium |
| **4. Summary Grid** | ~50px collapsed | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | Medium |
| **5. Carousel** | ~200px | ⭐⭐⭐ | ⭐⭐⭐⭐ | High |

---

## Recommendation

**Primary Choice: Pattern 4 (Summary Badge with Expandable Grid)**
- Best balance of space efficiency and data accessibility
- Familiar interaction pattern (expand/collapse)
- Works excellently with 10-15 parts
- Easy to implement with existing card components

**Secondary Choice: Pattern 1 (Collapsible Accordion Cards)**
- Most flexible for varying part counts
- Progressive disclosure feels natural
- All data visible without modal navigation

---

## Implementation Notes

### Required Data Fields (All Patterns)
- **Always Visible:** Part Number, Description, Quantity, Billing Type
- **On Expand/Tap:** Last Used At, Claim Number

### Accessibility Considerations
- All patterns should support keyboard navigation
- Screen reader announcements for expand/collapse states
- ARIA labels for interactive elements
- Focus management for modals/bottom sheets

### Performance
- Lazy load part details when expanded
- Virtual scrolling for patterns with long lists (Pattern 1, 4)
- Debounce swipe gestures (Pattern 5)

---

## Next Steps

1. **User Testing:** Test top 2 patterns (4 and 1) with 5-10 users
2. **Prototype:** Build interactive prototypes in Figma/Framer
3. **A/B Test:** Compare current table vs chosen pattern
4. **Iterate:** Refine based on user feedback
