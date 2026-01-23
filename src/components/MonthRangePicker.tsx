import React, { useEffect, useState } from 'react';
import { DateRange } from 'react-day-picker';
import { startOfMonth, endOfMonth, isSameMonth, isSameYear, format } from 'date-fns';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';

interface MonthRangePickerProps {
    date: DateRange | undefined;
    setDate: (date: DateRange | undefined) => void;
    className?: string;
}

export function MonthRangePicker({ date, setDate, className }: MonthRangePickerProps) {
    const [selectedMonth, setSelectedMonth] = useState<string>('custom');

    // List of months for the dropdown
    const months = [
        { value: '0', label: 'January' },
        { value: '1', label: 'February' },
        { value: '2', label: 'March' },
        { value: '3', label: 'April' },
        { value: '4', label: 'May' },
        { value: '5', label: 'June' },
        { value: '6', label: 'July' },
        { value: '7', label: 'August' },
        { value: '8', label: 'September' },
        { value: '9', label: 'October' },
        { value: '10', label: 'November' },
        { value: '11', label: 'December' },
    ];

    // Sync Dropdown with external Date changes
    useEffect(() => {
        if (date?.from && date?.to) {
            // Check if both dates fall within the same month and year
            if (isSameMonth(date.from, date.to) && isSameYear(date.from, date.to)) {
                const monthIndex = date.from.getMonth().toString();
                setSelectedMonth(monthIndex);
            } else {
                setSelectedMonth('custom');
            }
        } else {
            setSelectedMonth('custom');
        }
    }, [date]);

    const handleMonthChange = (value: string) => {
        setSelectedMonth(value);
        if (value === 'custom') {
            return;
        }

        const monthIndex = parseInt(value, 10);
        // Use the year from the current selection if valid, else current year
        const currentYear = date?.from?.getFullYear() || new Date().getFullYear();

        const newStart = startOfMonth(new Date(currentYear, monthIndex));
        const newEnd = endOfMonth(new Date(currentYear, monthIndex));

        setDate({ from: newStart, to: newEnd });
    };

    return (
        <div className={`flex items-center gap-2 ${className}`}>
            <Select value={selectedMonth} onValueChange={handleMonthChange}>
                <SelectTrigger className="w-[180px] bg-white">
                    <SelectValue placeholder="Select Month" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="custom">Select</SelectItem>
                    {months.map((month) => (
                        <SelectItem key={month.value} value={month.value}>
                            {month.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <DatePickerWithRange
                date={date}
                setDate={setDate}
                className="w-full"
            />
        </div>
    );
}
