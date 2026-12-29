import { expect, test } from '@playwright/test';

const hasLiveDb = Boolean(process.env.DATABASE_URL);

test.describe('INFLUENCE AI Phase 1 end-to-end tests', () => {
  test('renders mobile-first shell, Hinglish toggle, AI agent catalog, and honest health view', async ({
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

    await page.locator('#btn-locale-toggle').click();
    await expect(
      page.getByRole('heading', { name: /india-first influencer marketing ka smart os/i }),
    ).toBeVisible();

    await page.goto('/agents');
    await expect(page.getByRole('heading', { name: 'AI Marketing Copilot' })).toBeVisible();
    await expect(page.getByText('Demo / Mock adapter')).toBeVisible();
    await page.locator('#tab-copilot-agents').click();
    await expect(page.getByText('Central AI Orchestrator')).toBeVisible();

    await page.locator(isMobile ? '#nav-mobile-health' : '#nav-desktop-health').click();
    await expect(page.getByRole('heading', { name: 'System Health' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'API Server' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'PostgreSQL Database' })).toBeVisible();
    if (hasLiveDb) {
      await expect(page.getByText('Connected').first()).toBeVisible();
    } else {
      await expect(page.getByText('Not configured').first()).toBeVisible();
    }
    await expect(page.getByText('X-Request-ID')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('completes real Brand registration, onboarding, campaign create/edit/archive, and logout', async ({
    page,
    isMobile,
  }) => {
    test.skip(!hasLiveDb, 'Requires DATABASE_URL pointing to PostgreSQL.');

    const email = `e2e-brand-${isMobile ? 'm' : 'd'}-${Date.now()}@example.in`;
    await page.goto('/auth');
    await page.locator('#tab-auth-register').click();
    await page.locator('#btn-role-brand_owner').click();
    await page.locator('#reg-name').fill('E2E Brand Owner');
    await page.locator('#reg-email').fill(email);
    await page.locator('#reg-password').fill('StrongBrandPass123');
    await page.locator('#btn-submit-register').click();

    await expect(page.getByRole('heading', { name: /set up your brand workspace/i })).toBeVisible();

    await page.locator('#brand-name').fill('Kaveri Herbals');
    await page.locator('#brand-category').fill('Wellness');
    await page.locator('#brand-location').fill('Bengaluru');
    await page.locator('#btn-save-brand').click();

    await expect(page.getByRole('heading', { name: 'Kaveri Herbals' })).toBeVisible();

    await page.locator('#btn-new-campaign').click();
    await page.locator('#campaign-title').fill('Monsoon Launch');
    await page.locator('#campaign-budget').fill('150000');
    await page.locator('#campaign-objective').fill('Grow D2C trial orders across South India');
    await page.locator('#campaign-niches').fill('wellness, skincare');
    await page.locator('#campaign-start').fill('2027-06-01');
    await page.locator('#campaign-end').fill('2027-06-30');
    await page.locator('#btn-save-campaign').click();

    await expect(page.getByText('Monsoon Launch')).toBeVisible();
    await expect(page.getByText('₹1,50,000').first()).toBeVisible();

    await page.getByRole('button', { name: 'Archive' }).first().click();
    await expect(page.getByText('Campaign archived.')).toBeVisible();

    await page.locator(isMobile ? '#nav-mobile-account' : '#nav-desktop-account').click();
    await expect(page.getByRole('heading', { name: /active sessions/i })).toBeVisible();
    await page.locator('#btn-account-logout').click();
    await expect(page.locator('#tab-auth-login')).toBeVisible();
  });

  test('completes real Creator registration, onboarding, self-reported social account, and sanitized public preview', async ({
    page,
    isMobile,
  }) => {
    test.skip(!hasLiveDb, 'Requires DATABASE_URL pointing to PostgreSQL.');

    const suffix = `${isMobile ? 'm' : 'd'}${Date.now()}`;
    await page.goto('/auth');
    await page.locator('#tab-auth-register').click();
    await page.locator('#btn-role-creator').click();
    await page.locator('#reg-name').fill('E2E Creator');
    await page.locator('#reg-email').fill(`e2e-creator-${suffix}@example.in`);
    await page.locator('#reg-password').fill('StrongCreatorPass123');
    await page.locator('#btn-submit-register').click();

    await expect(page.getByRole('heading', { name: /set up your creator profile/i })).toBeVisible();

    await page.locator('#creator-handle').fill(`rohan.${suffix}`);
    await page.locator('#creator-name').fill('Rohan Verma');
    await page.locator('#creator-city').fill('Jaipur');
    await page.locator('#creator-niches').fill('travel, photography');
    await page.locator('#creator-audience-size').fill('8500');
    await page.locator('#creator-contact-phone').fill('+91 90000 12345');
    await page.locator('#creator-base-rate').fill('12000');
    await page.locator('#btn-save-creator').click();

    await expect(page.getByRole('heading', { name: 'Rohan Verma' })).toBeVisible();

    await page.locator('#social-username').fill(`rohan.${suffix}`);
    await page.locator('#social-followers').fill('8500');
    await page.locator('#btn-save-social').click();

    await expect(
      page.getByText(/8,500 followers \(self-reported\) · Not OAuth verified/i),
    ).toBeVisible();

    await page.locator('#btn-public-preview').click();
    await expect(page.getByText(/private fields stripped/i)).toBeVisible();
    const previewText = await page
      .locator('section', { hasText: 'Public Profile Preview' })
      .innerText();
    expect(previewText).not.toContain('+91 90000 12345');
    expect(previewText).not.toContain(`e2e-creator-${suffix}@example.in`);
  });

  test('completes Brand Marketing Copilot chat, saved strategy inspection, human approval review, and run history', async ({
    page,
    isMobile,
  }) => {
    test.skip(!hasLiveDb, 'Requires DATABASE_URL pointing to PostgreSQL.');

    const suffix = `${isMobile ? 'm' : 'd'}${Date.now()}`;
    await page.goto('/auth');
    await page.locator('#tab-auth-register').click();
    await page.locator('#btn-role-brand_owner').click();
    await page.locator('#reg-name').fill('E2E Copilot Owner');
    await page.locator('#reg-email').fill(`e2e-copilot-${suffix}@example.in`);
    await page.locator('#reg-password').fill('StrongCopilotPass123');
    await page.locator('#btn-submit-register').click();

    await page.locator('#brand-name').fill('Malabar Coffee Co');
    await page.locator('#brand-category').fill('Beverages');
    await page.locator('#brand-location').fill('Kochi');
    await page.locator('#btn-save-brand').click();
    await expect(page.getByRole('heading', { name: 'Malabar Coffee Co' })).toBeVisible();

    await page.locator('#btn-open-copilot').click();
    await expect(page.getByRole('heading', { name: 'AI Marketing Copilot' })).toBeVisible();
    await expect(page.getByText(/simulated demo mode/i)).toBeVisible();

    await page
      .locator('#copilot-prompt')
      .fill('Plan a 30-day specialty coffee launch across Instagram with Hinglish hooks.');
    await page.locator('#copilot-budget').fill('80000');
    await page.locator('#btn-send-copilot').click();

    await expect(page.getByText(/saved structured strategy draft/i)).toBeVisible();
    await expect(page.getByText('₹80,000').first()).toBeVisible();

    // Inspect saved strategy
    await page.locator('#tab-copilot-strategies').click();
    await expect(page.getByText(/Malabar Coffee Co — Marketing Strategy/i)).toBeVisible();
    await expect(page.getByText(/ASCI Influencer Advertising Guidelines/i)).toBeVisible();

    // Approve first consequential action & reject second
    await page.locator('#tab-copilot-approvals').click();
    await page.getByRole('button', { name: 'Approve' }).first().click();
    await expect(page.getByText(/action marked approved/i)).toBeVisible();
    await page.getByRole('button', { name: 'Reject' }).first().click();
    await expect(page.getByText(/action rejected/i)).toBeVisible();

    // Confirm orchestration run history recorded
    await page.locator('#tab-copilot-agents').click();
    await expect(page.getByText(/recent orchestration runs/i)).toBeVisible();
    await expect(page.getByText('brand.get_context (executed)')).toBeVisible();
  });
});
