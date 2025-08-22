import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronDown, Search } from "lucide-react";
import { timeRanges } from "../../../lib/timeRanges";


const TimeRangeSelector = ({ value, onChange, placeholder = "Select time range" }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter time ranges based on search term
  const filteredRanges = timeRanges.filter(range =>
    range.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (range) => {
    onChange(range.value);
    setIsOpen(false);
    setSearchTerm("");
  };

  const selectedRange = timeRanges.find(range => range.value === value);

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        type="button"
        variant="outline"
        className="w-full justify-between h-12 bg-gradient-to-r from-background to-muted/20 border-2 border-muted/30 hover:border-primary/40 focus:border-primary/60 transition-all duration-300 ease-in-out shadow-sm hover:shadow-md focus:shadow-lg focus:shadow-primary/20 rounded-xl px-4 text-base font-medium group-hover:bg-gradient-to-r group-hover:from-background group-hover:to-muted/30"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className={value ? "text-foreground font-medium" : "text-muted-foreground/60"}>
          {selectedRange ? selectedRange.label : value || placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
      </Button>

      {isOpen && (
        <div className="absolute z-50 w-full mt-2 bg-background/95 backdrop-blur-sm border-2 border-primary/20 rounded-xl shadow-xl max-h-80 overflow-hidden animate-in fade-in-0 zoom-in-95 duration-200">
          {/* Search bar */}
          <div className="p-3 border-b border-muted/30 bg-gradient-to-r from-muted/10 to-transparent">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-primary/60" />
              <Input
                placeholder="Search quick ranges"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-10 bg-background/50 border-muted/30 focus:border-primary/50 rounded-lg"
                autoFocus
              />
            </div>
          </div>

          {/* Options list */}
          <div className="max-h-64 overflow-y-auto">
            {filteredRanges.length > 0 ? (
              filteredRanges.map((range) => (
                <button
                  key={range.value}
                  type="button"
                  className={`w-full px-4 py-3 text-left hover:bg-gradient-to-r hover:from-primary/10 hover:to-primary/5 transition-all duration-200 font-medium ${
                    selectedRange?.value === range.value 
                      ? "bg-gradient-to-r from-primary/20 to-primary/10 text-primary-foreground border-l-4 border-primary" 
                      : "text-foreground/80 hover:text-foreground"
                  }`}
                  onClick={() => handleSelect(range)}
                >
                  {range.label}
                </button>
              ))
            ) : (
              <div className="px-4 py-3 text-muted-foreground/60 text-sm italic">
                No ranges found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TimeRangeSelector;
