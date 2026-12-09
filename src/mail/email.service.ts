import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type Transporter from 'nodemailer/lib/mailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter | null = null;

  private getTransporter(): Transporter | null {
    if (this.transporter) {
      return this.transporter;
    }

    const host = process.env.SMTP_HOST?.trim();
    if (!host) {
      return null;
    }

    const port = Number(process.env.SMTP_PORT ?? '587');
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === 'true' || port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });

    return this.transporter;
  }

  async sendSignupOtp(to: string, code: string): Promise<boolean> {
    const from =
      process.env.SMTP_FROM?.trim() || 'Uber-chef <noreply@uber-chef.local>';
    const subject = 'Your Uber-chef verification code';
    const text = [
      `Your verification code is ${code}.`,
      '',
      'Enter this code in the app to finish creating your account.',
      'The code expires in 15 minutes.',
      '',
      'If you did not sign up, you can ignore this email.',
    ].join('\n');

    const transporter = this.getTransporter();

    if (!transporter) {
      this.logger.warn(
        `SMTP not configured — OTP for ${to}: ${code} (set SMTP_HOST to deliver to YOPmail and other inboxes)`,
      );
      return false;
    }

    try {
      await transporter.sendMail({ from, to, subject, text });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'send failed';
      this.logger.error(`Failed to send OTP email to ${to}: ${message}`);
      return false;
    }
  }
}