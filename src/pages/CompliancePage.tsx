import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import PageLayout from '@/components/layout/PageLayout';
import KPICards from '@/components/compliance/KPI_Cards';
import DocumentTable from '@/components/compliance/DocumentTable';
import DocumentForm from '@/components/compliance/DocumentForm';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { Database } from '@/integrations/supabase/types';

// Helper function to format document type names consistently
const formatDocumentType = (docType: string) => {
  return docType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
};

type VehicleDocument = Database['public']['Tables']['vehicle_documents']['Row'] & {
  document_type_details?: { name: string; is_renewable: boolean } | null;
  vehicle?: { vehicle_number: string } | null;
};

type DocumentType = Database['public']['Tables']['document_types']['Row'];

const CompliancePage: React.FC = () => {
  const { toast } = useToast();
  const [selectedDocument, setSelectedDocument] = useState<VehicleDocument | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isRenewing, setIsRenewing] = useState(false);
  const [expiryFilter, setExpiryFilter] = useState('all');
  const [filteredTableData, setFilteredTableData] = useState<{ vehicles: any[], documents: VehicleDocument[] }>({ vehicles: [], documents: [] });

  // Fetch documents with related data using RPC function
  const { data: documents = [], isLoading: documentsLoading, refetch: refetchDocuments, error: documentsError } = useQuery({
    queryKey: ['vehicle-documents'],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.rpc('get_vehicle_documents');

        if (error) {
          const errorMsg = `Error fetching documents: ${error.message || JSON.stringify(error)}`;
          console.error(errorMsg);
          throw new Error(errorMsg);
        }

        return data as VehicleDocument[];
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : `Failed to fetch documents: ${JSON.stringify(error)}`;
        console.error(errorMsg);
        throw new Error(errorMsg);
      }
    },
    retry: 3,
    retryDelay: 1000,
  });

  // Handle filtered data from table
  const handleFilteredDataChange = useCallback((data: { vehicles: any[], documents: VehicleDocument[] }) => {
    setFilteredTableData(data);
  }, []);

  // Helper function to calculate days until expiry (same logic as table)
  const getDaysUntilExpiry = (expiryDate?: string | null) => {
    if (!expiryDate) return Infinity;
    const d = new Date(expiryDate);
    if (isNaN(d.getTime())) return Infinity;
    const now = new Date();
    const ms = d.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return Math.ceil(ms / (1000 * 60 * 60 * 24));
  };

  // Helper function to get document status (same as vehicle details page)
  const getDocumentStatus = (doc: VehicleDocument) => {
    const days = getDaysUntilExpiry(doc.expiry_date);

    // No expiry date -> consider Active
    if (days === null || days === Infinity) {
      return 'Active';
    }

    // expired (days < 0) -> Expired
    if (days < 0) {
      return 'Expired';
    }

    // expiring within next 7 days (0 to 7 days) -> Expiring Soon
    if (days >= 0 && days <= 7) {
      return 'Expiring Soon';
    }

    // expiring within next 30 days but more than 7 days -> Expiring (Yellow)
    if (days > 7 && days <= 30) {
      return 'Expiring';
    }

    // otherwise Active (more than 30 days)
    return 'Active';
  };

  // Calculate KPIs based on filtered table data using document statuses
  const kpis = useMemo(() => {
    const { vehicles: filteredVehicles } = filteredTableData;

    if (!filteredVehicles || filteredVehicles.length === 0) {
      // If no filtered data yet, calculate from all documents
      if (!documents || documents.length === 0) {
        return {
          fleetCompliancePercentage: 100,
          expiringDocsCount: 0,
          expiredDocsCount: 0,
          renewalCosts: 0
        };
      }

      // Get latest documents for each vehicle/document type combination
      const activeDocuments = new Map<string, VehicleDocument>();
      documents.forEach(doc => {
        if (doc.vehicle_number && doc.document_type) {
          const key = `${doc.vehicle_number}-${doc.document_type}`;
          const existing = activeDocuments.get(key);
          if (!existing || (doc.issue_date && existing.issue_date && new Date(doc.issue_date) > new Date(existing.issue_date))) {
            activeDocuments.set(key, doc);
          }
        }
      });

      const activeDocsArray = Array.from(activeDocuments.values());

      // Calculate using document statuses and cell colors
      let greenCells = 0; // Active documents (>30 days)
      let yellowCells = 0; // Expiring documents (8-30 days) + Expiring Soon (0-7 days)
      let redCells = 0; // Expired documents (<0 days)
      let remainingFilledCells = 0; // Documents with no expiry date or other statuses
      let renewalCosts = 0;

      activeDocsArray.forEach(doc => {
        const status = getDocumentStatus(doc);

        switch (status) {
          case 'Active':
            greenCells++;
            break;
          case 'Expiring Soon':
            yellowCells++; // Expiring Soon is also yellow
            if (doc.renewal_cost) renewalCosts += doc.renewal_cost;
            break;
          case 'Expiring':
            yellowCells++; // Expiring is yellow
            if (doc.renewal_cost) renewalCosts += doc.renewal_cost;
            break;
          case 'Expired':
            redCells++;
            if (doc.renewal_cost) renewalCosts += doc.renewal_cost;
            break;
          default:
            remainingFilledCells++; // Any other status or no expiry date
            break;
        }
      });

      const totalFilledCells = greenCells + yellowCells + redCells + remainingFilledCells;
      // Fleet Compliance = (green + yellow) / (green + yellow + red + remaining filled cells) * 100
      const fleetCompliancePercentage = totalFilledCells > 0 ? ((greenCells + yellowCells) / totalFilledCells) * 100 : 100;

      return {
        fleetCompliancePercentage,
        expiringDocsCount: yellowCells - (activeDocsArray.filter(d => getDocumentStatus(d) === 'Expiring Soon').length), // Only Expiring (8-30 days), exclude Expiring Soon
        expiredDocsCount: redCells,
        renewalCosts
      };
    }

    // Calculate from filtered vehicles data using cell colors
    let greenCells = 0; // Active documents (>30 days)
    let yellowCells = 0; // Expiring documents (8-30 days) + Expiring Soon (0-7 days)
    let redCells = 0; // Expired documents (<0 days)
    let remainingFilledCells = 0; // Documents with no expiry date or other statuses
    let expiringOnlyCount = 0; // Only Expiring (8-30 days), for KPI display
    let renewalCosts = 0;

    // Count all document statuses in the filtered vehicles
    filteredVehicles.forEach(vehicle => {
      Object.values(vehicle.documents).forEach((doc: VehicleDocument) => {
        if (doc) {
          const status = getDocumentStatus(doc);

          switch (status) {
            case 'Active':
              greenCells++;
              break;
            case 'Expiring Soon':
              yellowCells++; // Expiring Soon is also yellow
              if (doc.renewal_cost) renewalCosts += doc.renewal_cost;
              break;
            case 'Expiring':
              yellowCells++; // Expiring is yellow
              expiringOnlyCount++; // Count for KPI display
              if (doc.renewal_cost) renewalCosts += doc.renewal_cost;
              break;
            case 'Expired':
              redCells++;
              if (doc.renewal_cost) renewalCosts += doc.renewal_cost;
              break;
            default:
              remainingFilledCells++; // Any other status or no expiry date
              break;
          }
        }
      });
    });

    const totalFilledCells = greenCells + yellowCells + redCells + remainingFilledCells;
    // Fleet Compliance = (green + yellow) / (green + yellow + red + remaining filled cells) * 100
    const fleetCompliancePercentage = totalFilledCells > 0 ? ((greenCells + yellowCells) / totalFilledCells) * 100 : 100;

    return {
      fleetCompliancePercentage,
      expiringDocsCount: expiringOnlyCount, // Only Expiring (8-30 days), exclude Expiring Soon
      expiredDocsCount: redCells,
      renewalCosts
    };
  }, [filteredTableData, documents]);

  const handleEditDocument = (document: VehicleDocument) => {
    setSelectedDocument(document);
    setIsRenewing(false);
    setIsFormOpen(true);
  };

  const handleRenewDocument = (document: VehicleDocument) => {
    setSelectedDocument(document);
    setIsRenewing(true);
    setIsFormOpen(true);
  };

  const handleViewDocument = (document: VehicleDocument) => {
    if (document.file_url) {
      window.open(document.file_url, '_blank');
    } else {
      toast({
        title: "Document Details",
        description: `${document.document_type ? formatDocumentType(document.document_type) : 'Unknown document'} for ${document.vehicle_number}${document.document_number ? ` (${document.document_number})` : ''}. No file uploaded.`,
        variant: "default"
      });
    }
  };

  const handleAddDocument = () => {
    setSelectedDocument(null);
    setIsRenewing(false);
    setIsFormOpen(true);
  };

  const handleFormSuccess = () => {
    setIsFormOpen(false);
    setSelectedDocument(null);
    setIsRenewing(false);
    refetchDocuments();
    toast({
      title: "Success",
      description: isRenewing ? "Document renewed successfully" :
        selectedDocument ? "Document updated successfully" : "Document added successfully"
    });
  };

  const handleFormClose = () => {
    setIsFormOpen(false);
    setSelectedDocument(null);
    setIsRenewing(false);
  };

  return (
    <PageLayout>
      <div className="space-y-6">
        {/* Header with Expiry Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Compliance Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              A fleet-wide overview of all vehicle compliance documents.
            </p>
          </div>

          {/* Expiry Filter Options */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">Show:</span>
            <Select value={expiryFilter} onValueChange={setExpiryFilter}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Documents</SelectItem>
                <SelectItem value="7">Expiring in next 7 days</SelectItem>
                <SelectItem value="30">Expiring in next 30 days</SelectItem>
                <SelectItem value="month">Expiring in this month</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* KPI Cards */}
        <KPICards kpis={kpis} expiryFilter={expiryFilter} />

        {/* Add Document Section */}
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold">Vehicle Documents</h2>
          <Button onClick={handleAddDocument} className="bg-blue-600 hover:bg-blue-700 text-white">
            <Plus className="h-4 w-4 mr-2" />
            Add Document
          </Button>
        </div>

        {/* Documents Table */}
        <DocumentTable
          documents={documents}
          onEditDocument={handleEditDocument}
          onRenewDocument={handleRenewDocument}
          onViewDocument={handleViewDocument}
          isLoading={documentsLoading}
          expiryFilter={expiryFilter}
          onFilteredDataChange={handleFilteredDataChange}
        />

        {/* Document Form Sidebar */}
        <Sheet open={isFormOpen} onOpenChange={setIsFormOpen}>
          <SheetContent side="right" className="w-full sm:max-w-3xl p-0 flex flex-col">
            <SheetHeader className="p-6 pb-4">
              <SheetTitle>
                {isRenewing ? 'Renew Document' :
                  selectedDocument ? 'Edit Document' : 'Add New Document'}
              </SheetTitle>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto">
              <DocumentForm
                document={selectedDocument}
                onClose={handleFormClose}
                onSuccess={handleFormSuccess}
                isRenewing={isRenewing}
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </PageLayout>
  );
};

export default CompliancePage;