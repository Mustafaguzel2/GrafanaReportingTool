import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { EditRow } from "@/components/Home/dialogs";
import {
  Pagination,
  SearchBar,
  JobsTableHeader,
  JobsTableBody,
} from "@/components/Home/table";

const JobsTable = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [jobsPerPage] = useState(5);
  const [paginationLoading, setPaginationLoading] = useState(false);

  const fetchJobs = async (searchTerm, page = currentPage) => {
    try {
      setPaginationLoading(true);
      const response = await fetch(
        `${
          import.meta.env.VITE_BACKEND_URL
        }/jobs/search/${searchTerm}?page=${page}&limit=${jobsPerPage}`,
        {
          method: "GET",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
      if (!response.ok) {
        throw new Error("Failed to fetch jobs");
      }
      const jobsData = await response.json();
      setJobs(jobsData.data || jobsData); // Handle both wrapped and unwrapped responses

      // Handle pagination from response
      if (jobsData.pagination) {
        setTotalPages(jobsData.pagination.totalPages);
        setCurrentPage(jobsData.pagination.page);
      } else {
        // Fallback for backward compatibility
        setTotalPages(
          Math.ceil((jobsData.totalCount || jobsData.length) / jobsPerPage)
        );
        setCurrentPage(page);
      }
    } catch (error) {
      toast.error("Error fetching jobs", {
        description: error.message,
      });
    } finally {
      setPaginationLoading(false);
    }
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      toast.error("Please enter a search term");
      return;
    }

    try {
      setLoading(true);
      await fetchJobs(searchTerm, currentPage);
    } catch (error) {
      toast.error("Error fetching jobs", {
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle Enter key press in search input
  const handleSearchKeyPress = (e) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const handleDelete = async (id) => {
    // Add confirmation dialog
    if (
      !confirm(
        "Are you sure you want to delete this job? This action cannot be undone."
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/jobs/${id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );
      if (!response.ok) {
        throw new Error("Failed to delete job");
      }
      toast.success("Job deleted successfully");
      await fetchJobs(searchTerm, currentPage);
    } catch (error) {
      toast.error("Error deleting job", {
        description: error.message,
      });
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "COMPLETED":
        return "text-green-600 bg-green-100";
      case "RUNNING":
        return "text-blue-600 bg-blue-100";
      case "FAILED":
        return "text-red-600 bg-red-100";
      case "PENDING":
        return "text-yellow-600 bg-yellow-100";
      default:
        return "text-gray-600 bg-gray-100";
    }
  };

  const getDeliveryMethodIcon = (method) => {
    return method === "EMAIL" ? "📧" : "📁";
  };

  const getReportModeIcon = (mode) => {
    return mode === "PDF" ? "📄" : "📊";
  };

  const handleEdit = (job) => {
    setSelectedJob(job);
    setIsEditOpen(true);
  };

  const handleEditClose = () => {
    setIsEditOpen(false);
    setSelectedJob(null);
  };

  const handleEditSuccess = () => {
    handleEditClose();
    fetchJobs(searchTerm, currentPage); // Refresh the table after successful edit
  };

  const handleToggleJobStatus = async (id) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/jobs/${id}/toggle`,
        {
          method: "PUT",
          credentials: "include",
        }
      );
      if (!response.ok) {
        throw new Error("Failed to toggle job status");
      }
      toast.success("Job status toggled successfully");
      fetchJobs(searchTerm, currentPage);
    } catch (error) {
      toast.error("Error toggling job status", {
        description: error.message,
      });
    }
  };
  return (
    <div className="w-full max-w-7xl mx-auto px-4">
      <div className="bg-gradient-to-br from-card/90 to-card/50 backdrop-blur-sm border-2 border-primary/10 rounded-2xl p-8 shadow-2xl shadow-primary/10">
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-3">
            <h2 className="text-3xl font-bold bg-gradient-to-r from-primary/90 to-primary/70 bg-clip-text text-transparent">
              Scheduled Jobs
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSearch}
              disabled={loading || !searchTerm.trim()}
              className="ml-2"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
          <SearchBar
            searchTerm={searchTerm}
            onSearchChange={(e) => setSearchTerm(e.target.value)}
            onSearch={handleSearch}
            onKeyPress={handleSearchKeyPress}
            disabled={!searchTerm.trim()}
          />
        </div>

        <div className="overflow-x-auto bg-background/30 rounded-xl border border-muted/20">
          <table className="w-full table-fixed">
            <JobsTableHeader />
            <JobsTableBody
              loading={loading}
              jobs={jobs}
              searchTerm={searchTerm}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onToggleStatus={handleToggleJobStatus}
              getStatusColor={getStatusColor}
              getDeliveryMethodIcon={getDeliveryMethodIcon}
              getReportModeIcon={getReportModeIcon}
            />
          </table>
        </div>

        {/* Pagination - Outside table for better centering */}
        {totalPages > 1 && (
          <div className="flex justify-center mt-6">
            <Pagination
              fetchJobs={fetchJobs}
              searchTerm={searchTerm}
              currentPage={currentPage}
              totalPages={totalPages}
              paginationLoading={paginationLoading}
            />
          </div>
        )}
      </div>
      {isEditOpen && selectedJob && (
        <EditRow
          jobId={selectedJob.id}
          isOpen={isEditOpen}
          onClose={handleEditClose}
          onSuccess={handleEditSuccess}
        />
      )}
    </div>
  );
};

export default JobsTable;
