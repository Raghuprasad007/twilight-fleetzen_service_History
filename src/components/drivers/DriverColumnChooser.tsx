
import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface ColumnChooserProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  visibleColumns: Record<string, boolean>;
  setVisibleColumns: (visible: Record<string, boolean>) => void;
  allColumns: { key: string; label: string }[];
}

const DriverColumnChooser: React.FC<ColumnChooserProps> = ({ 
  isOpen, 
  onOpenChange, 
  visibleColumns, 
  setVisibleColumns, 
  allColumns 
}) => {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Customize Trip Columns</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 py-4 max-h-[60vh] overflow-y-auto">
          {allColumns.map(column => (
            <div key={column.key} className="flex items-center space-x-2">
              <Checkbox
                id={`col-${column.key}`}
                checked={!!visibleColumns[column.key]}
                onCheckedChange={checked =>
                  setVisibleColumns({
                    ...visibleColumns,
                    [column.key]: !!checked,
                  })
                }
              />
              <Label htmlFor={`col-${column.key}`} className="text-sm font-medium leading-none">
                {column.label}
              </Label>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DriverColumnChooser;
