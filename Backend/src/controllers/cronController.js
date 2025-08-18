const cron = require('node-cron');
const { PrismaClient } = require('../generated/prisma');
const { fork } = require('child_process');
const path = require('path');
const config = require('../config/config');
const { convertTimeRangeLabel } = require('../utils/timeRangeConverter');

class CronController {
  constructor() {
    this.prisma = new PrismaClient();
    this.activeJobs = new Map(); // jobId -> cronTask
    this.runningJobs = new Set(); // Track currently executing jobs
    this.maxConcurrentJobs = 100;
    this.maxRetries = 3;
  }

  async initializeScheduler() {
    try {
      console.log('🚀 Initializing cron scheduler...');
      
      // Load all active jobs from database
      const activeJobs = await this.prisma.job.findMany({
        where: { 
          isActive: true,
          isDeleted: false 
        },
        include: {
          emailConfig: true,
          sftpConfig: true
        }
      });

      console.log(`📋 Found ${activeJobs.length} active jobs to schedule`);

      // Schedule each job
      for (const job of activeJobs) {
        await this.scheduleJob(job);
      }

      console.log(`✅ Cron scheduler initialized with ${activeJobs.length} jobs`);
      await this.logToDatabase('SYSTEM', 'INFO', `Cron scheduler initialized with ${activeJobs.length} jobs`);
    } catch (error) {
      console.error('❌ Failed to initialize cron scheduler:', error);
      await this.logToDatabase('SYSTEM', 'ERROR', `Failed to initialize cron scheduler: ${error.message}`);
    }
  }

  async scheduleJob(job) {
    try {
      // Validate cron expression
      if (!cron.validate(job.cron)) {
        await this.logToDatabase(job.id, 'ERROR', `Invalid cron expression: ${job.cron}`);
        return;
      }

      // Stop existing job if it exists
      if (this.activeJobs.has(job.id)) {
        this.activeJobs.get(job.id).stop();
        this.activeJobs.delete(job.id);
      }

      // Create cron task
      const cronTask = cron.schedule(job.cron, async () => {
        await this.executeJob(job);
      }, {
        scheduled: true,
        timezone: config.timezone
      });

      // Store in memory
      this.activeJobs.set(job.id, cronTask);
      
      await this.logToDatabase(job.id, 'INFO', `Job scheduled with cron: ${job.cron}`);
      console.log(`✅ Scheduled job ${job.id} (${job.companyName}) with cron: ${job.cron}`);
    } catch (error) {
      console.error(`❌ Failed to schedule job ${job.id}:`, error);
      await this.logToDatabase(job.id, 'ERROR', `Failed to schedule job: ${error.message}`);
    }
  }

  async unscheduleJob(jobId) {
    try {
      if (this.activeJobs.has(jobId)) {
        this.activeJobs.get(jobId).stop();
        this.activeJobs.delete(jobId);
        await this.logToDatabase(jobId, 'INFO', 'Job unscheduled');
        console.log(`⏹️ Unscheduled job ${jobId}`);
      }
    } catch (error) {
      console.error(`❌ Failed to unschedule job ${jobId}:`, error);
      await this.logToDatabase(jobId, 'ERROR', `Failed to unschedule job: ${error.message}`);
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
      console.error(`❌ Failed to reschedule job ${job.id}:`, error);
      await this.logToDatabase(job.id, 'ERROR', `Failed to reschedule job: ${error.message}`);
    }
  }

  async executeJob(job) {
    // Check concurrency limit
    if (this.runningJobs.size >= this.maxConcurrentJobs) {
      await this.logToDatabase(job.id, 'WARNING', 'Job skipped - max concurrent jobs reached');
      return;
    }

    // Add to running jobs
    this.runningJobs.add(job.id);

    let jobRun = null;

    try {
      await this.logToDatabase(job.id, 'INFO', 'Job execution started');
      
      // Update job status to RUNNING
      await this.updateJobStatus(job.id, 'RUNNING');
      
      // Create job run record
      jobRun = await this.createJobRun(job.id, 'RUNNING');
      
      // Execute PDF generation using existing logic
      const result = await this.generatePdfForJob(job);
      
      // Handle delivery
      await this.handleDelivery(job, result);
      
      // Update status to COMPLETED
      await this.updateJobStatus(job.id, 'COMPLETED');
      await this.updateJobRun(jobRun.id, 'COMPLETED', null, result.filePath, result.fileSize);
      
      // Reset retry count on success
      await this.prisma.job.update({
        where: { id: job.id },
        data: { 
          retryCount: 0,
          consecutiveFailures: 0,
          lastSuccessfulRun: new Date(),
          lastError: null
        }
      });

      await this.logToDatabase(job.id, 'INFO', 'Job completed successfully');
      
    } catch (error) {
      await this.handleJobFailure(job, error, jobRun?.id);
    } finally {
      // Remove from running jobs
      this.runningJobs.delete(job.id);
    }
  }

  async handleJobFailure(job, error, jobRunId) {
    const errorMessage = error.message || 'Unknown error';
    
    await this.logToDatabase(job.id, 'ERROR', `Job failed: ${errorMessage}`);
    
    // Update job with failure info
    const updatedJob = await this.prisma.job.update({
      where: { id: job.id },
      data: {
        retryCount: { increment: 1 },
        consecutiveFailures: { increment: 1 },
        lastError: errorMessage
      }
    });

    // Update job run
    if (jobRunId) {
      await this.updateJobRun(jobRunId, 'FAILED', errorMessage);
    }

    // Check if we should retry
    if (updatedJob.retryCount < this.maxRetries) {
      await this.logToDatabase(job.id, 'INFO', `Scheduling retry ${updatedJob.retryCount}/${this.maxRetries}`);
      
      // Schedule retry with exponential backoff
      const retryDelay = Math.pow(2, updatedJob.retryCount) * 60000; // 1min, 2min, 4min
      
      setTimeout(async () => {
        await this.executeJob(job);
      }, retryDelay);
      
    } else {
      // Max retries reached
      await this.updateJobStatus(job.id, 'FAILED');
      await this.logToDatabase(job.id, 'ERROR', `Job failed after ${this.maxRetries} retries`);
    }
  }

  async generatePdfForJob(job) {
    return new Promise((resolve, reject) => {
      try {
        // Build Grafana URL with intelligent date handling
        const { url, from, to } = this.buildGrafanaUrl(job);
        
        console.log(`🔄 Generating PDF for job ${job.id}: ${url}`);
        console.log(`📅 Date range: from=${from}, to=${to}`);

        // Use the existing PDF generation logic
        const scriptPath = path.join(__dirname, '..', 'utils', 'grafana_pdf.js');
        const script = fork(scriptPath, [url, `${config.grafana.user}:${config.grafana.password}`]);

        script.on('message', (message) => {
          if (message.success) {
            const pdfPath = message.path;
            const fileSize = message.fileSize || 0;
            
            console.log(`✅ PDF generated successfully: ${pdfPath}`);
            resolve({
              filePath: pdfPath,
              fileSize: fileSize
            });
          } else {
            console.error(`❌ PDF generation failed: ${message.error}`);
            reject(new Error(message.error));
          }
        });

        script.on('error', (error) => {
          console.error('PDF generation script error:', error);
          reject(error);
        });

        // Add timeout
        setTimeout(() => {
          script.kill();
          reject(new Error('PDF generation timeout'));
        }, 300000); // 5 minutes timeout

      } catch (error) {
        console.error('Error in generatePdfForJob:', error);
        reject(error);
      }
    });
  }

  buildGrafanaUrl(job) {
    try {
      // Convert time range label to Grafana-compatible from/to values
      const timeRange = convertTimeRangeLabel(job.dateRange);
      console.log(`🔄 Converting time range: "${job.dateRange}" -> from: "${timeRange.from}", to: "${timeRange.to}"`);
      
      // Use the converted from/to values
      const from = timeRange.from;
      const to = timeRange.to;

      // Build base URL - Grafana format: /d/{dashboardId}/{dashboardSlug}
      // Since we don't have the dashboard slug in the database, we'll try without it first
      // Grafana should redirect to the correct URL if needed
      console.log(`🔍 Job dashboard ID: "${job.dashboardId}"`);
      console.log(`🔍 Grafana URL: "${config.grafana.url}"`);
      
      const baseUrl = `${config.grafana.url}/d/${job.dashboardId}`;
      console.log(`🔍 Base URL: "${baseUrl}"`);
      const urlObj = new URL(baseUrl);
      
      // Fix URL if Grafana is on localhost - Docker can't access host's localhost directly
      if (urlObj.hostname === 'localhost' || urlObj.hostname === '127.0.0.1') {
        console.log(`🔄 Transforming URL from ${urlObj.hostname}:${urlObj.port} to host.docker.internal:${urlObj.port}`);
        urlObj.hostname = 'host.docker.internal';
      }

      // Add date range parameters
      if (from && !urlObj.searchParams.has('from')) {
        urlObj.searchParams.set('from', from);
      }
      if (to && !urlObj.searchParams.has('to')) {
        urlObj.searchParams.set('to', to);
      }

      const finalUrl = urlObj.toString();
      console.log(`🌐 Final Grafana URL: ${finalUrl}`);

      return {
        url: finalUrl,
        from: from,
        to: to
      };
    } catch (error) {
      throw new Error(`Failed to build Grafana URL: ${error.message}`);
    }
  }

  async handleDelivery(job, result) {
    try {
      if (job.deliveryMethod === 'EMAIL' && job.emailConfig) {
        await this.sendEmail(job.emailConfig, result.filePath);
        await this.logToDatabase(job.id, 'INFO', 'Email delivery completed');
      } else if (job.deliveryMethod === 'SFTP' && job.sftpConfig) {
        await this.uploadToSftp(job.sftpConfig, result.filePath);
        await this.logToDatabase(job.id, 'INFO', 'SFTP upload completed');
      }
    } catch (error) {
      await this.logToDatabase(job.id, 'ERROR', `Delivery failed: ${error.message}`);
      throw error; // Re-throw to trigger retry mechanism
    }
  }

  async sendEmail(emailConfig, filePath) {
    // TODO: Implement email sending logic
    // This would use nodemailer or similar
    console.log(`📧 Would send email to ${emailConfig.recipient} with file ${filePath}`);
    console.log(`📧 Subject: ${emailConfig.subject}`);
    console.log(`📧 Body: ${emailConfig.body}`);
  }

  async uploadToSftp(sftpConfig, filePath) {
    // TODO: Implement SFTP upload logic
    // This would use ssh2-sftp-client or similar
    console.log(`📤 Would upload to SFTP ${sftpConfig.host}:${sftpConfig.path} with file ${filePath}`);
    console.log(`📤 Username: ${sftpConfig.username}`);
  }

  async updateJobStatus(jobId, status) {
    try {
      await this.prisma.job.update({
        where: { id: jobId },
        data: { 
          status,
          lastRun: new Date(),
        }
      });
    } catch (error) {
      console.error(`Failed to update job status for ${jobId}:`, error);
    }
  }

  async createJobRun(jobId, status) {
    try {
      return await this.prisma.jobRun.create({
        data: {
          jobId,
          status,
          startedAt: new Date(),
        }
      });
    } catch (error) {
      console.error(`Failed to create job run for ${jobId}:`, error);
      return null;
    }
  }

  async updateJobRun(jobRunId, status, error = null, filePath = null, fileSize = null) {
    try {
      await this.prisma.jobRun.update({
        where: { id: jobRunId },
        data: {
          status,
          error,
          filePath,
          fileSize,
          completedAt: new Date(),
        }
      });
    } catch (error) {
      console.error(`Failed to update job run ${jobRunId}:`, error);
    }
  }

  async logToDatabase(jobId, level, message) {
    try {
      await this.prisma.jobLog.create({
        data: {
          jobId: jobId === 'SYSTEM' ? null : jobId,
          level,
          message,
          timestamp: new Date(),
        }
      });
    } catch (error) {
      console.error('Failed to log to database:', error);
    }
  }

  async shutdown() {
    console.log('🛑 Shutting down cron scheduler...');
    
    // Stop all cron jobs
    for (const [jobId, cronTask] of this.activeJobs) {
      cronTask.stop();
    }
    
    this.activeJobs.clear();
    this.runningJobs.clear();
    
    await this.prisma.$disconnect();
    console.log('✅ Cron scheduler shutdown complete');
  }

  // Health check method
  getHealth() {
    return {
      status: 'OK',
      activeJobs: this.activeJobs.size,
      runningJobs: this.runningJobs.size,
      maxConcurrentJobs: this.maxConcurrentJobs,
      uptime: process.uptime()
    };
  }
}

module.exports = CronController;
