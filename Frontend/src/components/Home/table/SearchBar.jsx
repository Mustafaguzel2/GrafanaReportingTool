import React from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SearchIcon } from "lucide-react";

const SearchBar = ({ 
  searchTerm, 
  onSearchChange, 
  onSearch, 
  onKeyPress, 
  disabled 
}) => {
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <Input
          type="text"
          placeholder="Search by company name, dashboard ID, or date range..."
          value={searchTerm}
          onChange={onSearchChange}
          onKeyPress={onKeyPress}
          className="w-80 h-12 bg-background/60 border-2 border-muted/30 rounded-xl focus:border-primary/50 focus:outline-none text-sm font-medium pl-4 pr-12"
        />
        <SearchIcon className="absolute right-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-primary/60" />
      </div>
      <Button
        className="h-10 px-8 rounded-xl bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20 transition-all duration-200 ease-in-out hover:from-primary/90 hover:to-primary/70 hover:scale-[1.03] focus:outline-none focus:ring-2 focus:ring-primary/40 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
        onClick={onSearch}
        disabled={disabled}
      >
        Search
      </Button>
    </div>
  );
};

export default SearchBar;
