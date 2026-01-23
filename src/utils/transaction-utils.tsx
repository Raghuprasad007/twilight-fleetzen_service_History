/**
 * Utility functions for handling transaction amounts and formatting
 */

/**
 * Gets the appropriate formatting data for transaction amounts
 * @param amount - The amount to format (can be positive or negative)
 * @param transactionType - The type of transaction (optional, for additional context)
 * @returns Object with formatting data
 */
export const getTransactionAmountFormat = (amount: number, transactionType?: string) => {
  const isNegative = amount < 0;
  const prefix = isNegative ? '' : '+'; // Don't add + for negative amounts
  const color = isNegative ? 'text-red-600' : 'text-green-600';
  
  return {
    displayText: `${prefix}₹${amount.toFixed(2)}`,
    colorClass: color,
    amount: amount,
    isNegative
  };
};

/**
 * Calculates the database storage amount based on transaction type
 * Negative amounts for deductions, positive for earnings/incentives
 * @param transactionType - Type of transaction
 * @param inputAmount - The positive amount entered by user
 * @returns The amount to be stored in database
 */
export const calculateStorageAmount = (transactionType: string, inputAmount: number): number => {
  const isDeduction = transactionType === 'Advance_Given' || transactionType === 'Penalty_Deduction';
  return isDeduction ? -Math.abs(inputAmount) : Math.abs(inputAmount);
};

/**
 * Gets transaction type badge color
 * @param transactionType - The transaction type
 * @returns CSS class string for badge coloring
 */
export const getTransactionTypeBadgeColor = (transactionType: string): string => {
  switch (transactionType) {
    case 'Batta_Earned':
    case 'Salary_Earned':
    case 'Added_Salary':
    case 'Incentive':
      return 'bg-green-100 text-green-800';
    case 'Advance_Given':
    case 'Penalty_Deduction':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

/**
 * Transaction type display names
 */
export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
  'Batta_Earned': 'Batta Earned',
  'Salary_Earned': 'Salary Earned', 
  'Added_Salary': 'Added Salary',
  'Incentive': 'Incentive',
  'Advance_Given': 'Advance Given',
  'Penalty_Deduction': 'Penalty Deduction',
};
