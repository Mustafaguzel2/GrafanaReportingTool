import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SearchIcon, RefreshCw, Edit, Trash2 } from "lucide-react";
import { toast } from "sonner";
import EditRow from "./EditRow";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import Pagination from "@/components/Home/Pagination";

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
          credentials: 'include',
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
          credentials: 'include',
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
          credentials: 'include',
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
          <div className="flex items-center gap-3">
            <div className="relative">
              <Input
                type="text"
                placeholder="Search by company name, dashboard ID, or date range..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyPress={handleSearchKeyPress}
                className="w-80 h-12 bg-background/60 border-2 border-muted/30 rounded-xl focus:border-primary/50 focus:outline-none text-sm font-medium pl-4 pr-12"
              />
              <SearchIcon className="absolute right-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-primary/60" />
            </div>
            <Button
              className="h-10 px-8 rounded-xl bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20 transition-all duration-200 ease-in-out hover:from-primary/90 hover:to-primary/70 hover:scale-[1.03] focus:outline-none focus:ring-2 focus:ring-primary/40 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
              onClick={handleSearch}
              disabled={!searchTerm.trim()}
            >
              Search
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto bg-background/30 rounded-xl border border-muted/20">
          <table className="w-full table-fixed">
            <thead>
              <tr className="border-b-2 border-primary/20">
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg w-32">
                  Dashboard ID
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg w-24">
                  Company
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg w-32">
                  Date Range
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg w-32">
                  Cron Schedule
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg w-24">
                  Delivery
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg w-24">
                  IsActive
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg w-24">
                  Status
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg w-20">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 px-6 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-5 h-5 animate-spin" />
                      <span className="text-muted-foreground/70 text-lg">
                        Loading jobs...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : jobs.length > 0 ? (
                jobs.map((job) => (
                  <tr
                    key={job.id}
                    className="border-b border-muted/20 hover:bg-gradient-to-r hover:from-primary/5 hover:to-primary/2 transition-colors"
                  >
                    <td className="py-4 px-6 font-semibold text-foreground/90 truncate">
                      {job.dashboardId}
                    </td>
                    <td className="py-4 px-6 text-foreground/80 truncate">
                      {job.companyName}
                    </td>
                    <td className="py-4 px-6 text-foreground/80 truncate">
                      {job.dateRange}
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-mono text-sm bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/20 px-3 py-1 rounded-lg inline-block">
                        {job.cron}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="flex items-center gap-2 truncate">
                        <span>{getDeliveryMethodIcon(job.deliveryMethod)}</span>
                        <span className="text-sm font-medium truncate">
                          {job.deliveryMethod}
                        </span>
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <TooltipProvider delayDuration={0}>
                        <Tooltip
                          delayDuration={0}
                          side="top"
                          align="center"
                          className="max-w-xs text-sm"
                        >
                          <TooltipTrigger>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleJobStatus(job.id)}
                              className="ml-6 h-8 w-8 p-0 hover:bg-primary/10"
                            >
                              <span
                                className={`px-4 py-1 rounded-full text-xs font-medium ${getStatusColor(
                                  job.isActive ? "activated" : "deactivated"
                                )}`}
                              >
                                {job.isActive ? "Activated" : "Deactivated"}
                              </span>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>
                              {job.isActive
                                ? "Deactivate this job"
                                : "Activate this job"}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-mono text-sm bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/20 px-3 py-1 rounded-lg inline-block">
                        {job.status}
                      </span>
                    </td>
                    <td className="py-2 px-6">
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(job)}
                          className="h-8 w-8 p-0 hover:bg-primary/10"
                          title="Edit job"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(job.id)}
                          className="h-8 w-8 p-0 hover:bg-destructive/10 text-destructive hover:text-destructive"
                          title="Delete job"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="py-12 px-6 text-center">
                    <div className="text-muted-foreground/70 text-lg">
                      {searchTerm
                        ? "🔍 No jobs found matching your search"
                        : "📋 No scheduled jobs found"}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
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
