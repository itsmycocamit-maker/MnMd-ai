import { expect, test } from '@playwright/test';

test.describe('INFLUENCE AI foundation smoke test', () => {
  test('renders mobile-first shell, honest backend health status, live AI agents, and Hinglish toggle', async ({
    page,
    isMobile,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /operating system for india-first influencer marketing/i }),
    ).toBeVisible();

    // Ensure Hinglish switcher works immediately.
    await page.locator('#btn-locale-toggle').click();
    await expect(
      page.getByRole('heading', { name: /india-first influencer marketing ka smart os/i }),
    ).toBeVisible();

    // Navigate to AI Agent page and verify live backend catalog loaded.
    await page.locator(isMobile ? '#nav-mobile-agents' : '#nav-desktop-agents').click();
    await expect(page.getByRole('heading', { name: 'AI Marketing Agent' })).toBeVisible();
    await expect(page.getByText('Central AI Orchestrator')).toBeVisible();
    await expect(page.getByText('mock-deterministic-local')).toBeVisible();

    // Navigate to System Health page and confirm real degraded/healthy state (never fake offline/crash).
    await page.locator(isMobile ? '#nav-mobile-health' : '#nav-desktop-health').click();
    await expect(page.getByRole('heading', { name: 'System Health' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'API Server' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'PostgreSQL Database' })).toBeVisible();
    await expect(page.getByText('Not configured').first()).toBeVisible();
    await expect(page.getByText('X-Request-ID')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
