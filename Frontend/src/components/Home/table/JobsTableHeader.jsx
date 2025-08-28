import React from "react";

const JobsTableHeader = () => {
  return (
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
          Report Mode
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
  );
};

export default JobsTableHeader;
