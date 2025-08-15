import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "./ui/button";
import { toast } from "sonner";
import { Input } from "./ui/input";
import { useForm } from "react-hook-form";
import TimeRangeSelector from "./TimeRangeSelector";

const EditRow = ({ jobId, isOpen, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [jobData, setJobData] = useState(null);

  const form = useForm({
    defaultValues: {
      dashboardId: "",
      companyName: "",
      dateRange: "",
      cron: "",
    },
  });

  // Fetch job data when component opens
  useEffect(() => {
    if (isOpen && jobId) {
      fetchJobData();
    }
  }, [isOpen, jobId]);

  const fetchJobData = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || "http://localhost:3001"}/api/jobs/${jobId}`
      );
      if (!response.ok) {
        throw new Error("Failed to fetch job data");
      }
      const data = await response.json();
      setJobData(data);
      
      // Update form with fetched data
      form.reset({
        dashboardId: data.dashboardId,
        companyName: data.companyName,
        dateRange: data.dateRange,
        cron: data.cron,
      });
    } catch (error) {
      toast.error("Error fetching job data", {
        description: error.message,
      });
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      const formData = form.getValues();
      
      // Basic validation
      if (!formData.dateRange || !formData.cron) {
        toast.error("Please fill in all required fields");
        return;
      }

      const response = await fetch(
        `${import.meta.env.VITE_API_URL || "http://localhost:3001"}/api/jobs/${jobId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formData),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to update job");
      }

      toast.success("Job updated successfully");
      onSuccess?.();
    } catch (error) {
      toast.error("Failed to update job", {
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading && !jobData) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p>Loading job data...</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Job</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          Update the job settings. Dashboard ID and Company Name cannot be changed.
        </DialogDescription>
        <Form {...form}>
          <FormField
            control={form.control}
            disabled={true}
            name="dashboardId"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-2">
                <FormLabel>Dashboard ID *</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            disabled={true}
            name="companyName"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-2">
                <FormLabel>Company Name *</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="dateRange"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-2">
                <FormLabel>Date Range *</FormLabel>
                <FormControl>
                  <TimeRangeSelector
                    value={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="cron"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-2">
                <FormLabel>Cron Expression *</FormLabel>
                <FormControl>
                  <Input 
                    {...field} 
                    placeholder="0 0 * * *"
                    className="font-mono"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Form>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? "Updating..." : "Update Job"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditRow;
