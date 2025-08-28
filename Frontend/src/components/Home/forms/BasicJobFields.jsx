import React from "react";
import { FormRow, DateRangeFormRow } from "@/components/Home/forms";
import {
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectContent,
  Select,
} from "@/components/ui";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";

const BasicJobFields = ({ form }) => {
  // Watch reportMode to trigger re-validation when it changes
  const reportMode = form.watch("reportMode");
  return (
    <>
      <FormRow
        form={form}
        name="dashboardId"
        label="Dashboard ID *"
        placeholder="Enter dashboard ID (e.g., 12345)"
        rules={{ required: "Dashboard ID is required" }}
      />

      <DateRangeFormRow
        form={form}
        name="dateRange"
        label="Date Range *"
        placeholder="Select time range"
        rules={{ required: "Date Range is required" }}
      />

      <FormRow
        form={form}
        name="companyName"
        label="Company Name *"
        placeholder="Enter company name"
        rules={{ required: "Company Name is required" }}
      />

      <FormRow
        form={form}
        name="cron"
        label="Cron Schedule *"
        placeholder="0 * * * * (every hour)"
        rules={{ required: "Cron Schedule is required" }}
        description="Enter the cron schedule for the dashboard export. For example, 0 * * * * (every hour)"
      />
      <FormField
        control={form.control}
        name="reportMode"
        rules={{ required: "Report Mode is required" }}
        render={({ field }) => (
          <FormItem className="group min-h-[90px]">
            <FormLabel className="text-base font-medium bg-gradient-to-r from-primary/80 to-primary/60 bg-clip-text text-transparent mb-2 block">
              Report Mode *
            </FormLabel>
            <FormControl>
              <Select onValueChange={field.onChange} value={field.value}>
                <SelectTrigger>
                  <SelectValue placeholder="Select report mode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CSV">CSV</SelectItem>
                  <SelectItem value="PDF">PDF</SelectItem>
                </SelectContent>
              </Select>
            </FormControl>
            <FormDescription className="text-sm text-muted-foreground/80 mt-2 italic">
              Select the report mode for the dashboard export.
            </FormDescription>
            <FormMessage className="text-destructive font-medium mt-1" />
          </FormItem>
        )}
      />

      <FormRow
        form={form}
        name="panelId"
        label={reportMode === "CSV" ? "Panel ID *" : "Panel ID"}
        placeholder="Enter panel ID"
        rules={{
          validate: (value) => {
            if (reportMode === "CSV" && !value) {
              return "Panel ID is required for CSV reports";
            }
            return true;
          },
        }}
        description={`Enter the panel ID for the dashboard export. ${reportMode === "CSV" ? "This is required for CSV reports." : "This is optional for PDF reports."}`}
      />
    </>
  );
};

export default BasicJobFields;
