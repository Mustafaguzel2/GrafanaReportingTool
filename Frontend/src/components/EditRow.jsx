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
        `${import.meta.env.VITE_BACKEND_URL}/jobs/${jobId}`,
        {
          method: "GET",
        }
      );
      if (!response.ok) {
        throw new Error("Failed to fetch job data");
      }
      const data = await response.json();
      setJobData(data.data || data); // Handle both wrapped and unwrapped responses
      
      const jobData = data.data || data;
      
      // Update form with fetched data
      form.reset({
        dashboardId: jobData.dashboardId || '',
        companyName: jobData.companyName || '',
        dateRange: jobData.dateRange || '',
        cron: jobData.cron || '',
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

      // Include deliveryMethod from the original job data
      const updateData = {
        ...formData,
        deliveryMethod: jobData.deliveryMethod,
      };

      console.log('Sending update data:', updateData);

      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/jobs/${jobId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(updateData),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Update error response:', errorData);
        const errorMessage = errorData.details 
          ? `Validation failed: ${errorData.details.join(', ')}`
          : errorData.message || "Failed to update job";
        throw new Error(errorMessage);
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
          <DialogHeader>
            <DialogTitle>Loading...</DialogTitle>
          </DialogHeader>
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

  // Don't render form if no job data
  if (!jobData) {
    return null;
  }

  console.log('Rendering EditRow with jobData:', jobData);
  console.log('Form values:', form.getValues());

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Edit Job</DialogTitle>
          <DialogDescription>
            Update the job settings. Dashboard ID and Company Name cannot be changed.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <div className="space-y-4">
            <FormField
              control={form.control}
              name="dashboardId"
              render={({ field }) => (
                <FormItem className="flex flex-col gap-2">
                  <FormLabel>Dashboard ID *</FormLabel>
                  <FormControl>
                    <Input {...field} disabled />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="companyName"
              render={({ field }) => (
                <FormItem className="flex flex-col gap-2">
                  <FormLabel>Company Name *</FormLabel>
                  <FormControl>
                    <Input {...field} disabled />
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
          </div>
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
            onClick={handleSubmit}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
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
