import { Toaster } from "@/components/ui/toaster";
import { suppressResizeObserverErrors } from "@/utils/resize-observer-fix";

// Suppress benign ResizeObserver errors
suppressResizeObserverErrors();
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { AppSettingsProvider } from "./contexts/AppSettingsContext";
import { EnumProvider } from "./contexts/EnumContext";
import { CRMProvider } from "./contexts/CRMContext";
import ProtectedRoute from "./components/ProtectedRoute";
import ProtectedLayout from "./components/layout/ProtectedLayout";
import ErrorBoundary from "./components/common/ErrorBoundary";
import React, { Suspense, ComponentType } from "react";
import PageLoading from "./components/PageLoading";

import InspectionFormBuilderPage from "./pages/InspectionFormBuilder";
import InspectionFormsListPage from "./pages/InspectionFormList";
import InspectionSchedulesPage from "./pages/InspectionSchedulesPage";
import InspectionSubmissionViewPage from "./pages/InspectionSubmissionViewPage";
import NewInspectionFormPage from "./pages/NewInspectionFormPage";
import FuelConsumptionPage from "./pages/FuelConsumptionPage";
import ServiceIdFuelAvgPage from "./pages/ServiceIdFuelAvgPage";
import IssueDetailPage from "./pages/IssueDetailPage";
import IssuesPage from "./pages/IssuePage";
import InspectionFormFillPage from "./pages/InspectionFormFillPage";


import RedbusRatingsPage from "./pages/RedbusRatingsPage";

// Lazy load all pages for better performance
const DashboardPage = React.lazy(() => import("./pages/DashboardPage"));
const LoginPage = React.lazy(() => import("./pages/LoginPage")) as React.LazyExoticComponent<ComponentType<any>>;
const VehiclesPage = React.lazy(() => import("./pages/VehiclesPage")) as React.LazyExoticComponent<ComponentType<any>>;
const VehicleDetailPage = React.lazy(() => import("./pages/VehicleDetailPage")) as React.LazyExoticComponent<ComponentType<any>>;
const StaffsPage = React.lazy(() => import("./pages/StaffsPage")) as React.LazyExoticComponent<ComponentType<any>>;
const DriversListPage = React.lazy(() => import("./pages/DriversListPage")) as React.LazyExoticComponent<ComponentType<any>>;
const HelpersListPage = React.lazy(() => import("./pages/HelpersListPage")) as React.LazyExoticComponent<ComponentType<any>>;
const DriverDetailPage = React.lazy(() => import("./pages/DriverDetailPage")) as React.LazyExoticComponent<ComponentType<any>>;
const StaffDetailPage = React.lazy(() => import("./pages/StaffDetailPage")) as React.LazyExoticComponent<ComponentType<any>>;
const PaymentRulesPage = React.lazy(() => import("./pages/PaymentRulesPage"));
const GeneratePayoutsPage = React.lazy(() => import("./pages/GeneratePayoutsPage"));
const SettlementDetailPage = React.lazy(() => import("./pages/SettlementDetailPage"));
const RoutesPage = React.lazy(() => import("./pages/RoutesPage"));
const RouteDetailPage = React.lazy(() => import("./pages/RouteDetailPage"));
const TripsPage = React.lazy(() => import("./pages/TripsPage"));
const BulkUpdateTripsPage = React.lazy(() => import("./pages/BulkUpdateTripsPage"));
const TripDetailPage = React.lazy(() => import("./pages/TripDetailPage"));
const FuelPage = React.lazy(() => import("./pages/FuelPage"));
const FuelProcessedEntriesPage = React.lazy(() => import("./pages/FuelProcessedEntriesPage"));
const StatsPage = React.lazy(() => import("./pages/StatsPage"));
const CompliancePage = React.lazy(() => import("./pages/CompliancePage"));
const NotFound = React.lazy(() => import("./pages/NotFound"));
const MGFuelSavingsPage = React.lazy(() => import("./pages/MgFuelSavingsPage"));
const VehiclePerformancePage = React.lazy(() => import("./pages/VehiclePerformancePage"));
const DriverPerformancePage = React.lazy(() => import("./pages/DriverPerformancePage"));
const InspectionDashboardPage = React.lazy(() => import("./pages/InspectionDashboardPage"));

const queryClient = new QueryClient();

// Component for the app.
function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AppSettingsProvider>
            <EnumProvider>
              <CRMProvider>
                <AuthProvider>
                  <Toaster />
                  <Sonner />
                  <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                    <Routes>
                      <Route path="/" element={
                        <ProtectedRoute>
                          <Navigate to="/dashboard" replace />
                        </ProtectedRoute>
                      } />
                      <Route path="/dashboard" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <DashboardPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />

                      <Route path="/login" element={
                        <Suspense fallback={<PageLoading />}>
                          <LoginPage />
                        </Suspense>
                      } />
                      <Route path="/vehicles" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <VehiclesPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/vehicles/:vehicle_number" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <VehicleDetailPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/drivers" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <DriversListPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/helpers" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <HelpersListPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/staffs" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <StaffsPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/drivers/:driver_id" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <DriverDetailPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/staff/:id" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <StaffDetailPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/drivers/payouts" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <GeneratePayoutsPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/drivers/payouts/:settlement_id" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <SettlementDetailPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/drivers/rules" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <PaymentRulesPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/routes" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <RoutesPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/routes/:service_id" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <RouteDetailPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/trips/bulk-update" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <BulkUpdateTripsPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/trips" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <TripsPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/trips/:trip_id" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <TripDetailPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/fuel" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <FuelPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/fuel/processed-entries" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <FuelProcessedEntriesPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/compliance" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <CompliancePage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/settings" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <div>
                              <h1 className="text-3xl font-bold">Settings</h1>
                              <p className="text-muted-foreground mt-2">Settings page coming soon...</p>
                            </div>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/statistics" element={<Navigate to="/stats" replace />} />
                      <Route path="/stats" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <StatsPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/inspections" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <InspectionFormsListPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/inspections/forms" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <InspectionFormsListPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/inspections/forms/new" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <NewInspectionFormPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/inspections/forms/:form_version_id/builder" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <InspectionFormBuilderPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/inspections/forms/:form_version_id/view" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <InspectionFormBuilderPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/inspections/schedules" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <InspectionSchedulesPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/inspections/schedules/:formVersionId/fill" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <InspectionFormFillPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/inspections/submissions/:submissionId/view" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <InspectionSubmissionViewPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/issues" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <IssuesPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/issues/:issue_number" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <IssueDetailPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/performance/inspections" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <InspectionDashboardPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/performance/redbus-ratings" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <RedbusRatingsPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/performance/fuel-consumption" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <FuelConsumptionPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/performance/service-fuel-avg" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <ServiceIdFuelAvgPage />
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/performance/mg-fuel-savings" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <MGFuelSavingsPage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/performance/vehicle-performance" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <VehiclePerformancePage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="/performance/driver-performance" element={
                        <ProtectedRoute>
                          <ProtectedLayout>
                            <Suspense fallback={<PageLoading />}>
                              <DriverPerformancePage />
                            </Suspense>
                          </ProtectedLayout>
                        </ProtectedRoute>
                      } />
                      <Route path="*" element={
                        <Suspense fallback={<PageLoading />}>
                          <NotFound />
                        </Suspense>
                      } />
                    </Routes>
                  </BrowserRouter>
                </AuthProvider>
              </CRMProvider>
            </EnumProvider>
          </AppSettingsProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
