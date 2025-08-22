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
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { 
  EditBasicFields, 
  EditEmailConfig, 
  EditSftpConfig 
} from "@/components/Home/dialogs";

const EditRow = ({ jobId, isOpen, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [jobData, setJobData] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const form = useForm({
    defaultValues: {
      dashboardId: "",
      companyName: "",
      dateRange: "",
      cron: "",
      emailConfig: {
        recipient: "",
        subject: "",
        body: "",
      },
      sftpConfig: {
        host: "",
        port: "",
        username: "",
        password: "",
        path: "",
      },
    },
  });

  // Clean up URL parameters when dialog closes
  const handleClose = () => {
    // Get current search params
    const currentParams = Object.fromEntries(searchParams);

    // Remove all form-related parameters (excluding tab)
    const cleanedParams = Object.keys(currentParams).reduce((acc, key) => {
      if (
        key !== "tab" &&
        !key.includes("emailConfig.") &&
        !key.includes("sftpConfig.")
      ) {
        acc[key] = currentParams[key];
      }
      return acc;
    }, {});

    // Update URL with cleaned parameters
    setSearchParams(cleanedParams);

    // Call the original onClose
    onClose();
  };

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
          credentials: 'include',
        }
      );
      if (!response.ok) {
        throw new Error("Failed to fetch job data");
      }
      const data = await response.json();
      const jobData = data.data || data;
      setJobData(jobData);

      // Update form with fetched data
      form.reset({
        dashboardId: jobData.dashboardId || "",
        companyName: jobData.companyName || "",
        dateRange: jobData.dateRange || "",
        cron: jobData.cron || "",
        emailConfig: {
          recipient: jobData.emailConfig?.recipient || "",
          subject: jobData.emailConfig?.subject || "",
          body: jobData.emailConfig?.body || "",
        },
        sftpConfig: {
          host: jobData.sftpConfig?.host || "",
          port: jobData.sftpConfig?.port?.toString() || "",
          username: jobData.sftpConfig?.username || "",
          password: jobData.sftpConfig?.password || "",
          path: jobData.sftpConfig?.path || "",
        },
      });
    } catch (error) {
      toast.error("Error fetching job data", {
        description: error.message,
      });
      handleClose();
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

      // Prepare update data based on delivery method
      const updateData = {
        dashboardId: formData.dashboardId,
        companyName: formData.companyName,
        dateRange: formData.dateRange,
        cron: formData.cron,
        deliveryMethod: jobData.deliveryMethod,
      };

      // Add delivery method specific configs
      if (jobData.deliveryMethod === "EMAIL") {
        updateData.emailConfig = {
          recipient: formData.emailConfig.recipient,
          subject: formData.emailConfig.subject,
          body: formData.emailConfig.body,
        };
      } else if (jobData.deliveryMethod === "SFTP") {
        updateData.sftpConfig = {
          host: formData.sftpConfig.host,
          port: parseInt(formData.sftpConfig.port) || 22,
          username: formData.sftpConfig.username,
          password: formData.sftpConfig.password,
          path: formData.sftpConfig.path,
        };
      }

      const response = await fetch(
        `${import.meta.env.VITE_BACKEND_URL}/jobs/${jobId}`,
        {
          method: "PUT",
          credentials: 'include',
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(updateData),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.details
          ? `Validation failed: ${errorData.details.join(", ")}`
          : errorData.message || "Failed to update job";
        throw new Error(errorMessage);
      }
      handleClose();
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
      <Dialog open={isOpen} onOpenChange={handleClose}>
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

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Edit Job</DialogTitle>
          <DialogDescription>
            Update the job settings. Dashboard ID and Company Name cannot be
            changed.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <div className="space-y-6">
            <EditBasicFields form={form} />

            {/* Delivery Method Specific Configuration */}
            {jobData.deliveryMethod === "EMAIL" && (
              <EditEmailConfig form={form} />
            )}

            {jobData.deliveryMethod === "SFTP" && (
              <EditSftpConfig form={form} />
            )}
          </div>
        </Form>
        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={loading}>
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
