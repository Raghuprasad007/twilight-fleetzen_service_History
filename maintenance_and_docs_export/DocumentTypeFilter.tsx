import React from "react";
import { Check } from "lucide-react";

const ALL_DOC_TYPES = [
  "REGISTRATION_CERTIFICATE",
  "STATE_TAX", 
  "INSURANCE",
  "AITP_AUTHORISATION",
  "AITP_PERMIT",
  "FITNESS_CERTIFICATE",
  "PUC",
  "CHASSIS_PURCHASE_INVOICE",
  "BODY_BUILDING_INVOICE",
  "NATIONAL_PERMIT",
  "ROUTE_PERMIT"
];

const DEFAULT_SELECTED = [
  "REGISTRATION_CERTIFICATE",
  "STATE_TAX",
  "INSURANCE",
  "AITP_PERMIT",
];

// Helper function to format document type names consistently
const formatDocumentType = (docType: string) => {
  return docType
    .toLowerCase()
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

interface DocumentTypeFilterProps {
  selected: string[];
  onChange: (selected: string[]) => void;
  className?: string;
}

export const DocumentTypeFilter: React.FC<DocumentTypeFilterProps> = ({ 
  selected, 
  onChange, 
  className 
}) => {
  const [open, setOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  const toggleDocType = (type: string) => {
    onChange(
      selected.includes(type) 
        ? selected.filter(t => t !== type) 
        : [...selected, type]
    );
  };

  const isAllSelected = selected.length === ALL_DOC_TYPES.length;
  const toggleSelectAll = () => {
    onChange(isAllSelected ? [] : ALL_DOC_TYPES.slice());
  };

  return (
    <div className={`relative w-56 ${className || ""}`} ref={dropdownRef}>
      <button
        type="button"
        className="w-full flex items-center justify-between h-10 px-3 py-2 bg-white border border-gray-200 rounded-md shadow-sm text-gray-700 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-blue-100"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="text-muted-foreground font-normal">Select Document Types</span>
        <svg
          className={`ml-2 h-5 w-5 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute z-10 mt-2 w-full bg-white border border-gray-200 rounded-md shadow-lg">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200">
            <button
              type="button"
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              onClick={toggleSelectAll}
            >
              {isAllSelected ? "Unselect all" : "Select all"}
            </button>
            <button 
              type="button" 
              className="text-sm text-gray-500 hover:text-gray-700" 
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>
          <ul className="py-1 max-h-64 overflow-y-auto" role="listbox">
            {ALL_DOC_TYPES.map((type) => (
              <li
                key={type}
                className={`flex items-center px-4 py-2 cursor-pointer text-sm text-gray-700 hover:bg-gray-100 ${
                  selected.includes(type) ? "bg-gray-50" : ""
                }`}
                onClick={() => toggleDocType(type)}
                role="option"
                aria-selected={selected.includes(type)}
              >
                {selected.includes(type) && (
                  <Check className="w-4 h-4 text-gray-600 mr-2" />
                )}
                {!selected.includes(type) && <span className="w-6" />}
                <span>{formatDocumentType(type)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export { ALL_DOC_TYPES, DEFAULT_SELECTED };
