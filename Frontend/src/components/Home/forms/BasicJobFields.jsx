import React from "react";
import { FormRow, DateRangeFormRow } from "@/components/Home/forms";

const BasicJobFields = ({ form }) => {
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
    </>
  );
};

export default BasicJobFields;
