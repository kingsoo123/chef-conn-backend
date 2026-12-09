import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type Transporter from 'nodemailer/lib/mailer';

export type SendSignupOtpResult = {
  delivered: boolean;
  channel: 'smtp' | 'resend' | 'none';
  error?: string;
};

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

  private buildMessage(code: string) {
    const subject = 'Your Uber-chef verification code';
    const text = [
      `Your verification code is ${code}.`,
      '',
      'Enter this code in the app to finish creating your account.',
      'The code expires in 15 minutes.',
      '',
      'If you did not sign up, you can ignore this email.',
    ].join('\n');

    return { subject, text };
  }

  async sendSignupOtp(to: string, code: string): Promise<SendSignupOtpResult> {
    const { subject, text } = this.buildMessage(code);

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      const from =
        process.env.RESEND_FROM?.trim() ||
        process.env.SMTP_FROM?.trim() ||
        'Uber-chef <onboarding@resend.dev>';

      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [to],
            subject,
            text,
          }),
        });

        if (!response.ok) {
          const body = await response.text();
          throw new Error(body || `Resend HTTP ${response.status}`);
        }

        this.logger.log(`OTP email sent to ${to} via Resend`);
        return { delivered: true, channel: 'resend' };
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Resend failed';
        this.logger.error(`Resend OTP failed for ${to}: ${message}`);
        return { delivered: false, channel: 'resend', error: message };
      }
    }

    const transporter = this.getTransporter();
    if (!transporter) {
      this.logger.warn(
        `Email not configured — OTP for ${to}: ${code} (set SMTP_HOST or RESEND_API_KEY to deliver to YOPmail)`,
      );
      return { delivered: false, channel: 'none' };
    }

    const from =
      process.env.SMTP_FROM?.trim() || 'Uber-chef <noreply@uber-chef.local>';

    try {
      await transporter.sendMail({ from, to, subject, text });
      this.logger.log(`OTP email sent to ${to} via SMTP`);
      return { delivered: true, channel: 'smtp' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'send failed';
      this.logger.error(`SMTP OTP failed for ${to}: ${message}`);
      return { delivered: false, channel: 'smtp', error: message };
    }
  }
}