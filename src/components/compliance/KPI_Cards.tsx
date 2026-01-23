import React from 'react';
import { Card, CardContent } from '@/components/ui/card';

interface ComplianceKPIs {
  fleetCompliancePercentage: number;
  expiringDocsCount: number;
  expiredDocsCount: number;
  renewalCosts: number;
}

interface KPICardsProps {
  kpis: ComplianceKPIs;
  expiryFilter: string;
}

const KPICards: React.FC<KPICardsProps> = ({
  kpis,
  expiryFilter
}) => {
  const {
    fleetCompliancePercentage,
    expiringDocsCount,
    expiredDocsCount,
    renewalCosts
  } = kpis;

  // Get dynamic label for expiring documents based on filter
  const getExpiringLabel = () => {
    switch (expiryFilter) {
      case '7':
        return 'Expiring in 7 Days';
      case '30':
        return 'Expiring in 30 Days';
      case 'month':
        return 'Expiring This Month';
      case 'all':
      default:
        return 'Expiring in 30 Days';
    }
  };

  // Get dynamic label for costs based on filter
  const getCostsLabel = () => {
    switch (expiryFilter) {
      case '7':
        return 'Renewal Costs (7 Days)';
      case '30':
        return 'Renewal Costs (30 Days)';
      case 'month':
        return 'Renewal Costs (This Month)';
      case 'all':
      default:
        return 'Renewal Costs (30 Days)';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {/* Fleet Compliance */}
      <Card className="bg-white">
        <CardContent className="p-6">
          <div className="space-y-2">
            <p className="text-sm text-gray-600">Fleet Compliance</p>
            <p className="text-2xl font-bold text-green-600">{Math.round(fleetCompliancePercentage)}%</p>
          </div>
        </CardContent>
      </Card>

      {/* Expiring Documents */}
      <Card className="bg-white">
        <CardContent className="p-6">
          <div className="space-y-2">
            <p className="text-sm text-gray-600">{getExpiringLabel()}</p>
            <p className="text-2xl font-bold text-orange-500">{expiringDocsCount}</p>
          </div>
        </CardContent>
      </Card>

      {/* Expired Documents */}
      <Card className="bg-white">
        <CardContent className="p-6">
          <div className="space-y-2">
            <p className="text-sm text-gray-600">Expired Documents</p>
            <p className="text-2xl font-bold text-red-500">{expiredDocsCount}</p>
          </div>
        </CardContent>
      </Card>

      {/* Renewal Costs */}
      <Card className="bg-white">
        <CardContent className="p-6">
          <div className="space-y-2">
            <p className="text-sm text-gray-600">{getCostsLabel()}</p>
            <p className="text-2xl font-bold text-gray-900">₹{renewalCosts.toLocaleString()}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default KPICards;
