const Client = require('ssh2-sftp-client');
const fs = require('fs');
const path = require('path');
const { logToDatabase } = require('../utils/logger');

class SftpController {
  constructor() {
    this.sftp = new Client();
  }

  async uploadFile(sftpConfig, localFilePath, jobId) {
    try {
      await logToDatabase(jobId, 'INFO', 'Starting SFTP upload', {
        host: sftpConfig.host,
        port: sftpConfig.port,
        username: sftpConfig.username,
        path: sftpConfig.path,
        localFilePath
      });

      // Validate file exists
      if (!fs.existsSync(localFilePath)) {
        throw new Error(`Local file not found: ${localFilePath}`);
      }

      // Get file stats for logging
      const fileStats = fs.statSync(localFilePath);
      const fileSize = fileStats.size;

      await logToDatabase(jobId, 'INFO', 'File validation passed', {
        fileSize,
        fileExists: true
      });

      // Connect to SFTP server
      await this.sftp.connect({
        host: sftpConfig.host,
        port: sftpConfig.port,
        username: sftpConfig.username,
        password: sftpConfig.password,
        readyTimeout: 30000, // 30 seconds timeout
        retries: 3,
        retry_factor: 2,
        retry_minTimeout: 2000
      });

      await logToDatabase(jobId, 'INFO', 'SFTP connection established', {
        host: sftpConfig.host,
        port: sftpConfig.port
      });

      // Ensure remote directory exists
      await this.ensureRemoteDirectory(sftpConfig.path, jobId);

      // Generate remote filename with timestamp
      const fileName = this.generateRemoteFileName(localFilePath, jobId);
      const remoteFilePath = path.posix.join(sftpConfig.path, fileName);

      await logToDatabase(jobId, 'INFO', 'Uploading file to SFTP', {
        localFilePath,
        remoteFilePath,
        fileSize
      });

      // Upload the file
      await this.sftp.put(localFilePath, remoteFilePath);

      // Verify upload by checking file size
      const remoteFileStats = await this.sftp.stat(remoteFilePath);
      
      if (remoteFileStats.size !== fileSize) {
        throw new Error(`File size mismatch: local=${fileSize}, remote=${remoteFileStats.size}`);
      }

      await logToDatabase(jobId, 'INFO', 'SFTP upload completed successfully', {
        remoteFilePath,
        fileSize: remoteFileStats.size,
        uploadTime: new Date().toISOString()
      });

      return {
        success: true,
        remoteFilePath,
        fileSize: remoteFileStats.size,
        uploadTime: new Date().toISOString()
      };

    } catch (error) {
      await logToDatabase(jobId, 'ERROR', `SFTP upload failed: ${error.message}`, {
        host: sftpConfig.host,
        port: sftpConfig.port,
        username: sftpConfig.username,
        path: sftpConfig.path,
        localFilePath,
        errorStack: error.stack
      });

      throw error;
    } finally {
      // Always close the connection
      if (this.sftp && this.sftp.end) {
        try {
          await this.sftp.end();
          await logToDatabase(jobId, 'INFO', 'SFTP connection closed');
        } catch (closeError) {
          await logToDatabase(jobId, 'WARNING', `Failed to close SFTP connection: ${closeError.message}`);
        }
      }
    }
  }

  async ensureRemoteDirectory(remotePath, jobId) {
    try {
      // Check if directory exists
      const exists = await this.sftp.exists(remotePath);
      
      if (!exists) {
        await logToDatabase(jobId, 'INFO', 'Creating remote directory', { remotePath });
        await this.sftp.mkdir(remotePath, true); // true for recursive
        await logToDatabase(jobId, 'INFO', 'Remote directory created successfully', { remotePath });
      } else {
        await logToDatabase(jobId, 'INFO', 'Remote directory already exists', { remotePath });
      }
    } catch (error) {
      await logToDatabase(jobId, 'ERROR', `Failed to ensure remote directory: ${error.message}`, {
        remotePath,
        errorStack: error.stack
      });
      throw error;
    }
  }

  generateRemoteFileName(localFilePath, jobId) {
    const originalName = path.basename(localFilePath);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const extension = path.extname(originalName);
    const nameWithoutExt = path.basename(originalName, extension);
    
    const remoteFileName = `${nameWithoutExt}_${timestamp}${extension}`;
    
    logToDatabase(jobId, 'INFO', 'Generated remote filename', {
      originalName,
      remoteFileName
    });
    
    return remoteFileName;
  }

  async testConnection(sftpConfig) {
    try {
      await this.sftp.connect({
        host: sftpConfig.host,
        port: sftpConfig.port,
        username: sftpConfig.username,
        password: sftpConfig.password,
        readyTimeout: 10000, // 10 seconds for test
        retries: 1
      });

      // Test if we can list the directory
      await this.sftp.list(sftpConfig.path || '/');
      
      await this.sftp.end();
      
      return {
        success: true,
        message: 'SFTP connection test successful'
      };
    } catch (error) {
      if (this.sftp && this.sftp.end) {
        try {
          await this.sftp.end();
        } catch (closeError) {
          // Ignore close errors during test
        }
      }
      
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = SftpController;
