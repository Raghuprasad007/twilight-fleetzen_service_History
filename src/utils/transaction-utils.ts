// Utility functions for transaction formatting and calculations

export interface TransactionAmountFormat {
  prefix: string;
  color: string;
  displayText: string;
  colorClass: string;
}

export const getTransactionAmountFormat = (amount: number, type: string): TransactionAmountFormat => {
  let prefix = '';
  let color = '';
  
  if (type === 'Incentive') {
    prefix = '+₹';
    color = 'text-green-600';
  } else if (['Advance_Given', 'Penalty_Deduction'].includes(type)) {
    prefix = '-₹';
    color = 'text-red-600';
  } else {
    prefix = '₹';
    color = 'text-blue-600';
  }
  
  return {
    prefix,
    color,
    displayText: `${prefix}${Math.abs(amount).toFixed(2)}`,
    colorClass: `font-medium ${color}`
  };
};

export const calculateStorageAmount = (amount: number, type: string): number => {
  // Store incentives as positive values
  if (type === 'Incentive') {
    return Math.abs(amount);
  }
  
  // Store advance_given and penalty_deduction as negative values
  if (['Advance_Given', 'Penalty_Deduction'].includes(type)) {
    return -Math.abs(amount);
  }
  
  // Default: store as entered
  return amount;
};

export const getTransactionTypeBadgeColor = (type: string): string => {
  switch (type) {
    case 'Incentive':
      return 'bg-green-100 text-green-800';
    case 'Advance_Given':
      return 'bg-orange-100 text-orange-800';
    case 'Penalty_Deduction':
      return 'bg-red-100 text-red-800';
    case 'Batta_Earned':
      return 'bg-blue-100 text-blue-800';
    case 'Salary_Earned':
    case 'Added_Salary':
      return 'bg-purple-100 text-purple-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};
