import * as React from "react"
import { format, parse } from "date-fns"
import { enUS } from "date-fns/locale"
import { Calendar as CalendarIcon, Clock } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface DateTimePickerProps {
  date: Date | undefined;
  setDate: (date: Date | undefined) => void;
  className?: string;
  placeholderText?: string;
  timeFormat?: "12h" | "24h";
  showSeconds?: boolean; // For precise timing like fuel entries
}

export function DateTimePicker({
  date,
  setDate,
  className,
  placeholderText = "Select date and time",
  timeFormat = "24h",
  showSeconds = false,
}: DateTimePickerProps) {
  const [isEditing, setIsEditing] = React.useState(false)
  const [inputValue, setInputValue] = React.useState(
    date ? (showSeconds ? format(date, "dd/MM/yyyy HH:mm:ss") : format(date, "dd/MM/yyyy HH:mm")) : ""
  )
  const [currentYear, setCurrentYear] = React.useState(date ? date.getFullYear() : new Date().getFullYear())
  const [currentMonth, setCurrentMonth] = React.useState(date ? date.getMonth() : new Date().getMonth())
  
  // Time state
  const [selectedHour, setSelectedHour] = React.useState(date ? date.getHours() : new Date().getHours())
  const [selectedMinute, setSelectedMinute] = React.useState(date ? date.getMinutes() : new Date().getMinutes())
  const [selectedSecond, setSelectedSecond] = React.useState(date ? date.getSeconds() : 0)
  const [isAM, setIsAM] = React.useState(date ? date.getHours() < 12 : new Date().getHours() < 12)

  // Sync input field when date changes
  React.useEffect(() => {
    if (date) {
      const formatString = showSeconds ? "dd/MM/yyyy HH:mm:ss" : "dd/MM/yyyy HH:mm"
      setInputValue(format(date, formatString))
      setCurrentYear(date.getFullYear())
      setCurrentMonth(date.getMonth())
      setSelectedHour(date.getHours())
      setSelectedMinute(date.getMinutes())
      setSelectedSecond(date.getSeconds())
      setIsAM(date.getHours() < 12)
    }
  }, [date, showSeconds])

  // Handle manual typing in the button
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value)
  }

  // On blur (or Enter), try to parse typed date and time
  const handleInputBlur = () => {
    let parsedDate: Date | undefined;
    let parsedTime = { hour: new Date().getHours(), minute: new Date().getMinutes(), second: 0 }

    // Parse date and time: dd/MM/yyyy HH:mm:ss or dd/MM/yyyy HH:mm
    if (/^\d{2}\/\d{2}\/\d{4}\s\d{2}:\d{2}(:\d{2})?$/.test(inputValue)) {
      const [datePart, timePart] = inputValue.split(' ')
      parsedDate = parse(datePart, "dd/MM/yyyy", new Date())
      const timeParts = timePart.split(':').map(Number)
      parsedTime = { 
        hour: timeParts[0], 
        minute: timeParts[1], 
        second: timeParts[2] || 0 
      }
    }
    // Parse date and time: ddMMyyyyHHmmss or ddMMyyyyHHmm
    else if (/^\d{12,14}$/.test(inputValue)) {
      const day = inputValue.slice(0, 2)
      const month = inputValue.slice(2, 4)
      const year = inputValue.slice(4, 8)
      const hour = inputValue.slice(8, 10)
      const minute = inputValue.slice(10, 12)
      const second = inputValue.slice(12, 14) || "00"
      const formatted = `${day}/${month}/${year} ${hour}:${minute}:${second}`
      parsedDate = parse(formatted, "dd/MM/yyyy HH:mm:ss", new Date())
      parsedTime = { 
        hour: parseInt(hour), 
        minute: parseInt(minute), 
        second: parseInt(second) 
      }
    }

    if (parsedDate && !isNaN(parsedDate.getTime())) {
      const year = parsedDate.getFullYear()
      const month = parsedDate.getMonth()
      const day = parsedDate.getDate()
      const localDate = new Date(year, month, day, parsedTime.hour, parsedTime.minute, parsedTime.second, 0)
      setDate(localDate)
      const formatString = showSeconds ? "dd/MM/yyyy HH:mm:ss" : "dd/MM/yyyy HH:mm"
      setInputValue(format(localDate, formatString))
    } else {
      setInputValue("")
    }
    setIsEditing(false)
  }

  // Handle calendar selection
  const handleDateSelect = (selectedDay: Date | undefined) => {
    if (selectedDay) {
      const year = selectedDay.getFullYear()
      const month = selectedDay.getMonth()
      const day = selectedDay.getDate()
      const localDate = new Date(year, month, day, selectedHour, selectedMinute, selectedSecond, 0)
      setDate(localDate)
    } else {
      setDate(undefined)
    }
  }

  // Handle time change
  const handleTimeChange = (type: 'hour' | 'minute' | 'second', value: number) => {
    if (type === 'hour') {
      let newHour = value
      if (timeFormat === "12h") {
        newHour = isAM ? (value === 12 ? 0 : value) : (value === 12 ? 12 : value + 12)
      }
      setSelectedHour(newHour)
    } else if (type === 'minute') {
      setSelectedMinute(value)
    } else {
      setSelectedSecond(value)
    }

    // Update the date with new time
    if (date) {
      const newDate = new Date(date)
      if (type === 'hour') {
        let newHour = value
        if (timeFormat === "12h") {
          newHour = isAM ? (value === 12 ? 0 : value) : (value === 12 ? 12 : value + 12)
        }
        newDate.setHours(newHour)
      } else if (type === 'minute') {
        newDate.setMinutes(value)
      } else {
        newDate.setSeconds(value)
      }
      setDate(newDate)
    }
  }

  // Handle AM/PM toggle
  const handleAMPMToggle = (isAMValue: boolean) => {
    setIsAM(isAMValue)
    if (date) {
      const newDate = new Date(date)
      let currentHour = selectedHour
      if (timeFormat === "12h") {
        if (isAMValue) {
          currentHour = currentHour >= 12 ? currentHour - 12 : currentHour
        } else {
          currentHour = currentHour < 12 ? currentHour + 12 : currentHour
        }
      }
      newDate.setHours(currentHour)
      setDate(newDate)
    }
  }

  // Handle year change
  const handleYearChange = (year: string) => {
    const newYear = parseInt(year)
    setCurrentYear(newYear)
    if (date) {
      const newDate = new Date(date)
      newDate.setFullYear(newYear)
      setDate(newDate)
    }
  }

  // Handle month change
  const handleMonthChange = (month: string) => {
    const newMonth = parseInt(month)
    setCurrentMonth(newMonth)
    if (date) {
      const newDate = new Date(date)
      newDate.setMonth(newMonth)
      setDate(newDate)
    }
  }

  // Generate time options
  const hourOptions = timeFormat === "12h" 
    ? Array.from({ length: 12 }, (_, i) => i === 0 ? 12 : i)
    : Array.from({ length: 24 }, (_, i) => i)
  
  const minuteOptions = Array.from({ length: 60 }, (_, i) => i)
  const secondOptions = Array.from({ length: 60 }, (_, i) => i)

  // Generate year options from 1900 to 3000
  const yearOptions = Array.from({ length: 1101 }, (_, i) => 1900 + i)
  const monthOptions = [
    { value: 0, label: "January" },
    { value: 1, label: "February" },
    { value: 2, label: "March" },
    { value: 3, label: "April" },
    { value: 4, label: "May" },
    { value: 5, label: "June" },
    { value: 6, label: "July" },
    { value: 7, label: "August" },
    { value: 8, label: "September" },
    { value: 9, label: "October" },
    { value: 10, label: "November" },
    { value: 11, label: "December" },
  ]

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal relative",
            !date && "text-muted-foreground",
            className
          )}
          onClick={() => setIsEditing(true)}
        >
          {isEditing ? (
            <input
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              onBlur={handleInputBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleInputBlur()
                }
              }}
              className="bg-transparent border-none outline-none w-full text-left"
              placeholder={showSeconds ? "dd/MM/yyyy HH:mm:ss" : "dd/MM/yyyy HH:mm"}
              autoFocus
            />
          ) : (
            <>
              <CalendarIcon className="mr-2 h-4 w-4" />
              {date ? (
                showSeconds ? format(date, "dd/MM/yyyy HH:mm:ss") : format(date, "dd/MM/yyyy HH:mm")
              ) : (
                <span>{placeholderText}</span>
              )}
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2 space-y-2">
        {/* Year and Month Navigation */}
        <div className="flex gap-2">
          <Select value={currentYear.toString()} onValueChange={handleYearChange}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Select value={currentMonth.toString()} onValueChange={handleMonthChange}>
            <SelectTrigger className="w-[120px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {monthOptions.map((month) => (
                <SelectItem key={month.value} value={month.value.toString()}>
                  {month.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Calendar
          mode="single"
          selected={date}
          onSelect={handleDateSelect}
          initialFocus
          locale={enUS}
          month={new Date(currentYear, currentMonth)}
          onMonthChange={(month) => {
            setCurrentYear(month.getFullYear())
            setCurrentMonth(month.getMonth())
          }}
        />

        {/* Time Selection */}
        <div className="border-t pt-2">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Time</span>
          </div>
          
          <div className="flex gap-2 items-center justify-center flex-wrap">
            {/* Hour */}
            <Select 
              value={timeFormat === "12h" ? (selectedHour === 0 ? "12" : (selectedHour > 12 ? (selectedHour - 12).toString() : selectedHour.toString())) : selectedHour.toString()} 
              onValueChange={(value) => handleTimeChange('hour', parseInt(value))}
            >
              <SelectTrigger className="w-[70px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {hourOptions.map((hour) => (
                  <SelectItem key={hour} value={hour.toString()}>
                    {hour.toString().padStart(2, '0')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <span className="text-muted-foreground">:</span>

            {/* Minute */}
            <Select 
              value={selectedMinute.toString()} 
              onValueChange={(value) => handleTimeChange('minute', parseInt(value))}
            >
              <SelectTrigger className="w-[70px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {minuteOptions.map((minute) => (
                  <SelectItem key={minute} value={minute.toString()}>
                    {minute.toString().padStart(2, '0')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Seconds (optional) */}
            {showSeconds && (
              <>
                <span className="text-muted-foreground">:</span>
                <Select 
                  value={selectedSecond.toString()} 
                  onValueChange={(value) => handleTimeChange('second', parseInt(value))}
                >
                  <SelectTrigger className="w-[70px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {secondOptions.map((second) => (
                      <SelectItem key={second} value={second.toString()}>
                        {second.toString().padStart(2, '0')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}

            {/* AM/PM for 12-hour format */}
            {timeFormat === "12h" && (
              <div className="flex border rounded-md">
                <button
                  type="button"
                  onClick={() => handleAMPMToggle(true)}
                  className={cn(
                    "px-2 py-1 text-xs transition-colors",
                    isAM ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                  )}
                >
                  AM
                </button>
                <button
                  type="button"
                  onClick={() => handleAMPMToggle(false)}
                  className={cn(
                    "px-2 py-1 text-xs transition-colors",
                    !isAM ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                  )}
                >
                  PM
                </button>
              </div>
            )}
          </div>

          {/* Quick time presets for common scenarios */}
          <div className="flex gap-1 mt-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const now = new Date()
                setSelectedHour(now.getHours())
                setSelectedMinute(now.getMinutes())
                setSelectedSecond(now.getSeconds())
                setIsAM(now.getHours() < 12)
                if (date) {
                  const newDate = new Date(date)
                  newDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds())
                  setDate(newDate)
                }
              }}
              className="text-xs h-6 px-2"
            >
              Now
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedHour(0)
                setSelectedMinute(0)
                setSelectedSecond(0)
                setIsAM(true)
                if (date) {
                  const newDate = new Date(date)
                  newDate.setHours(0, 0, 0)
                  setDate(newDate)
                }
              }}
              className="text-xs h-6 px-2"
            >
              Start of Day
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedHour(23)
                setSelectedMinute(59)
                setSelectedSecond(59)
                setIsAM(false)
                if (date) {
                  const newDate = new Date(date)
                  newDate.setHours(23, 59, 59)
                  setDate(newDate)
                }
              }}
              className="text-xs h-6 px-2"
            >
              End of Day
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
