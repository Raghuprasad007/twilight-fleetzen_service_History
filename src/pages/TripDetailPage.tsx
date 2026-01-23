
import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
// aaa
const TripDetailPage = () => {
  const { trip_id } = useParams<{ trip_id: string }>();

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-4">
        <Button asChild variant="outline" size="sm">
          <Link to="/trips">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Trips
          </Link>
        </Button>
      </div>
      <div className="bg-background border rounded-lg p-6">
        <h1 className="text-2xl sm:text-3xl font-bold">Trip Details</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Showing details for trip: <span className="font-mono bg-muted px-2 py-1 rounded text-foreground">{trip_id}</span>
        </p>
        <p className="mt-4 text-muted-foreground">
          This is a placeholder page. More details about the trip will be displayed here.
        </p>
      </div>
    </div>
  );
};

export default TripDetailPage;
