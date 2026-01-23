# Parts Display UI - Quick Reference Guide

## 🎯 Problem Summary
Service cards with 10-15 parts in table format create excessive vertical scrolling on mobile, making navigation between service events difficult.

## 📱 5 Design Solutions

### 1️⃣ Accordion Cards
**Best for:** Flexible part counts, progressive disclosure
- **Height:** ~200px (shows 3-4 parts initially)
- **Interaction:** Tap card to expand details
- **Pros:** All data accessible, familiar pattern
- **Cons:** Still requires some scrolling with many parts

### 2️⃣ Horizontal Chips
**Best for:** Minimal vertical space, quick scanning
- **Height:** ~60px (fixed, regardless of part count)
- **Interaction:** Swipe chips, tap for modal details
- **Pros:** Most space-efficient, native mobile pattern
- **Cons:** Requires modal for full details

### 3️⃣ Grouped Tabs
**Best for:** Users who filter by billing type
- **Height:** ~180px per tab
- **Interaction:** Switch tabs (WTY/PAID/FOC)
- **Pros:** Natural grouping, reduces cognitive load
- **Cons:** Multiple taps to see all parts

### 4️⃣ Summary Grid ⭐ **RECOMMENDED**
**Best for:** Best overall balance
- **Height:** ~50px collapsed, ~400px expanded
- **Interaction:** Expand to 2-column grid
- **Pros:** Minimal initial space, efficient grid layout
- **Cons:** Requires expansion to see parts

### 5️⃣ Carousel
**Best for:** Focused, one-at-a-time viewing
- **Height:** ~200px (fixed)
- **Interaction:** Swipe carousel, detail panel below
- **Pros:** Fixed height, focused view
- **Cons:** Slower to browse all parts

## 🎨 Dark Mode Color Palette

```css
/* Service Card */
background: #1a1a1a
border: #2a2a2a

/* Part Cards */
background: #252525
border: #333

/* Badges */
WTY: #1e3a8a (bg) / #93c5fd (text)
PAID: #14532d (bg) / #86efac (text)
FOC: #7c2d12 (bg) / #fdba74 (text)

/* Text */
Primary: #ffffff
Secondary: #e5e5e5
Muted: #888888
```

## 📋 Required Data Fields

### Always Visible
- ✅ Part Number
- ✅ Description
- ✅ Quantity
- ✅ Billing Type (WTY/PAID/FOC)

### On Expand/Tap
- 📄 Last Used At
- 📄 Claim Number

## 🚀 Implementation Priority

1. **Phase 1:** Implement Pattern 4 (Summary Grid) - Primary recommendation
2. **Phase 2:** User testing with 5-10 users
3. **Phase 3:** A/B test vs current table
4. **Phase 4:** Iterate based on feedback

## 📐 Mobile Breakpoints

- **Mobile:** < 640px (2-column grid)
- **Tablet:** 640px - 1024px (3-column grid)
- **Desktop:** > 1024px (3-4 column grid)

## ♿ Accessibility Checklist

- [ ] Keyboard navigation support
- [ ] Screen reader announcements for expand/collapse
- [ ] ARIA labels on interactive elements
- [ ] Focus management for modals
- [ ] Color contrast ratios (WCAG AA)
- [ ] Touch target size (min 44x44px)

## 🔍 View Mockups

Open `PARTS_UI_MOCKUPS.html` in a browser to see interactive visual mockups of all 5 patterns.

## 📚 Related Files

- `PARTS_UI_DESIGN_PATTERNS.md` - Full design documentation
- `PARTS_UI_MOCKUPS.html` - Interactive visual mockups
- `src/components/vehicles/ServiceEventCard.tsx` - Current implementation
