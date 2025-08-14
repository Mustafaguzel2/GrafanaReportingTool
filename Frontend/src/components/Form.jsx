import React, { useState, useEffect } from "react";
import { Form, FormDescription } from "./ui/form";
import { Button } from "./ui/button";
import { useForm } from "react-hook-form";
import { toast, Toaster } from "sonner";
import { useSearchParams } from "react-router-dom";
import FormRow from "./FormRow";
import DateRangeFormRow from "./DateRangeFormRow";
import { describeCron } from "@/lib/cronValidation";

const FormComponent = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    return searchParams.get("tab") || "sftp";
  });

  // Set default tab in URL only on initial load and sync tab from URL
  useEffect(() => {
    const urlTab = searchParams.get("tab");
    if (!urlTab) {
      setSearchParams((prev) => ({
        ...Object.fromEntries(prev),
        tab: "sftp",
      }));
    } else if (urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
  }, [searchParams, activeTab, setSearchParams]);

  const handleTabChange = (newTab) => {
    setActiveTab(newTab);
    setSearchParams((prev) => ({
      ...Object.fromEntries(prev),
      tab: newTab,
    }));
  };

  const form = useForm({
    defaultValues: {
      dashboardId: "",
      dateRange: "",
      companyName: "",
      cron: "",
      email: {
        recipient: "",
        subject: "",
        body: "",
      },
      sftp: {
        host: "",
        port: "",
        username: "",
        password: "",
        path: "",
      },
    },
    mode: "onChange",
  });

  const onSubmit = async (data) => {
    try {
      const description = describeCron(data.cron);
      if (description === "Invalid cron expression") {
        toast.error("Invalid cron expression");
        return;
      }
      /* const response = await fetch(`${import.meta.env.SCHEDULE_URL}`, {
        method: "POST",
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw new Error("Failed to schedule dashboard");
      } */
      toast.success("Dashboard scheduled successfully", {
        description: `Dashboard ID: ${data.dashboardId} scheduled for ${
          data.dateRange
        } with cron ${data.cron} to ${
          data.sftp ? data.sftp.host : data.email.recipient
        }`,
      });

      form.reset();
      setSearchParams({});
    } catch (error) {
      toast.error("Error scheduling dashboard", {
        description: error.message,
      });
    }
  };

  return (
    <main className="container mx-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold tracking-tight">
              Schedule Dashboard
            </h2>
          </div>

          <div className="bg-gradient-to-br from-card/90 to-card/50 backdrop-blur-sm border-2 border-primary/10 rounded-2xl p-8 shadow-xl shadow-primary/5">
            <Form {...form} className="space-y-8">
              <FormDescription className="bg-gradient-to-br from-primary/80 to-primary/40 bg-clip-text text-transparent text-xl text-center mb-6 font-medium">
                Configure automated PDF exports for your Grafana dashboards
              </FormDescription>
              <form
                className="space-y-6"
                onSubmit={form.handleSubmit(onSubmit)}
              >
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

                <div
                  className="w-full bg-muted/10 rounded-lg p-4"
                  id="tab-content"
                >
                  <div className="flex gap-2 mb-4">
                    <Button
                      type="button"
                      variant={activeTab === "sftp" ? "default" : "outline"}
                      className="flex-1 h-10 font-medium hover:bg-primary/10"
                      onClick={() => handleTabChange("sftp")}
                    >
                      SFTP
                    </Button>
                    <Button
                      type="button"
                      variant={activeTab === "email" ? "default" : "outline"}
                      className="flex-1 h-10 font-medium hover:bg-primary/10"
                      onClick={() => handleTabChange("email")}
                    >
                      Email
                    </Button>
                  </div>

                  {/* Tab Content */}
                  <div className="w-full relative">
                    <div
                      className={`absolute inset-0 transition-all duration-300 ease-in-out ${
                        activeTab === "sftp"
                          ? "opacity-100 pointer-events-auto"
                          : "opacity-0 pointer-events-none"
                      }`}
                    >
                      <div className="grid grid-cols-2 gap-4">
                        <FormRow
                          form={form}
                          name="sftp.host"
                          label="SFTP Host *"
                          placeholder="Enter SFTP host"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Host is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="sftp.port"
                          label="SFTP Port *"
                          placeholder="Enter SFTP port"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Port is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="sftp.username"
                          label="SFTP Username *"
                          placeholder="Enter SFTP username"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Username is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="sftp.password"
                          label="SFTP Password *"
                          placeholder="Enter SFTP password"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Password is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="sftp.path"
                          label="SFTP Path *"
                          placeholder="Enter SFTP path"
                          rules={{
                            required:
                              activeTab === "sftp"
                                ? "SFTP Path is required"
                                : false,
                          }}
                        />
                      </div>
                    </div>

                    <div
                      className={`absolute inset-0 transition-all duration-300 ease-in-out ${
                        activeTab === "email"
                          ? "opacity-100 pointer-events-auto"
                          : "opacity-0 pointer-events-none"
                      }`}
                    >
                      <div className="grid grid-cols-2 gap-4">
                        <FormRow
                          form={form}
                          type="email"
                          name="email.recipient"
                          label="Recipient Email *"
                          placeholder="Enter recipient email"
                          rules={{
                            required:
                              activeTab === "email"
                                ? "Recipient Email is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="email.subject"
                          label="Email Subject *"
                          placeholder="Enter email subject"
                          rules={{
                            required:
                              activeTab === "email"
                                ? "Email Subject is required"
                                : false,
                          }}
                        />
                        <FormRow
                          form={form}
                          name="email.body"
                          label="Email Body *"
                          placeholder="Enter email body"
                          rules={{
                            required:
                              activeTab === "email"
                                ? "Email Body is required"
                                : false,
                          }}
                        />
                      </div>
                    </div>

                    {/* Invisible placeholder to maintain height */}
                    <div className="invisible">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="h-20"></div>
                        <div className="h-20"></div>
                        <div className="h-20"></div>
                        <div className="h-20"></div>
                        <div className="h-20"></div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="pt-4">
                  <Button
                    type="submit"
                    className="w-full h-11 text-base font-medium"
                  >
                    📅 Schedule Dashboard
                  </Button>
                </div>
              </form>
            </Form>
          </div>
        </div>
      </div>
      <Toaster position="top-right" richColors />
    </main>
  );
};

export default FormComponent;
