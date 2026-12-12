import type { PlatformStatus } from '@shinovare/integrations';

/**
 * One colour per server status, the same on every Control screen. Green is earned only by a
 * connection the server proved; credentials that are merely present stay informational.
 */
export const PLATFORM_TONE: Record<PlatformStatus, 'success' | 'info' | 'warning' | 'danger'> = {
  verified: 'success',
  configured: 'info',
  not_configured: 'warning',
  blocked_live_key: 'danger',
};
