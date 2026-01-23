
import React from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Vehicle } from './VehicleCard';

interface ColumnChooserProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  visibleColumns: Record<string, boolean>;
  setVisibleColumns: (columns: Record<string, boolean>) => void;
  allColumns: { key: keyof Vehicle | string; label: string }[];
}

const ColumnChooser: React.FC<ColumnChooserProps> = ({
  isOpen,
  onOpenChange,
  visibleColumns,
  setVisibleColumns,
  allColumns
}) => {
  
  const handleToggleColumn = (columnKey: string) => {
    setVisibleColumns({
      ...visibleColumns,
      [columnKey]: !visibleColumns[columnKey]
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Customize Columns</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 max-h-[60vh] overflow-y-auto">
          {allColumns.map(col => (
            <div key={col.key as string} className="flex items-center space-x-2">
              <Checkbox
                id={col.key as string}
                checked={!!visibleColumns[col.key as string]}
                onCheckedChange={() => handleToggleColumn(col.key as string)}
              />
              <label htmlFor={col.key as string} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                {col.label}
              </label>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ColumnChooser;
