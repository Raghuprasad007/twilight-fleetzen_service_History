import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DocumentTypeFilter, DEFAULT_SELECTED, ALL_DOC_TYPES } from '@/components/compliance/DocumentTypeFilter';
import { Search, Filter } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Database } from '@/integrations/supabase/types';

type VehicleDocument = {
  id?: string;
  vehicle_number?: string;
  document_type?: string;
  document_number?: string;
  vendor_name?: string;
  renewal_cost?: number | null;
  issue_date?: string | null;
  expiry_date?: string | null;
  status?: string | null;
  file_url?: string | null;
  remarks?: string | null;
  document_type_details?: { name: string; is_renewable: boolean } | null;
  vehicle?: { vehicle_number: string } | null;
};

interface DocumentTableProps {
  documents: VehicleDocument[];
  onEditDocument?: (doc: VehicleDocument) => void;
  onRenewDocument?: (doc: VehicleDocument) => void;
  onViewDocument?: (doc: VehicleDocument) => void;
  isLoading?: boolean;
  expiryFilter?: string;
  onFilteredDataChange?: (filteredData: { vehicles: any[], documents: VehicleDocument[] }) => void;
}

// Helper function to format document type names consistently
const formatDocumentType = (docType: string) => {
  return docType
    .toLowerCase()
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const parseDate = (s?: string | null) => {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

const daysUntil = (d?: Date | null) => {
  if (!d) return Infinity;
  const now = new Date();
  const ms = d.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
};

const DocumentTable: React.FC<DocumentTableProps> = ({
  documents,
  onEditDocument,
  onRenewDocument,
  onViewDocument,
  isLoading = false,
  expiryFilter = "all",
  onFilteredDataChange,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState<string>("all");
  const [selectedDocTypes, setSelectedDocTypes] = useState<string[]>(DEFAULT_SELECTED.slice());

  const uniqueVehicles = useMemo(() => {
    const set = new Set<string>(
      documents.map((d) => d.vehicle_number || "").filter(Boolean)
    );
    return Array.from(set).sort();
  }, [documents]);

  // Get unique vehicles with their latest documents for each type
  const vehicles = useMemo(() => {
    if (!documents || documents.length === 0) return [];

    const vehicleMap = new Map<string, { vehicle_number: string; documents: Record<string, VehicleDocument> }>();

    documents.forEach(doc => {
      if (doc.vehicle_number) {
        if (!vehicleMap.has(doc.vehicle_number)) {
          vehicleMap.set(doc.vehicle_number, {
            vehicle_number: doc.vehicle_number,
            documents: {}
          });
        }

        const vehicle = vehicleMap.get(doc.vehicle_number);
        if (vehicle && doc.document_type) {
          // Keep the latest document for each type (by issue_date)
          const existing = vehicle.documents[doc.document_type];
          if (!existing || (doc.issue_date && existing.issue_date && new Date(doc.issue_date) > new Date(existing.issue_date))) {
            vehicle.documents[doc.document_type] = doc;
          }
        }
      }
    });

    return Array.from(vehicleMap.values()).sort((a, b) =>
      a.vehicle_number.localeCompare(b.vehicle_number)
    );
  }, [documents]);

  // Filter vehicles based on search, selection, and expiry filter
  const filteredVehicles = useMemo(() => {
    let filtered = vehicles;

    // Search filter
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(vehicle =>
        vehicle.vehicle_number.toLowerCase().includes(searchLower)
      );
    }

    // Vehicle filter
    if (selectedVehicle !== "all") {
      filtered = filtered.filter(vehicle => vehicle.vehicle_number === selectedVehicle);
    }

    // Expiry filter - fixed logic to properly filter based on document expiry status
    if (expiryFilter !== "all") {
      const today = new Date();
      const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

      filtered = filtered.filter(vehicle => {
        // Check if any document in this vehicle matches the filter criteria
        return Object.values(vehicle.documents).some((doc: VehicleDocument) => {
          if (!doc?.expiry_date) {
            return false;
          }

          const expiryDate = new Date(doc.expiry_date);
          const days = daysUntil(parseDate(doc.expiry_date));

          switch (expiryFilter) {
            case "7":
              // Documents expiring in next 7 days (1 to 7 days from today, exclude expired)
              return days > 0 && days <= 7;
            case "30":
              // Documents expiring in next 30 days (1 to 30 days from today, exclude expired)
              return days > 0 && days <= 30;
            case "month":
              // Documents expiring in current month and not expired yet
              const currentMonth = today.getMonth();
              const currentYear = today.getFullYear();
              return expiryDate.getMonth() === currentMonth &&
                expiryDate.getFullYear() === currentYear &&
                expiryDate > todayStart; // Exclude today and expired
            default:
              return false;
          }
        });
      });
    }
    // When expiryFilter is "all", we don't apply any filtering - show all vehicles

    return filtered;
  }, [vehicles, searchTerm, selectedVehicle, expiryFilter]);

  // Get document types to show based on filter
  const docTypesToShow = useMemo(() => {
    // If nothing is selected, show all document types
    return selectedDocTypes && selectedDocTypes.length > 0 ? selectedDocTypes : ALL_DOC_TYPES;
  }, [selectedDocTypes]);

  // Extract all documents from filtered vehicles
  const filteredDocuments = useMemo(() => {
    const docs: VehicleDocument[] = [];
    filteredVehicles.forEach(vehicle => {
      Object.values(vehicle.documents).forEach(doc => {
        if (doc) docs.push(doc);
      });
    });
    return docs;
  }, [filteredVehicles]);

  // Notify parent component of filtered data for KPI calculations
  React.useEffect(() => {
    if (onFilteredDataChange) {
      onFilteredDataChange({
        vehicles: filteredVehicles,
        documents: filteredDocuments
      });
    }
  }, [filteredVehicles, filteredDocuments, onFilteredDataChange]);

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "-";
    try {
      return new Date(dateStr).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  // Simplified 3-color system: Green (>30 days), Yellow (0-30 days), Red (expired)
  const getCellColor = (doc?: VehicleDocument) => {
    if (!doc || !doc.expiry_date) return "text-gray-600"; // No expiry date

    const days = daysUntil(parseDate(doc.expiry_date));
    if (days < 0) return "text-red-700 bg-red-50 font-medium"; // Expired - Red
    if (days <= 30) return "text-yellow-700 bg-yellow-50 font-medium"; // Expiring within 30 days - Yellow
    return "text-green-700 bg-green-50 font-medium"; // Active (>30 days) - Green
  };

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedVehicle("all");
    setSelectedDocTypes(ALL_DOC_TYPES.slice());
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <CardTitle className="text-lg font-bold">Vehicle Documents</CardTitle>

            <div className="flex flex-wrap gap-2">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search vehicles..."
                  className="pl-10 w-64"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {/* Document Type Filter - using new component that matches trips style */}
              <DocumentTypeFilter
                selected={selectedDocTypes}
                onChange={setSelectedDocTypes}
                className="w-56"
              />

              {/* Vehicle Filter */}
              <Select value={selectedVehicle} onValueChange={setSelectedVehicle}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="All Vehicles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Vehicles</SelectItem>
                  {uniqueVehicles.map((vehicle) => (
                    <SelectItem key={vehicle} value={vehicle}>
                      {vehicle}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button variant="outline" size="sm" onClick={clearFilters}>
                <Filter className="h-4 w-4 mr-1" />
                Clear
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Document Table with Bold Column Separators */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table className="border-2 border-gray-300">
              <TableHeader>
                <TableRow className="bg-gray-50 border-b-2 border-gray-300">
                  <TableHead className="font-semibold border-r-2 border-gray-300 px-4 py-3">Vehicle No.</TableHead>
                  {docTypesToShow.map((docType, index) => (
                    <TableHead
                      key={docType}
                      className={cn(
                        "font-semibold text-center px-2 py-3",
                        index < docTypesToShow.length - 1 ? "border-r-2 border-gray-300" : ""
                      )}
                      colSpan={2}
                    >
                      {formatDocumentType(docType)}
                    </TableHead>
                  ))}
                </TableRow>
                <TableRow className="bg-gray-100 border-b-2 border-gray-300">
                  <TableHead className="border-r-2 border-gray-300"></TableHead>
                  {docTypesToShow.flatMap((docType, docIndex) => [
                    <TableHead
                      key={`${docType}-from`}
                      className="text-sm font-medium border-r border-gray-200 px-2 py-2"
                    >
                      Valid From
                    </TableHead>,
                    <TableHead
                      key={`${docType}-to`}
                      className={cn(
                        "text-sm font-medium px-2 py-2",
                        docIndex < docTypesToShow.length - 1 ? "border-r-2 border-gray-300" : ""
                      )}
                    >
                      Valid To
                    </TableHead>
                  ])}
                </TableRow>
              </TableHeader>

              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={1 + (docTypesToShow.length * 2)} className="text-center py-8">
                      Loading documents...
                    </TableCell>
                  </TableRow>
                ) : filteredVehicles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={1 + (docTypesToShow.length * 2)} className="text-center py-8">
                      No vehicles found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredVehicles.map((vehicle) => (
                    <TableRow
                      key={vehicle.vehicle_number}
                      className="hover:bg-gray-50 border-b border-gray-200"
                    >
                      <TableCell className="font-medium border-r-2 border-gray-300 px-4 py-3">
                        <Link
                          to={`/vehicles/${vehicle.vehicle_number}?tab=documents`}
                          className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
                        >
                          {vehicle.vehicle_number}
                        </Link>
                      </TableCell>

                      {docTypesToShow.flatMap((docType, docIndex) => {
                        const doc = vehicle.documents[docType];
                        const cellColor = getCellColor(doc);

                        return [
                          <TableCell
                            key={`${vehicle.vehicle_number}-${docType}-from`}
                            className={cn("p-2 border-r border-gray-200 text-center", cellColor)}
                          >
                            {formatDate(doc?.issue_date)}
                          </TableCell>,
                          <TableCell
                            key={`${vehicle.vehicle_number}-${docType}-to`}
                            className={cn(
                              "p-2 text-center",
                              cellColor,
                              docIndex < docTypesToShow.length - 1 ? "border-r-2 border-gray-300" : ""
                            )}
                          >
                            {formatDate(doc?.expiry_date)}
                          </TableCell>
                        ];
                      })}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default DocumentTable;
