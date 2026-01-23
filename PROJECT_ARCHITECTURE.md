# Twilight FleetZen - Project Architecture

## 📋 Table of Contents
1. [Overview](#overview)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Architecture Layers](#architecture-layers)
5. [Key Components](#key-components)
6. [Data Flow](#data-flow)
7. [Database Schema](#database-schema)
8. [Authentication & Authorization](#authentication--authorization)
9. [State Management](#state-management)
10. [Routing](#routing)
11. [Build & Deployment](#build--deployment)

---

## Overview

**Twilight FleetZen** is a comprehensive fleet management system built as a modern single-page application (SPA). It provides end-to-end management for vehicle fleets, including vehicle tracking, driver management, trip scheduling, fuel monitoring, inspections, compliance tracking, and performance analytics.

### Core Features
- 🚗 **Vehicle Management**: Vehicle details, documents, service history, performance tracking
- 👥 **Staff Management**: Drivers, helpers, and operations team management
- 🛣️ **Route & Trip Management**: Service routes, trip scheduling, and tracking
- ⛽ **Fuel Management**: Fuel entry tracking, consumption analysis, savings calculations
- 🔍 **Inspections**: Customizable inspection forms, schedules, and issue tracking
- 📊 **Analytics & Reporting**: Performance dashboards, statistics, and compliance reports
- 💰 **Financial Management**: Payment rules, settlements, and payout generation

---

## Technology Stack

### Frontend
- **Framework**: React 18.2.0 with TypeScript
- **Build Tool**: Vite 5.0.8
- **UI Library**: 
  - Radix UI (headless components)
  - shadcn/ui (component library)
  - Tailwind CSS 3.3.6 (styling)
- **State Management**: 
  - React Context API
  - TanStack Query (React Query) 5.17.0
- **Routing**: React Router DOM 6.20.1
- **Forms**: React Hook Form 7.48.2 + Zod 3.22.4
- **Charts**: Recharts 3.2.0
- **Date Handling**: date-fns 3.3.1

### Backend
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **API**: Supabase REST API + Row Level Security (RLS)
- **Server**: Express.js 4.21.2 (for static file serving in production)

### Development Tools
- **TypeScript**: 5.2.2
- **ESLint**: 8.55.0
- **Testing**: Jest 29.7.0 + React Testing Library
- **Package Manager**: npm/bun

---

## Project Structure

```
twilight-fleetzen-main/
├── public/                    # Static assets
│   ├── favicon.ico
│   └── robots.txt
│
├── src/
│   ├── main.tsx              # Application entry point
│   ├── App.tsx               # Root component with routing
│   ├── App.css               # Global styles
│   ├── index.css             # Base styles
│   │
│   ├── components/           # React components
│   │   ├── common/           # Shared/common components
│   │   ├── dashboard/        # Dashboard components
│   │   ├── drivers/          # Driver management components
│   │   ├── vehicles/         # Vehicle management components
│   │   ├── trips/            # Trip management components
│   │   ├── fuel/             # Fuel management components
│   │   ├── compliance/       # Compliance components
│   │   ├── inventory/        # Inventory components
│   │   ├── layout/           # Layout components (Navbar, Sidebar, etc.)
│   │   ├── routes/           # Route-related components
│   │   ├── statistics/       # Statistics components
│   │   ├── ui/               # shadcn/ui components (58 files)
│   │   └── ...
│   │
│   ├── contexts/             # React Context providers
│   │   ├── AuthContext.tsx           # Authentication state
│   │   ├── AppSettingsContext.tsx   # App settings
│   │   ├── EnumContext.tsx          # Enum values
│   │   ├── CRMContext.tsx           # CRM data
│   │   └── StatisticsContext.tsx    # Statistics data
│   │
│   ├── pages/                # Page components (46 files)
│   │   ├── DashboardPage.tsx
│   │   ├── LoginPage.tsx
│   │   ├── VehiclesPage.tsx
│   │   ├── DriversListPage.tsx
│   │   ├── TripsPage.tsx
│   │   ├── FuelPage.tsx
│   │   ├── CompliancePage.tsx
│   │   └── ...
│   │
│   ├── hooks/                # Custom React hooks
│   │   ├── use-auth.ts
│   │   ├── use-trips.ts
│   │   ├── use-data-operations.ts
│   │   ├── use-form-operations.ts
│   │   └── ...
│   │
│   ├── integrations/         # External service integrations
│   │   └── supabase/
│   │       ├── client.ts     # Supabase client initialization
│   │       └── types.ts      # TypeScript types from database
│   │
│   ├── utils/                # Utility functions
│   │   ├── analytics.ts
│   │   ├── fetchServiceHistory.ts
│   │   ├── transaction-utils.ts
│   │   └── ...
│   │
│   ├── types/                # TypeScript type definitions
│   │   ├── serviceHistory.ts
│   │   └── settlement.ts
│   │
│   └── styles/               # Additional styles
│       └── mobile.css
│
├── supabase/
│   ├── config.toml           # Supabase configuration
│   └── migrations/           # Database migrations
│       ├── 20251009043054_remote_schema.sql
│       └── ...
│
├── scripts/                  # Python utility scripts
│   ├── bus_delay_report.py
│   ├── delay_checker.py
│   └── ...
│
├── server.js                 # Express server for production
├── vite.config.ts            # Vite configuration
├── tsconfig.json             # TypeScript configuration
├── tailwind.config.ts        # Tailwind CSS configuration
└── package.json              # Dependencies and scripts
```

---

## Architecture Layers

### 1. Presentation Layer
- **Components**: React functional components organized by feature
- **UI Library**: shadcn/ui components built on Radix UI
- **Styling**: Tailwind CSS with custom design system
- **Responsive Design**: Mobile-first approach with breakpoints

### 2. State Management Layer
- **Global State**: React Context API for:
  - Authentication (`AuthContext`)
  - App Settings (`AppSettingsContext`)
  - Enums (`EnumContext`)
  - CRM Data (`CRMContext`)
  - Statistics (`StatisticsContext`)
- **Server State**: TanStack Query for:
  - Data fetching
  - Caching
  - Background updates
  - Optimistic updates

### 3. Data Access Layer
- **Supabase Client**: Centralized client in `src/integrations/supabase/client.ts`
- **Type Safety**: Auto-generated TypeScript types from database schema
- **Custom Hooks**: Reusable hooks for data operations (`use-data-operations.ts`, `use-trips.ts`)

### 4. Business Logic Layer
- **Utils**: Business logic in `src/utils/`
  - Analytics calculations
  - Transaction processing
  - Health score calculations
  - Fuel savings calculations
- **Form Validation**: Zod schemas with React Hook Form

### 5. Integration Layer
- **Supabase**: Database, authentication, storage
- **External APIs**: RedBus ratings, inspection APIs
- **File Processing**: CSV import/export, image uploads

---

## Key Components

### Layout Components
- **ProtectedLayout**: Main layout wrapper with sidebar and navbar
- **Navbar**: Top navigation with role-based menu items
- **Sidebar**: Collapsible sidebar navigation
- **ProtectedRoute**: Route guard for authentication

### Feature Components

#### Vehicle Management
- `VehiclesPage`: List of all vehicles
- `VehicleDetailPage`: Individual vehicle details with tabs
- `ServiceHistoryTab`: Service history with KPIs and filters
- `VehiclePerformancePage`: Performance analytics

#### Driver Management
- `DriversListPage`: List of drivers
- `DriverDetailPage`: Driver profile and performance
- `GeneratePayoutsPage`: Payout generation
- `PaymentRulesPage`: Payment rule configuration

#### Trip Management
- `TripsPage`: Trip listing and filtering
- `TripDetailPage`: Individual trip details
- `BulkUpdateTripsPage`: Bulk trip operations
- `RoutesPage`: Route management

#### Fuel Management
- `FuelPage`: Fuel entry management
- `FuelProcessedEntriesPage`: Processed fuel entries
- `FuelConsumptionPage`: Consumption analytics
- `MGFuelSavingsPage`: Fuel savings calculations

#### Inspection System
- `InspectionFormsListPage`: List of inspection forms
- `InspectionFormBuilderPage`: Form builder interface
- `InspectionSchedulesPage`: Scheduled inspections
- `InspectionFormFillPage`: Fill inspection forms
- `IssuesPage`: Issues tracking

#### Analytics & Reporting
- `DashboardPage`: Main dashboard with KPIs
- `StatsPage`: Statistics and reports
- `CompliancePage`: Compliance tracking
- `VehiclePerformancePage`: Vehicle analytics
- `DriverPerformancePage`: Driver analytics

---

## Data Flow

### Authentication Flow
```
User Login → Supabase Auth → AuthContext → ProtectedRoute → ProtectedLayout → Page
```

### Data Fetching Flow
```
Component → Custom Hook → TanStack Query → Supabase Client → PostgreSQL Database
                                                      ↓
Component ← Custom Hook ← TanStack Query ← Supabase Client ← PostgreSQL Database
```

### Form Submission Flow
```
Form Component → React Hook Form → Zod Validation → Custom Hook → Supabase → Database
                                                      ↓
Form Component ← React Hook Form ← Custom Hook ← Supabase ← Database
```

---

## Database Schema

### Core Entities

#### Vehicles
- `vehicles`: Vehicle master data (number, make/model, type, status, odometer)
- `vehicle_documents`: Vehicle documents (insurance, registration, etc.)
- Related: Service history, fuel entries, trips, inspections

#### Staff
- `drivers`: Driver information and details
- `helpers`: Helper staff information
- `ops_team`: Operations team members
- `trip_staff_assignments`: Staff assignments to trips

#### Routes & Trips
- `services`: Service routes (bus routes)
- `trips`: Individual trip instances
- `trip_stop_events`: Stop events for trips
- `trip_staff_assignments`: Staff assigned to trips

#### Fuel Management
- `fuel_entries`: Fuel entry records
- Status: Pending, Processed, Rejected
- Links to trips via `processing_fuel_entry_id`

#### Inspection System
- `inspection_forms`: Form templates (versioned)
- `inspection_form_sections`: Sections within forms
- `inspection_form_items`: Individual form fields/items
- `inspection_schedules`: Scheduled inspections
- `inspection_submissions`: Submitted inspection data
- `issues`: Issues created from inspections

#### Financial
- `payment_rules`: Payment rule configurations
- `settlements`: Settlement records
- `settlement_items`: Items within settlements

#### Supporting Tables
- `parking_locations`: Parking location master
- `document_types`: Document type definitions
- `issue_categories`: Issue category definitions
- `issue_priorities`: Issue priority levels

### Key Relationships
- Vehicles → Trips (one-to-many)
- Vehicles → Fuel Entries (one-to-many)
- Vehicles → Inspections (one-to-many)
- Trips → Staff Assignments (many-to-many)
- Services → Trips (one-to-many)
- Inspection Forms → Submissions (one-to-many)
- Inspections → Issues (one-to-many)

---

## Authentication & Authorization

### Authentication
- **Provider**: Supabase Auth
- **Methods**: Email/password authentication
- **Context**: `AuthContext` provides:
  - `user`: Current user object
  - `name`: User's name
  - `role`: User's role (Admin, Fleet Manager, Parking Incharge, etc.)
  - `parkingLocationId`: Associated parking location
  - `opsTeamId`: Associated ops team ID
  - `signOut()`: Logout function

### Authorization
- **Route Protection**: `ProtectedRoute` component
- **Role-Based Access**: Navigation items filtered by role
- **Row Level Security**: Supabase RLS policies (database level)

### Roles
- **Admin**: Full access
- **Fleet Manager**: Fleet management access
- **Parking Incharge**: Limited access (no payouts, rules)

---

## State Management

### Context Providers (Global State)
```typescript
<QueryClientProvider>        // TanStack Query
  <AppSettingsProvider>       // App settings
    <EnumProvider>            // Enum values
      <CRMProvider>           // CRM data
        <AuthProvider>        // Authentication
          <App />             // Application
        </AuthProvider>
      </CRMProvider>
    </EnumProvider>
  </AppSettingsProvider>
</QueryClientProvider>
```

### Server State (TanStack Query)
- Automatic caching
- Background refetching
- Optimistic updates
- Error handling
- Loading states

### Local State
- Component-level `useState` for UI state
- Form state via React Hook Form
- Modal/dialog state

---

## Routing

### Route Structure
```
/                           → Redirect to /dashboard
/dashboard                  → Main dashboard
/login                      → Login page

/vehicles                   → Vehicle list
/vehicles/:vehicle_number   → Vehicle detail

/drivers                    → Driver list
/drivers/:driver_id         → Driver detail
/drivers/payouts            → Generate payouts
/drivers/rules              → Payment rules

/routes                     → Route list
/routes/:service_id         → Route detail

/trips                      → Trip list
/trips/:trip_id             → Trip detail
/trips/bulk-update          → Bulk update trips

/fuel                       → Fuel entries
/fuel/processed-entries     → Processed entries

/inspections                → Inspection forms list
/inspections/forms/new      → Create new form
/inspections/forms/:id/builder → Form builder
/inspections/schedules       → Inspection schedules
/inspections/schedules/:id/fill → Fill inspection

/issues                     → Issues list
/issues/:issue_number       → Issue detail

/performance/*              → Performance pages
/compliance                 → Compliance page
/stats                      → Statistics page
```

### Route Protection
- All routes except `/login` are protected
- `ProtectedRoute` checks authentication
- Redirects to `/login` if not authenticated

---

## Build & Deployment

### Development
```bash
npm run dev          # Start Vite dev server (port 8080)
npm run build        # Build for production
npm run preview      # Preview production build
npm run lint         # Run ESLint
npm test             # Run tests
```

### Production Build
1. **Build Process**:
   ```bash
   npm run build     # TypeScript compilation + Vite build
   ```
   - Output: `dist/` directory with static assets

2. **Server**:
   - Express.js server (`server.js`) serves:
     - Static files from `dist/`
     - API routes (if any)
     - SPA fallback (all routes → `index.html`)

3. **Deployment Options**:
   - **Lovable**: Built-in deployment
   - **Netlify**: Static site hosting
   - **Vercel**: Static site hosting
   - **Custom Server**: Express.js on Node.js server

### Environment Variables
- Supabase URL and keys (configured in Supabase dashboard)
- Environment-specific settings

---

## Key Design Patterns

### 1. Component Composition
- Small, reusable components
- Composition over inheritance
- Props-based customization

### 2. Custom Hooks
- Encapsulate data fetching logic
- Reusable across components
- Type-safe with TypeScript

### 3. Context API
- Global state management
- Avoids prop drilling
- Provider pattern

### 4. Lazy Loading
- Code splitting with `React.lazy()`
- Route-based splitting
- Improved initial load time

### 5. Error Boundaries
- `ErrorBoundary` component
- Graceful error handling
- User-friendly error messages

---

## Performance Optimizations

1. **Code Splitting**: Lazy-loaded routes
2. **React Query Caching**: Reduces API calls
3. **Memoization**: React.memo, useMemo, useCallback
4. **Image Optimization**: Optimized image loading
5. **Bundle Size**: Tree-shaking, minimal dependencies

---

## Security Considerations

1. **Authentication**: Supabase Auth with secure tokens
2. **Authorization**: Role-based access control
3. **Row Level Security**: Database-level security policies
4. **Input Validation**: Zod schemas for all forms
5. **XSS Protection**: React's built-in XSS protection
6. **HTTPS**: Enforced in production

---

## Future Enhancements

- Real-time updates via Supabase Realtime
- Advanced analytics and reporting
- Mobile app (React Native)
- Offline support (PWA)
- Advanced search and filtering
- Export capabilities (PDF, Excel)
- Notification system
- Audit logging

---

## Documentation References

- `README.md`: Project overview
- `QUICK_START.md`: Quick start guide
- `FRONTEND_EXPLANATION.md`: Frontend architecture details
- `SERVICE_HISTORY_README.md`: Service history feature
- `TESTING_CHECKLIST.md`: Testing guidelines

---

**Last Updated**: January 2025  
**Version**: 1.0.0
