# Email Setup Guide

This guide explains how to configure and use the email functionality in the Grafana PDF Exporter.

## Overview

The email system automatically sends PDF reports when jobs are completed. It supports:

- ✅ HTML email templates with professional styling
- ✅ PDF attachments with custom filenames
- ✅ Template variables for dynamic content
- ✅ Error notification emails
- ✅ Retry logic with exponential backoff
- ✅ Comprehensive logging

## Configuration

### 1. Environment Variables

Add these variables to your `.env` file:

```bash
# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
FROM_EMAIL=your-email@gmail.com
```

### 2. SMTP Provider Examples

#### Gmail
```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password  # Use App Password, not regular password
FROM_EMAIL=your-email@gmail.com
```

#### Outlook/Hotmail
```bash
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
SMTP_USER=your-email@outlook.com
SMTP_PASS=your-password
FROM_EMAIL=your-email@outlook.com
```

#### Custom SMTP Server
```bash
SMTP_HOST=your-smtp-server.com
SMTP_PORT=587
SMTP_USER=your-username
SMTP_PASS=your-password
FROM_EMAIL=noreply@yourdomain.com
```

## Testing

### 1. Test Email Configuration

Run the test script to verify your email setup:

```bash
npm run test:email
```

Or set a test recipient and run:

```bash
TEST_EMAIL_RECIPIENT=test@example.com npm run test:email
```

### 2. API Testing

Check email configuration status:
```bash
curl http://localhost:3001/api/email/config-status
```

Send a test email:
```bash
curl -X POST http://localhost:3001/api/email/test \
  -H "Content-Type: application/json" \
  -d '{"recipient": "test@example.com"}'
```

## Email Templates

### Default Template

The system uses a professional HTML template with:

- 📊 Company branding
- ✅ Success indicators
- 📋 Job details (Dashboard ID, Date Range, etc.)
- 📎 Attachment information
- 🎨 Responsive design

### Template Variables

You can use these variables in your email body:

- `{{companyName}}` - Company name from job
- `{{dashboardId}}` - Grafana dashboard ID
- `{{dateRange}}` - Date range for the report
- `{{completionTime}}` - When the report was generated
- `{{fileSize}}` - Size of the PDF file
- `{{fileName}}` - Name of the PDF file

### Custom Email Body Example

```html
<p>Hello {{companyName}} Team,</p>

<p>Your monthly dashboard report is ready!</p>

<p><strong>Report Details:</strong></p>
<ul>
  <li><strong>Dashboard:</strong> {{dashboardId}}</li>
  <li><strong>Period:</strong> {{dateRange}}</li>
  <li><strong>Generated:</strong> {{completionTime}}</li>
  <li><strong>File Size:</strong> {{fileSize}}</li>
</ul>

<p>The PDF report is attached to this email.</p>

<p>Best regards,<br>Your Analytics Team</p>
```

## How It Works

### 1. Job Completion Flow

1. **PDF Generation**: Job generates PDF report
2. **Email Check**: System checks if job has email configuration
3. **Template Processing**: Email template is generated with job details
4. **Email Sending**: Email is sent with PDF attachment
5. **Logging**: All actions are logged to database

### 2. Error Handling

- **Retry Logic**: Failed emails are retried up to 3 times
- **Exponential Backoff**: Retry delays increase with each attempt
- **Error Notifications**: Error emails are sent for failed jobs
- **Comprehensive Logging**: All errors are logged with details

### 3. File Attachments

- **Custom Filenames**: Files are named with company, dashboard, and date
- **Size Validation**: System checks file exists before sending
- **Content Type**: Proper PDF content type is set

## API Endpoints

### Email Configuration Status
```
GET /api/email/config-status
```

Response:
```json
{
  "configured": true,
  "missingFields": [],
  "smtpHost": "smtp.gmail.com",
  "smtpPort": 587,
  "smtpUser": "***",
  "fromEmail": "your-email@gmail.com"
}
```

### Test Email
```
POST /api/email/test
Content-Type: application/json

{
  "recipient": "test@example.com"
}
```

Response:
```json
{
  "success": true,
  "messageId": "<message-id>",
  "message": "Test email sent successfully"
}
```

## Troubleshooting

### Common Issues

#### 1. "Authentication failed"
- **Solution**: Use App Password for Gmail (not regular password)
- **Gmail Setup**: Enable 2FA → Generate App Password → Use App Password

#### 2. "Connection timeout"
- **Solution**: Check firewall settings and SMTP port
- **Alternative**: Try port 465 with SSL or 587 with TLS

#### 3. "Invalid credentials"
- **Solution**: Verify SMTP_USER and SMTP_PASS are correct
- **Check**: Ensure no extra spaces in environment variables

#### 4. "PDF file not found"
- **Solution**: Check file path and permissions
- **Verify**: PDF generation completed successfully

### Debug Mode

Enable debug logging by setting:
```bash
DEBUG_MODE=true
```

### Logs

Check email-related logs:
```bash
# View all logs
docker-compose logs backend

# Filter email logs
docker-compose logs backend | grep -i email
```

## Security Considerations

1. **App Passwords**: Use app-specific passwords for Gmail
2. **Environment Variables**: Never commit email credentials to version control
3. **SMTP Security**: Use TLS/SSL for secure email transmission
4. **Rate Limiting**: Be aware of SMTP provider rate limits

## Best Practices

1. **Test First**: Always test email configuration before production
2. **Monitor Logs**: Regularly check email delivery logs
3. **Backup SMTP**: Consider having a backup SMTP provider
4. **Template Testing**: Test email templates with various job data
5. **File Cleanup**: Implement PDF file cleanup after email delivery

## Support

If you encounter issues:

1. Check the logs for detailed error messages
2. Verify your SMTP configuration
3. Test with the provided test script
4. Check SMTP provider documentation
5. Review this guide for common solutions
