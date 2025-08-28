import React from "react";
import { Button } from "@/components/ui/button";
import { Edit, Trash2 } from "lucide-react";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";

const JobsTableRow = ({
  job,
  onEdit,
  onDelete,
  onToggleStatus,
  getStatusColor,
  getDeliveryMethodIcon,
  getReportModeIcon,
}) => {
  return (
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
      <td className="py-4 px-6 text-foreground/80 truncate">{job.dateRange}</td>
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
        <span className="flex items-center gap-2 truncate">
          <span>{getReportModeIcon(job.reportMode)}</span>
          <span className="text-sm font-medium truncate">{job.reportMode}</span>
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
                onClick={() => onToggleStatus(job.id)}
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
                {job.isActive ? "Deactivate this job" : "Activate this job"}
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
            onClick={() => onEdit(job)}
            className="h-8 w-8 p-0 hover:bg-primary/10"
            title="Edit job"
          >
            <Edit className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(job.id)}
            className="h-8 w-8 p-0 hover:bg-destructive/10 text-destructive hover:text-destructive"
            title="Delete job"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
};

export default JobsTableRow;
