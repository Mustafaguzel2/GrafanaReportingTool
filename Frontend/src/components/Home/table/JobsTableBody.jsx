import React from "react";
import { RefreshCw } from "lucide-react";
import JobsTableRow from "./JobsTableRow";

const JobsTableBody = ({
  loading,
  jobs,
  searchTerm,
  onEdit,
  onDelete,
  onToggleStatus,
  getStatusColor,
  getDeliveryMethodIcon,
  getReportModeIcon,
}) => {
  if (loading) {
    return (
      <tbody>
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
      </tbody>
    );
  }

  if (jobs.length === 0) {
    return (
      <tbody>
        <tr>
          <td colSpan="8" className="py-12 px-6 text-center">
            <div className="text-muted-foreground/70 text-lg">
              {searchTerm
                ? "🔍 No jobs found matching your search"
                : "📋 No scheduled jobs found"}
            </div>
          </td>
        </tr>
      </tbody>
    );
  }

  return (
    <tbody>
      {jobs.map((job) => (
        <JobsTableRow
          key={job.id}
          job={job}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleStatus={onToggleStatus}
          getStatusColor={getStatusColor}
          getDeliveryMethodIcon={getDeliveryMethodIcon}
          getReportModeIcon={getReportModeIcon}
        />
      ))}
    </tbody>
  );
};

export default JobsTableBody;
