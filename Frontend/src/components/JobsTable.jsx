import React, { useState } from "react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { SearchIcon } from "lucide-react";
import { toast } from "sonner";

const JobsTable = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [jobs, setJobs] = useState([]);
  const handleSearch = (searchTerm) => {
    const data = [
      {
        companyName: "Company 1",
        dashboardId: "12345",
        dateRange: "2021-01-01 to 2021-01-01",
        cron: "0 * * * *",
      },
    ];
    setJobs(data);
    toast.success(`Searching for ${searchTerm}`);
  };

  return (
    <div className="w-11/12 mx-auto">
      <div className="bg-gradient-to-br from-card/90 to-card/50 backdrop-blur-sm border-2 border-primary/10 rounded-2xl p-8 shadow-2xl shadow-primary/10">
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-3">
            <h2 className="text-3xl font-bold bg-gradient-to-r from-primary/90 to-primary/70 bg-clip-text text-transparent">
              Scheduled Jobs
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Input
                type="text"
                placeholder="Search by company name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-80 h-12 bg-background/60 border-2 border-muted/30 rounded-xl focus:border-primary/50 focus:outline-none text-sm font-medium pl-4 pr-12"
              />
              <SearchIcon className="absolute right-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-primary/60" />
            </div>
            <Button
              className="h-10 px-8 rounded-xl bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20 transition-all duration-200 ease-in-out hover:from-primary/90 hover:to-primary/70 hover:scale-[1.03] focus:outline-none focus:ring-2 focus:ring-primary/40 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
              onClick={() => handleSearch(searchTerm)}
              disabled={!searchTerm}
            >
              Search
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto bg-background/30 rounded-xl border border-muted/20">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-primary/20">
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg">
                  Dashboard ID
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg">
                  Date Range
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg">
                  Cron Schedule
                </th>
                <th className="text-left py-4 px-6 font-semibold text-primary/90 text-lg">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {jobs.length > 0 ? (
                jobs.map((job, index) => (
                  <tr
                    key={index}
                    className="border-b border-muted/20 hover:bg-gradient-to-r hover:from-primary/5 hover:to-primary/2 transition-colors"
                  >
                    <td className="py-4 px-6 font-semibold text-foreground/90">
                      {job.dashboardId}
                    </td>
                    <td className="py-4 px-6 text-foreground/80">
                      {job.dateRange}
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-mono text-sm bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/20 px-3 py-1 rounded-lg inline-block">
                        {job.cron}
                      </span>
                    </td>
                    <td className="py-2 px-6">
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          className="h-8 w-18 px-3 text-xs hover:bg-primary/10 font-medium"
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          className="h-8 w-18 px-3 text-xs hover:bg-destructive/10 text-destructive hover:text-destructive font-medium"
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="py-12 px-6 text-center">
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
      </div>
    </div>
  );
};

export default JobsTable;
