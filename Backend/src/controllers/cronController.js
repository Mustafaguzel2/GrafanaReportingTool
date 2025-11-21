const cron = require("node-cron");
const { PrismaClient } = require("../generated/prisma");
const { fork } = require("child_process");
const path = require("path");
const config = require("../config/config");
const { convertTimeRangeLabel } = require("../utils/timeRangeConverter");
const { logToDatabase } = require("../utils/logger");
const { dataExtractor } = require("./csvController");
const grafanaDiscovery = require("../utils/grafanaDiscovery");

class CronController {
  constructor() {
    this.prisma = new PrismaClient();
    this.activeJobs = new Map(); // jobId -> cronTask
    this.runningJobs = new Set(); // Track currently executing jobs
    this.maxConcurrentJobs = 500;
    this.maxRetries = 3;
  }

  async initializeScheduler() {
    try {
      await logToDatabase("SYSTEM", "INFO", "Initializing cron scheduler...");

      // Load all active jobs from database
      const activeJobs = await this.prisma.job.findMany({
        where: {
          isActive: true,
          isDeleted: false,
        },
        include: {
          emailConfig: true,
          sftpConfig: true,
        },
      });

      await logToDatabase(
        "SYSTEM",
        "INFO",
        `Found ${activeJobs.length} active jobs to schedule`
      );

      // Schedule each job
      for (const job of activeJobs) {
        await this.scheduleJob(job);
      }

      await logToDatabase(
        "SYSTEM",
        "INFO",
        `Cron scheduler initialized with ${activeJobs.length} jobs`
      );
    } catch (error) {
      await logToDatabase(
        "SYSTEM",
        "ERROR",
        `Failed to initialize cron scheduler: ${error.message}`,
        null,
        null,
        {
          stack: error.stack,
        }
      );
    }
  }

  async scheduleJob(job) {
    try {
      // Validate cron expression
      if (!cron.validate(job.cron)) {
        await logToDatabase(
          job.id,
          "ERROR",
          `Invalid cron expression: ${job.cron}`
        );
        return;
      }

      // Stop existing job if it exists
      if (this.activeJobs.has(job.id)) {
        this.activeJobs.get(job.id).stop();
        this.activeJobs.delete(job.id);
        await logToDatabase(
          job.id,
          "INFO",
          "Existing job unscheduled before rescheduling"
        );
      }

      // Create cron task
      const cronTask = cron.schedule(
        job.cron,
        async () => {
          await this.executeJob(job, false); // New scheduled execution, not a retry
        },
        {
          scheduled: true,
          timezone: config.timezone,
        }
      );

      // Store in memory
      this.activeJobs.set(job.id, cronTask);

      await logToDatabase(
        job.id,
        "INFO",
        `Job scheduled with cron: ${job.cron}`,
        null,
        null,
        {
          companyName: job.companyName,
          dashboardId: job.dashboardId,
          deliveryMethod: job.deliveryMethod,
          timezone: config.timezone,
        }
      );
    } catch (error) {
      await logToDatabase(
        job.id,
        "ERROR",
        `Failed to schedule job: ${error.message}`,
        null,
        null,
        {
          stack: error.stack,
        }
      );
    }
  }

  async unscheduleJob(jobId) {
    try {
      if (this.activeJobs.has(jobId)) {
        this.activeJobs.get(jobId).stop();
        this.activeJobs.delete(jobId);
        await logToDatabase(jobId, "INFO", "Job unscheduled");
      }
    } catch (error) {
      await logToDatabase(
        jobId,
        "ERROR",
        `Failed to unschedule job: ${error.message}`,
        null,
        null,
        {
          stack: error.stack,
        }
      );
    }
  }

  async rescheduleJob(job) {
    try {
      if (job.isActive) {
        await this.scheduleJob(job);
      } else {
        await this.unscheduleJob(job.id);
      }
    } catch (error) {
      await logToDatabase(
        job.id,
        "ERROR",
        `Failed to reschedule job: ${error.message}`,
        null,
        null,
        {
          stack: error.stack,
        }
      );
    }
  }

  async executeJob(job, isRetry = false) {
    // Check concurrency limit
    if (this.runningJobs.size >= this.maxConcurrentJobs) {
      await logToDatabase(
        job.id,
        "WARNING",
        "Job skipped - max concurrent jobs reached",
        null,
        null,
        {
          runningJobs: this.runningJobs.size,
          maxConcurrentJobs: this.maxConcurrentJobs,
        }
      );
      return;
    }

    // Add to running jobs
    this.runningJobs.add(job.id);

    // If this is a new scheduled execution (not a retry), reset retry counters
    if (!isRetry) {
      await this.prisma.job.update({
        where: { id: job.id },
        data: {
          retryCount: 0,
          consecutiveFailures: 0,
        },
      });
      // Update the job object for this execution
      job.retryCount = 0;
      job.consecutiveFailures = 0;
    }

    let jobRun = null;

    try {
      await logToDatabase(job.id, "INFO", "Job execution started", null, null, {
        companyName: job.companyName,
        dashboardId: job.dashboardId,
        deliveryMethod: job.deliveryMethod,
        dateRange: job.dateRange,
        cron: job.cron,
      });

      // Update job status to RUNNING
      await this.updateJobStatus(job.id, "RUNNING");

      // Create job run record
      jobRun = await this.createJobRun(job.id, "RUNNING");

      // Execute generation based on report mode
      let result;
      if (job.reportMode === "CSV") {
        result = await this.generateCsvForJob(job);
      } else {
        // Default to PDF for backward compatibility
        result = await this.generatePdfForJob(job);
      }

      // Handle delivery
      await this.handleDelivery(job, result);

      // Update status to COMPLETED
      await this.updateJobStatus(job.id, "COMPLETED");
      await this.updateJobRun(
        jobRun.id,
        "COMPLETED",
        null,
        result.filePath,
        result.fileSize
      );

      // Reset retry count on success
      await this.prisma.job.update({
        where: { id: job.id },
        data: {
          retryCount: 0,
          consecutiveFailures: 0,
          lastSuccessfulRun: new Date(),
          lastError: null,
        },
      });

      await logToDatabase(
        job.id,
        "INFO",
        "Job completed successfully",
        null,
        null,
        {
          filePath: result.filePath,
          fileSize: result.fileSize,
          executionTime: new Date().toISOString(),
        }
      );
    } catch (error) {
      await this.handleJobFailure(job, error, jobRun?.id);
    } finally {
      // Remove from running jobs
      this.runningJobs.delete(job.id);
    }
  }

  async handleJobFailure(job, error, jobRunId) {
    const errorMessage = error.message || "Unknown error";

    await logToDatabase(
      job.id,
      "ERROR",
      `Job failed: ${errorMessage}`,
      null,
      null,
      {
        errorStack: error.stack,
        retryCount: job.retryCount,
        consecutiveFailures: job.consecutiveFailures,
      }
    );

    // Update job with failure info
    const updatedJob = await this.prisma.job.update({
      where: { id: job.id },
      data: {
        retryCount: { increment: 1 },
        consecutiveFailures: { increment: 1 },
        lastError: errorMessage,
      },
    });

    // Update job run
    if (jobRunId) {
      await this.updateJobRun(jobRunId, "FAILED", errorMessage);
    }

    // Check if we should retry
    if (updatedJob.retryCount < this.maxRetries) {
      await logToDatabase(
        job.id,
        "INFO",
        `Scheduling retry ${updatedJob.retryCount}/${this.maxRetries}`
      );

      // Schedule retry with exponential backoff
      const retryDelay = Math.pow(2, updatedJob.retryCount) * 60000; // 1min, 2min, 4min

      setTimeout(async () => {
        await this.executeJob(job, true); // Pass isRetry = true for retry attempts
      }, retryDelay);
    } else {
      // Max retries reached
      await this.updateJobStatus(job.id, "FAILED");
      await logToDatabase(
        job.id,
        "ERROR",
        `Job failed after ${this.maxRetries} retries`,
        null,
        null,
        {
          finalRetryCount: updatedJob.retryCount,
          finalConsecutiveFailures: updatedJob.consecutiveFailures,
        }
      );
    }
  }

  async generateCsvForJob(job) {
    try {
      const { dashboardId, panelId, dateRange } = job;

      // Validate required fields for CSV generation
      if (!panelId) {
        throw new Error("Panel ID is required for CSV report generation");
      }

      const { from, to } = await convertTimeRangeLabel(dateRange);

      await logToDatabase(
        job.id,
        "INFO",
        "Generating CSV for job",
        null,
        null,
        {
          dashboardId,
          panelId,
          from,
          to,
          companyName: job.companyName,
        }
      );

      const csvData = await dataExtractor(dashboardId, panelId, from, to);

      if (!csvData.success) {
        throw new Error("Failed to generate CSV data");
      }

      // Use the absolute file path from CSV generation
      const absoluteFilePath = csvData.csv.filePath;

      await logToDatabase(
        job.id,
        "INFO",
        "CSV generated successfully",
        null,
        null,
        {
          fileName: csvData.csv.filename,
          fileSize: csvData.csv.size,
          rows: csvData.csv.rows,
          columns: csvData.csv.columns,
          dashboardTitle: csvData.dashboard.title,
          generationTime: new Date().toISOString(),
        }
      );

      return {
        filePath: absoluteFilePath,
        fileSize: csvData.csv.size,
        dashboardTitle: csvData.dashboard.title,
        dashboardId: csvData.dashboard.id,
        fileName: csvData.csv.filename,
        rows: csvData.csv.rows,
        columns: csvData.csv.columns,
      };
    } catch (error) {
      await logToDatabase(
        job.id,
        "ERROR",
        "Error in generateCsvForJob",
        null,
        null,
        {
          error: error.message,
          stack: error.stack,
          dashboardId: job.dashboardId,
          panelId: job.panelId,
        }
      );
      throw error;
    }
  }

  async generatePdfForJob(job) {
    try {
      // Build Grafana URL with discovery
      const { url, from, to, instance } = await this.buildGrafanaUrl(job);

      await logToDatabase(
        job.id,
        "INFO",
        "Generating PDF for job",
        null,
        null,
        {
          url,
          from,
          to,
          companyName: job.companyName,
          dashboardId: job.dashboardId,
          grafanaInstance: instance.name,
        }
      );

      // Use the discovered instance credentials
      const scriptPath = path.join(__dirname, "..", "utils", "grafana_pdf.js");
      const script = fork(scriptPath, [
        url,
        `${instance.user}:${instance.password}`,
      ]);

      return new Promise((resolve, reject) => {
        script.on("message", async (message) => {
          if (message.success) {
            const pdfPath = message.path;
            const dashboardTitle = message.dashboardTitle;
            const dashboardId = message.dashboardId;
            const fileSize = message.fileSize || 0;

            await logToDatabase(
              job.id,
              "INFO",
              "PDF generated successfully",
              null,
              null,
              {
                pdfPath,
                dashboardTitle,
                dashboardId,
                fileSize,
                grafanaInstance: instance.name,
                generationTime: new Date().toISOString(),
              }
            );
            resolve({
              filePath: pdfPath,
              fileSize: fileSize,
              dashboardTitle: dashboardTitle,
              dashboardId: dashboardId,
              grafanaInstance: instance.name,
            });
          } else {
            await logToDatabase(
              job.id,
              "ERROR",
              `PDF generation failed: ${message.error}`,
              null,
              null,
              {
                grafanaInstance: instance.name,
                error: message.error
              }
            );
            reject(new Error(message.error));
          }
        });

        script.on("error", async (error) => {
          await logToDatabase(
            job.id,
            "ERROR",
            "PDF generation script error",
            null,
            null,
            {
              grafanaInstance: instance.name,
              error: error.message,
              stack: error.stack,
            }
          );
          reject(error);
        });

        // Add timeout
        setTimeout(async () => {
          script.kill();
          await logToDatabase(
            job.id,
            "ERROR",
            "PDF generation timeout after 5 minutes",
            null,
            null,
            {
              grafanaInstance: instance.name
            }
          );
          reject(new Error("PDF generation timeout"));
        }, 300000); // 5 minutes timeout
      });
    } catch (error) {
      await logToDatabase(
        job.id,
        "ERROR",
        "Error in generatePdfForJob",
        null,
        null,
        {
          error: error.message,
          stack: error.stack,
        }
      );
      throw error;
    }
  }

  async buildGrafanaUrl(job) {
    try {
      // Convert time range label to Grafana-compatible from/to values
      const timeRange = await convertTimeRangeLabel(job.dateRange);

      await logToDatabase(job.id, "INFO", "Converting time range", null, null, {
        originalRange: job.dateRange,
        convertedFrom: timeRange.from,
        convertedTo: timeRange.to,
      });

      const from = timeRange.from;
      const to = timeRange.to;

      // Use discovery service to find which Grafana instance contains this dashboard
      const discoveryResult = await grafanaDiscovery.findDashboard(job.dashboardId, job.id);
      
      if (!discoveryResult.found) {
        throw new Error(discoveryResult.error);
      }

      const { instance, dashboardUrl } = discoveryResult;

      await logToDatabase(
        job.id,
        "INFO",
        `Dashboard found in ${instance.name} Grafana`,
        null,
        null,
        {
          instance: instance.name,
          instanceUrl: instance.url,
          dashboardId: job.dashboardId,
        }
      );

      // Build the final URL with time parameters
      const urlObj = new URL(dashboardUrl);

      // Fix URL if Grafana is on localhost - Docker can't access host's localhost directly
      if (urlObj.hostname === "localhost" || urlObj.hostname === "127.0.0.1") {
        await logToDatabase(
          job.id,
          "INFO",
          "Transforming localhost URL for Docker compatibility",
          null,
          null,
          {
            originalHostname: urlObj.hostname,
            newHostname: "host.docker.internal",
            instance: instance.name,
          }
        );
        urlObj.hostname = "host.docker.internal";
      }

      // Add date range parameters
      if (from && !urlObj.searchParams.has("from")) {
        urlObj.searchParams.set("from", from);
      }
      if (to && !urlObj.searchParams.has("to")) {
        urlObj.searchParams.set("to", to);
      }

      const finalUrl = urlObj.toString();

      await logToDatabase(
        job.id,
        "INFO",
        "Grafana URL built successfully",
        null,
        null,
        {
          finalUrl,
          dashboardId: job.dashboardId,
          instance: instance.name,
          instanceUrl: instance.url,
        }
      );

      return {
        url: finalUrl,
        from: from,
        to: to,
        instance: instance, // Include instance info for PDF/CSV generation
      };
    } catch (error) {
      throw new Error(`Failed to build Grafana URL: ${error.message}`);
    }
  }

  async handleDelivery(job, result) {
    try {
      if (job.deliveryMethod === "EMAIL" && job.emailConfig) {
        await this.sendEmail(job.emailConfig, result.filePath, job, result);
        await logToDatabase(
          job.id,
          "INFO",
          `${job.reportMode || "PDF"} email delivery completed`,
          null,
          null,
          {
            recipient: job.emailConfig.recipient,
            subject: job.emailConfig.subject,
            filePath: result.filePath,
            reportMode: job.reportMode,
            fileName: result.fileName || path.basename(result.filePath),
            fileSize: result.fileSize,
          }
        );
      } else if (job.deliveryMethod === "SFTP" && job.sftpConfig) {
        await this.uploadToSftp(job.sftpConfig, result.filePath, job.id);
        await logToDatabase(
          job.id,
          "INFO",
          `${job.reportMode || "PDF"} SFTP upload completed`,
          null,
          null,
          {
            host: job.sftpConfig.host,
            path: job.sftpConfig.path,
            filePath: result.filePath,
            reportMode: job.reportMode,
            fileName: result.fileName || path.basename(result.filePath),
            fileSize: result.fileSize,
          }
        );
      }
    } catch (error) {
      await logToDatabase(
        job.id,
        "ERROR",
        `${job.reportMode || "PDF"} delivery failed: ${error.message}`,
        null,
        null,
        {
          deliveryMethod: job.deliveryMethod,
          reportMode: job.reportMode,
          errorStack: error.stack,
        }
      );
      throw error; // Re-throw to trigger retry mechanism
    }
  }

  async sendEmail(emailConfig, filePath, job, result) {
    try {
      const EmailController = require("./emailController");
      const emailController = new EmailController();

      const jobDetails = {
        jobId: job.id,
        companyName: job.companyName,
        dashboardId: job.dashboardId,
        dashboardTitle: result.dashboardTitle || job.dashboardTitle,
        dateRange: job.dateRange,
        reportMode: job.reportMode || "PDF",
        completionTime: new Date().toLocaleString(),
        fileSize: result.fileSize || 0,
        fileName: result.fileName || path.basename(filePath),
        rows: result.rows || null,
        columns: result.columns || null,
      };

      const emailResult = await emailController.sendJobCompletionEmail(
        emailConfig,
        filePath,
        jobDetails
      );

      await logToDatabase(
        job.id,
        "INFO",
        `Email sent successfully for ${job.reportMode || "PDF"} report`,
        null,
        null,
        {
          recipients: emailResult.recipients || emailConfig.recipient,
          recipientCount: emailResult.recipientCount || 1,
          subject: emailConfig.subject,
          messageId: emailResult.messageId,
          reportMode: job.reportMode,
          fileName: jobDetails.fileName,
          fileSize: jobDetails.fileSize,
        }
      );

      return emailResult;
    } catch (error) {
      await logToDatabase(
        job.id,
        "ERROR",
        `Failed to send email: ${error.message}`,
        null,
        null,
        {
          recipient: emailConfig.recipient,
          reportMode: job.reportMode,
          stack: error.stack,
        }
      );
      throw error;
    }
  }

  async uploadToSftp(sftpConfig, filePath, jobId) {
    try {
      const SftpController = require("./sftpController");
      const sftpController = new SftpController();

      const result = await sftpController.uploadFile(
        sftpConfig,
        filePath,
        jobId
      );

      await logToDatabase(
        jobId,
        "INFO",
        "SFTP upload completed successfully",
        null,
        null,
        {
          host: sftpConfig.host,
          path: sftpConfig.path,
          filePath: result.remoteFilePath,
          fileSize: result.fileSize,
        }
      );

      return result;
    } catch (error) {
      await logToDatabase(
        jobId,
        "ERROR",
        `Failed to upload to SFTP: ${error.message}`,
        null,
        null,
        {
          host: sftpConfig.host,
          path: sftpConfig.path,
          stack: error.stack,
        }
      );
      throw error;
    }
  }

  async updateJobStatus(jobId, status) {
    try {
      await this.prisma.job.update({
        where: { id: jobId },
        data: {
          status,
          lastRun: new Date(),
        },
      });
      await logToDatabase(
        jobId,
        "INFO",
        `Job status updated to ${status}`,
        null,
        null,
        null
      );
    } catch (error) {
      await logToDatabase(
        jobId,
        "ERROR",
        `Failed to update job status: ${error.message}`,
        null,
        null,
        {
          stack: error.stack,
        }
      );
    }
  }

  async createJobRun(jobId, status) {
    try {
      const jobRun = await this.prisma.jobRun.create({
        data: {
          jobId,
          status,
          startedAt: new Date(),
        },
      });
      await logToDatabase(jobId, "INFO", "Job run created", null, null, {
        jobRunId: jobRun.id,
      });
      return jobRun;
    } catch (error) {
      await logToDatabase(
        jobId,
        "ERROR",
        `Failed to create job run: ${error.message}`,
        null,
        null,
        {
          stack: error.stack,
        }
      );
      return null;
    }
  }

  async updateJobRun(
    jobRunId,
    status,
    error = null,
    filePath = null,
    fileSize = null
  ) {
    try {
      await this.prisma.jobRun.update({
        where: { id: jobRunId },
        data: {
          status,
          error,
          filePath,
          fileSize,
          completedAt: new Date(),
        },
      });
      await logToDatabase("SYSTEM", "INFO", "Job run updated", null, null, {
        jobRunId,
        status,
        hasError: !!error,
        hasFilePath: !!filePath,
        fileSize,
      });
    } catch (error) {
      await logToDatabase(
        "SYSTEM",
        "ERROR",
        `Failed to update job run: ${error.message}`,
        null,
        null,
        {
          stack: error.stack,
        }
      );
    }
  }

  async shutdown() {
    await logToDatabase(
      "SYSTEM",
      "INFO",
      "Shutting down cron scheduler...",
      null,
      null,
      null
    );

    // Stop all cron jobs
    for (const [jobId, cronTask] of this.activeJobs) {
      cronTask.stop();
      await logToDatabase(
        jobId,
        "INFO",
        "Job stopped during shutdown",
        null,
        null,
        null
      );
    }

    this.activeJobs.clear();
    this.runningJobs.clear();

    await this.prisma.$disconnect();
    await logToDatabase(
      "SYSTEM",
      "INFO",
      "Cron scheduler shutdown complete",
      null,
      null,
      null
    );
  }

  // Health check method
  getHealth() {
    return {
      status: "OK",
      activeJobs: this.activeJobs.size,
      runningJobs: this.runningJobs.size,
      maxConcurrentJobs: this.maxConcurrentJobs,
      uptime: process.uptime(),
    };
  }
}

module.exports = CronController;
