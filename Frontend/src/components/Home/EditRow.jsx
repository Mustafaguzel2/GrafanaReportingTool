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
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import TimeRangeSelector from "@/components/Home/TimeRangeSelector";
import FormRow from "@/components/Home/FormRow";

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
            {/* Basic Job Fields */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-primary">
                Basic Settings
              </h3>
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

            {/* Delivery Method Specific Configuration */}
            {jobData.deliveryMethod === "EMAIL" && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-primary">
                  Email Configuration
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormRow
                    form={form}
                    name="emailConfig.recipient"
                    label="Email Recipient *"
                    placeholder="Enter email recipient"
                    rules={{
                      required: "Email recipient is required",
                      pattern: {
                        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                        message: "Please enter a valid email address",
                      },
                    }}
                  />
                  <FormRow
                    form={form}
                    name="emailConfig.subject"
                    label="Email Subject *"
                    placeholder="Enter email subject"
                    rules={{
                      required: "Email subject is required",
                    }}
                  />
                </div>
                <FormRow
                  form={form}
                  name="emailConfig.body"
                  label="Email Body *"
                  placeholder="Enter email body content"
                  type="textarea"
                  rules={{
                    required: "Email body is required",
                  }}
                />
              </div>
            )}

            {jobData.deliveryMethod === "SFTP" && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-primary">
                  SFTP Configuration
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormRow
                    form={form}
                    name="sftpConfig.host"
                    label="SFTP Host *"
                    placeholder="Enter SFTP host"
                    rules={{
                      required: "SFTP host is required",
                    }}
                  />
                  <FormRow
                    form={form}
                    name="sftpConfig.port"
                    label="SFTP Port *"
                    placeholder="Enter SFTP port"
                    rules={{
                      required: "SFTP port is required",
                      pattern: {
                        value: /^\d+$/,
                        message: "Port must be a number",
                      },
                    }}
                  />
                  <FormRow
                    form={form}
                    name="sftpConfig.username"
                    label="SFTP Username *"
                    placeholder="Enter SFTP username"
                    rules={{
                      required: "SFTP username is required",
                    }}
                  />
                  <FormRow
                    form={form}
                    name="sftpConfig.password"
                    label="SFTP Password *"
                    placeholder="Enter SFTP password"
                    type="password"
                    rules={{
                      required: "SFTP password is required",
                    }}
                  />
                  <FormRow
                    form={form}
                    name="sftpConfig.path"
                    label="SFTP Path *"
                    placeholder="Enter SFTP path"
                    rules={{
                      required: "SFTP path is required",
                    }}
                  />
                </div>
              </div>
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
