import React from "react";
import { Check } from "lucide-react";

const STATUS_OPTIONS = [
  "All Statuses",
  "Scheduled",
  "In-Progress",
  "Completed",
  "Cancelled",
  "Breakdown",
] as const;

type TripStatus = typeof STATUS_OPTIONS[number];

interface TripStatusFilterProps {
  value: TripStatus;
  onChange: (status: TripStatus) => void;
  className?: string;
}

export const TripStatusFilter: React.FC<TripStatusFilterProps> = ({ value, onChange, className }) => {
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

  return (
    <div className={`relative w-56 ${className || ""}`} ref={dropdownRef}>
      <button
        type="button"
        className="w-full flex items-center justify-between h-10 px-3 py-2 bg-white border border-gray-200 rounded-md shadow-sm text-gray-700 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-blue-100"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {value === 'All Statuses' ? (
          <span className="text-muted-foreground font-normal">Select a filter</span>
        ) : (
          <span>{value}</span>
        )}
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
          <ul className="py-1" role="listbox">
            {STATUS_OPTIONS.map((status) => (
              <li
                key={status}
                className={`flex items-center px-4 py-2 cursor-pointer text-sm text-gray-700 hover:bg-gray-100 ${
                  value === status ? "bg-blue-50 text-blue-700" : ""
                }`}
                onClick={() => {
                  onChange(status);
                  setOpen(false);
                }}
                role="option"
                aria-selected={value === status}
              >
                {value === status && (
                  <Check className="w-4 h-4 text-blue-600 mr-2" />
                )}
                {! (value === status) && <span className="w-6" />} {/* for alignment */}
                <span>{status}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export type { TripStatus }; 