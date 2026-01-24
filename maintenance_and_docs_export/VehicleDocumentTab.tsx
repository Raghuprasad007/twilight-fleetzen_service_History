import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Eye, RotateCcw, AlertTriangle, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Database } from '@/integrations/supabase/types';

type VehicleDocument = Database['public']['Tables']['vehicle_documents']['Row'] & {
  document_type_details?: { name: string; is_renewable: boolean } | null;
};

interface VehicleDocumentsTabProps {
  documents: VehicleDocument[];
  vehicleNumber: string;
  onViewDocument: (document: VehicleDocument) => void;
  onRenewDocument: (document: VehicleDocument) => void;
  onAddDocument?: () => void;
  isLoading?: boolean;
}

// Helper function to format document type names consistently
const formatDocumentType = (docType: string) => {
  return docType
    .toLowerCase()
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const VehicleDocumentsTab: React.FC<VehicleDocumentsTabProps> = ({
  documents,
  vehicleNumber,
  onViewDocument,
  onRenewDocument,
  onAddDocument,
  isLoading = false
}) => {

  // Calculate days until expiry
  const getDaysUntilExpiry = (expiryDate: string | null) => {
    if (!expiryDate) return null;
    const today = new Date();
    const expiry = new Date(expiryDate);
    const diffTime = expiry.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  // Get the latest document for each renewable type
  const processedDocuments = useMemo(() => {
    const renewableMap = new Map<string, VehicleDocument>();
    const oneTimeDocuments: VehicleDocument[] = [];

    documents.forEach(doc => {
      if (doc.document_type_details?.is_renewable ?? true) {
        const existing = renewableMap.get(doc.document_type);
        if (!existing || (doc.issue_date && existing.issue_date && new Date(doc.issue_date) > new Date(existing.issue_date))) {
          renewableMap.set(doc.document_type, doc);
        }
      } else {
        oneTimeDocuments.push(doc);
      }
    });

    return {
      renewable: Array.from(renewableMap.values()),
      oneTime: oneTimeDocuments
    };
  }, [documents]);

  // Get status info for a document (Active, Expiring Soon, or Expired)
  const getDocumentStatus = (doc: VehicleDocument) => {
    const days = getDaysUntilExpiry(doc.expiry_date);

    // No expiry date -> consider Active
    if (days === null) {
      return { status: 'Active', color: 'text-green-600', badgeVariant: 'default' as const };
    }

    // expired (days < 0) -> Expired
    if (days < 0) {
      return { status: 'Expired', color: 'text-red-600', badgeVariant: 'destructive' as const };
    }

    // expiring within next 30 days (0 to 30 days) -> Expiring Soon
    if (days >= 0 && days < 30) {
      return { status: 'Expiring Soon', color: 'text-yellow-600', badgeVariant: 'secondary' as const };
    }

    // otherwise Active (more than 30 days)
    return { status: 'Active', color: 'text-green-600', badgeVariant: 'default' as const };
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatCurrency = (amount: number | null) => {
    if (!amount) return '-';
    return `₹${amount.toLocaleString()}`;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded mb-4 w-48"></div>
          <div className="h-64 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="text-sm text-muted-foreground mb-4">
        This simulates the "Compliance & Documents" tab on a vehicle's detail page.
      </div>

      {/* Renewable Documents */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Renewable Documents</h3>
          {onAddDocument && (
            <Button onClick={onAddDocument} className="bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="h-4 w-4 mr-2" />
              Add Document
            </Button>
          )}
        </div>

        <Card>
          <CardContent className="p-0">
            <Table className="border border-gray-200">
              <TableHeader>
                <TableRow className="bg-gray-50 border-b border-gray-200">
                  <TableHead className="font-semibold border-r border-gray-200 px-4 py-3">Document Type</TableHead>
                  <TableHead className="font-semibold border-r border-gray-200 px-4 py-3">Status</TableHead>
                  <TableHead className="font-semibold border-r border-gray-200 px-4 py-3">Expiry Date</TableHead>
                  <TableHead className="font-semibold border-r border-gray-200 px-4 py-3">Vendor</TableHead>
                  <TableHead className="font-semibold border-r border-gray-200 px-4 py-3">Cost</TableHead>
                  <TableHead className="font-semibold px-4 py-3">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {processedDocuments.renewable.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No renewable documents found
                    </TableCell>
                  </TableRow>
                ) : (
                  processedDocuments.renewable.map((doc) => {
                    const statusInfo = getDocumentStatus(doc);
                    return (
                      <TableRow key={doc.id} className="hover:bg-gray-50 border-b border-gray-200">
                        <TableCell className="font-medium border-r border-gray-200 px-4 py-3">
                          {formatDocumentType(doc.document_type)}
                        </TableCell>
                        <TableCell className="border-r border-gray-200 px-4 py-3">
                          <Badge variant={statusInfo.badgeVariant} className="text-xs">
                            {statusInfo.status}
                          </Badge>
                        </TableCell>
                        <TableCell className={cn("border-r border-gray-200 px-4 py-3", statusInfo.color)}>
                          {formatDate(doc.expiry_date)}
                        </TableCell>
                        <TableCell className="border-r border-gray-200 px-4 py-3">{doc.vendor_name || '-'}</TableCell>
                        <TableCell className="border-r border-gray-200 px-4 py-3">{formatCurrency(doc.renewal_cost)}</TableCell>
                        <TableCell className="px-4 py-3">
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onViewDocument(doc)}
                              className="text-xs"
                            >
                              View
                            </Button>
                            {(statusInfo.status === 'Expired' || statusInfo.status === 'Expiring Soon') && (
                              <Button
                                variant="default"
                                size="sm"
                                onClick={() => onRenewDocument(doc)}
                                className="text-xs bg-blue-600 hover:bg-blue-700"
                              >
                                Renew
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* One-Time Documents */}
      <div>
        <h3 className="text-lg font-semibold mb-4">One-Time Documents</h3>

        <Card>
          <CardContent className="p-0">
            <Table className="border border-gray-200">
              <TableHeader>
                <TableRow className="bg-gray-50 border-b border-gray-200">
                  <TableHead className="font-semibold border-r border-gray-200 px-4 py-3">Document Type</TableHead>
                  <TableHead className="font-semibold border-r border-gray-200 px-4 py-3">Issue Date</TableHead>
                  <TableHead className="font-semibold border-r border-gray-200 px-4 py-3">Vendor</TableHead>
                  <TableHead className="font-semibold border-r border-gray-200 px-4 py-3">Cost</TableHead>
                  <TableHead className="font-semibold px-4 py-3">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {processedDocuments.oneTime.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No one-time documents found
                    </TableCell>
                  </TableRow>
                ) : (
                  processedDocuments.oneTime.map((doc) => (
                    <TableRow key={doc.id} className="hover:bg-gray-50 border-b border-gray-200">
                      <TableCell className="font-medium border-r border-gray-200 px-4 py-3">
                        {formatDocumentType(doc.document_type)}
                      </TableCell>
                      <TableCell className="border-r border-gray-200 px-4 py-3">{formatDate(doc.issue_date)}</TableCell>
                      <TableCell className="border-r border-gray-200 px-4 py-3">{doc.vendor_name || '-'}</TableCell>
                      <TableCell className="border-r border-gray-200 px-4 py-3">{formatCurrency(doc.renewal_cost)}</TableCell>
                      <TableCell className="px-4 py-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onViewDocument(doc)}
                          className="text-xs"
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Empty State */}
      {processedDocuments.renewable.length === 0 && processedDocuments.oneTime.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <div className="text-muted-foreground">
              <AlertTriangle className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-semibold mb-2">No Documents Found</h3>
              <p className="text-sm">
                No compliance documents are currently registered for vehicle {vehicleNumber}.
                <br />
                Please add the required documents to ensure compliance.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default VehicleDocumentsTab;
