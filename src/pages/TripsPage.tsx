import React, { useState, useRef } from 'react';
import TripsList from '@/components/trips/TripsList';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import TripForm from '@/components/trips/TripForm';
import { addDays } from 'date-fns';

const TripsPage: React.FC = () => {
  const [tripToEdit, setTripToEdit] = useState<any | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const tripsListRef = useRef<{ refresh: () => void }>(null);

  const handleEditTrip = (trip: any) => {
    setTripToEdit(trip);
    setEditOpen(true);
  };
  const handleCloseEdit = () => {
    setEditOpen(false);
    setTripToEdit(null);
  };
  const handleEditSuccess = () => {
    // Refresh data without resetting filters
    tripsListRef.current?.refresh();
    handleCloseEdit();
  };

  // Add Trip handler
  const handleAddTrip = () => {
    setTripToEdit(null);
    setEditOpen(true);
  };

  // Calculate last 7 days date range
  const today = new Date();
  const from = addDays(today, -7);
  const defaultDateRange = { from, to: today };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">Trips</h1>
        <button
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2 rounded-md shadow transition-colors"
          onClick={handleAddTrip}
        >
          + Add Trip
        </button>
      </div>
      <TripsList 
        ref={tripsListRef}
        onEditTrip={handleEditTrip}
        showStatusFilter={true}
        defaultDateRange={defaultDateRange}
      />
      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent className="w-full sm:max-w-xl p-0 flex flex-col">
          <TripForm 
            tripToEdit={tripToEdit}
            onCancel={handleCloseEdit}
            onSuccess={handleEditSuccess}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
};


export default TripsPage;