'use strict';

const nodemailer = require('nodemailer');

/**
 * Email Service using Nodemailer
 * Handles verification emails, password resets, alerts, and notifications
 */
class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT, 10) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD
      },
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      rateDelta: 1000,
      rateLimit: 5
    });

    this.from = process.env.EMAIL_FROM || 'CampusIQ <noreply@campusiq.com>';
    this.frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  }

  /**
   * Verify SMTP connection
   */
  async verifyConnection() {
    try {
      await this.transporter.verify();
      console.log('✅ Email service ready');
      return true;
    } catch (error) {
      console.error('❌ Email service error:', error.message);
      return false;
    }
  }

  /**
   * Send an email
   */
  async sendMail(options) {
    try {
      const mailOptions = {
        from: this.from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || ''
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log(`[Email] Sent to ${options.to}: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error(`[Email] Failed to send to ${options.to}:`, error.message);
      throw error;
    }
  }

  /**
   * Send email verification link
   */
  async sendVerificationEmail(email, name, token) {
    const verificationUrl = `${this.frontendUrl}/verify-email?token=${token}`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; background: #f4f7fa; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 28px; }
          .content { padding: 40px 30px; }
          .content h2 { color: #333; margin-top: 0; }
          .content p { color: #555; line-height: 1.6; font-size: 16px; }
          .btn { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; padding: 14px 40px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px; margin: 20px 0; }
          .footer { background: #f8f9fa; padding: 20px 30px; text-align: center; color: #888; font-size: 13px; }
          .link { color: #667eea; word-break: break-all; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎓 CampusIQ</h1>
          </div>
          <div class="content">
            <h2>Welcome, ${name}!</h2>
            <p>Thank you for joining CampusIQ. Please verify your email address to activate your account and access all features.</p>
            <p style="text-align: center;">
              <a href="${verificationUrl}" class="btn">Verify Email Address</a>
            </p>
            <p>Or copy and paste this link in your browser:</p>
            <p class="link">${verificationUrl}</p>
            <p><strong>This link expires in 24 hours.</strong></p>
            <p>If you didn't create an account, you can safely ignore this email.</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} CampusIQ. All rights reserved.</p>
            <p>AI-Powered Student Success Platform</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return this.sendMail({
      to: email,
      subject: '✅ Verify your CampusIQ email address',
      html: html,
      text: `Welcome to CampusIQ, ${name}! Verify your email: ${verificationUrl}`
    });
  }

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(email, name, token) {
    const resetUrl = `${this.frontendUrl}/reset-password?token=${token}`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; background: #f4f7fa; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); padding: 40px 30px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; font-size: 28px; }
          .content { padding: 40px 30px; }
          .content h2 { color: #333; margin-top: 0; }
          .content p { color: #555; line-height: 1.6; font-size: 16px; }
          .btn { display: inline-block; background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: #ffffff; padding: 14px 40px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px; margin: 20px 0; }
          .footer { background: #f8f9fa; padding: 20px 30px; text-align: center; color: #888; font-size: 13px; }
          .warning { background: #fff3cd; border: 1px solid #ffc107; padding: 12px; border-radius: 6px; margin: 15px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔑 Password Reset</h1>
          </div>
          <div class="content">
            <h2>Hi ${name},</h2>
            <p>We received a request to reset your password. Click the button below to create a new password:</p>
            <p style="text-align: center;">
              <a href="${resetUrl}" class="btn">Reset Password</a>
            </p>
            <div class="warning">
              <strong>⚠️ This link expires in 1 hour.</strong> If you didn't request this, please ignore this email or contact support.
            </div>
            <p>Or copy and paste this link in your browser:</p>
            <p style="word-break: break-all; color: #667eea;">${resetUrl}</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} CampusIQ. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return this.sendMail({
      to: email,
      subject: '🔑 Reset your CampusIQ password',
      html: html,
      text: `Reset your password: ${resetUrl}. This link expires in 1 hour.`
    });
  }

  /**
   * Send attendance alert
   */
  async sendAttendanceAlert(email, name, subject, percentage, threshold) {
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; background: #f4f7fa; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; }
          .header { background: #dc3545; padding: 30px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; }
          .content { padding: 30px; }
          .alert-box { background: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; border-radius: 8px; text-align: center; margin: 15px 0; }
          .alert-box .percentage { font-size: 36px; font-weight: bold; color: #dc3545; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>⚠️ Attendance Alert</h1>
          </div>
          <div class="content">
            <h2>Hi ${name},</h2>
            <p>Your attendance in <strong>${subject}</strong> is below the required threshold.</p>
            <div class="alert-box">
              <div class="percentage">${percentage}%</div>
              <p>Current Attendance (Required: ${threshold}%)</p>
            </div>
            <p>Please make sure to attend upcoming classes to avoid being short of attendance.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return this.sendMail({
      to: email,
      subject: `⚠️ Attendance Alert: ${subject} (${percentage}%)`,
      html: html,
      text: `Your attendance in ${subject} is ${percentage}%, below the required ${threshold}%.`
    });
  }

  /**
   * Send session booking confirmation
   */
  async sendSessionConfirmation(email, name, mentorName, sessionDate, topic) {
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; background: #f4f7fa; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; }
          .header { background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); padding: 30px; text-align: center; }
          .header h1 { color: #ffffff; margin: 0; }
          .content { padding: 30px; }
          .details { background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 15px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ Session Booked!</h1>
          </div>
          <div class="content">
            <h2>Hi ${name},</h2>
            <p>Your mentoring session has been confirmed!</p>
            <div class="details">
              <p><strong>Mentor:</strong> ${mentorName}</p>
              <p><strong>Date:</strong> ${new Date(sessionDate).toLocaleString()}</p>
              <p><strong>Topic:</strong> ${topic || 'General mentoring'}</p>
            </div>
            <p>Make sure to prepare your questions in advance for a productive session!</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return this.sendMail({
      to: email,
      subject: `✅ Mentor Session Confirmed - ${mentorName}`,
      html: html,
      text: `Session confirmed with ${mentorName} on ${new Date(sessionDate).toLocaleString()}`
    });
  }
}

// Singleton instance
const emailService = new EmailService();

module.exports = emailService;
