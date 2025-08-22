import React from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";

const Pagination = ({
  fetchJobs,
  searchTerm,
  currentPage,
  totalPages,
  paginationLoading,
}) => {
  return (
    <div className="flex items-center justify-center">
      {/* Modern Thin Navigation Controls */}
      <div className="flex items-center space-x-2 bg-background/50 backdrop-blur-sm rounded-full px-2 py-1 border border-primary/20 shadow-sm">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => fetchJobs(searchTerm, currentPage - 1)}
          disabled={currentPage === 1 || paginationLoading}
          className="h-8 w-8 p-0 rounded-full hover:bg-primary/10 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {paginationLoading ? (
            <RefreshCw className="w-3 h-3 animate-spin" />
          ) : (
            <ChevronLeft className="w-3 h-3" />
          )}
        </Button>

        <div className="flex items-center px-2 py-1 bg-primary/10 rounded-full min-w-[60px] justify-center">
          <span className="text-xs font-medium text-primary">
            {currentPage}
          </span>
          <span className="mx-1 text-xs text-muted-foreground/60">/</span>
          <span className="text-xs font-medium text-primary">
            {totalPages}
          </span>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => fetchJobs(searchTerm, currentPage + 1)}
          disabled={currentPage === totalPages || paginationLoading}
          className="h-8 w-8 p-0 rounded-full hover:bg-primary/10 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {paginationLoading ? (
            <RefreshCw className="w-3 h-3 animate-spin" />
          ) : (
            <ChevronRight className="w-3 h-3" />
          )}
        </Button>
      </div>
    </div>
  );
};

export default Pagination;
