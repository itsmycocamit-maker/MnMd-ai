export interface PasswordResetDeliveryAdapter {
  readonly configured: boolean;
  readonly mode: 'email_configured' | 'dev_unconfigured';
  sendPasswordReset(input: {
    readonly email: string;
    readonly resetToken: string;
    readonly expiresAt: Date;
  }): Promise<void>;
}

/**
 * Honest placeholder used when no transactional email provider (SMTP/Resend/SES) is configured.
 * Never claims email was sent and never logs the reset token.
 */
export const unconfiguredEmailDeliveryAdapter: PasswordResetDeliveryAdapter = {
  configured: false,
  mode: 'dev_unconfigured',
  sendPasswordReset(): Promise<void> {
    return Promise.resolve();
  },
};
