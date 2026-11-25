// Smoke tests for the Lead Desk, run on a local copy (data stays in the test browser).
import { test, expect } from '@playwright/test';

const tabs = page => page.locator('#tabs button').evaluateAll(bs => bs.map(b => b.dataset.v));

async function loginAdmin(page, password = 'sapain123') {
  await page.goto('/#today');
  await expect(page.getByRole('heading', { name: "Who's logging in?" })).toBeVisible();
  await page.locator('[data-act=login-step][data-s=admin]').click();
  await page.locator('#pw-create, #pw-login').waitFor();
  if (await page.locator('#pw-create').count()) {
    await page.fill('#pw-new', password);
    await page.fill('#pw-new2', password);
    await page.locator('#pw-create button[type=submit]').click();
  } else {
    await page.fill('#pw-in', password);
    await page.locator('#pw-login button[type=submit]').click();
  }
  await expect(page.locator('.login-wrap')).toHaveCount(0);
}

test('nothing is visible before logging in', async ({ page }) => {
  await page.goto('/#dashboard');
  await expect(page.locator('.login-wrap')).toBeVisible();
  await expect(page.locator('#main')).toHaveText('');
});

test('admin creates a password, then sees the admin pages', async ({ page }) => {
  await loginAdmin(page);
  expect(await tabs(page)).toEqual(expect.arrayContaining(['dashboard', 'insights', 'setup']));
  await expect(page.locator('.who-me')).toContainText('Admin');
});

test('a wrong admin password is refused', async ({ page }) => {
  await loginAdmin(page);
  await page.locator('[data-act=logout]').click();
  await page.locator('[data-act=login-step][data-s=admin]').click();
  await page.locator('#pw-login').waitFor();
  await page.fill('#pw-in', 'not-the-password');
  await page.locator('#pw-login button[type=submit]').click();
  await expect(page.locator('.login-err')).toHaveText('That password is not right.');
  await expect(page.locator('.login-wrap')).toBeVisible();
});

test('a counsellor logs in by name, sees the Counselor Reminder, and no admin pages', async ({ page }) => {
  await page.goto('/#today');
  await page.locator('[data-act=login-step][data-s=counsellor]').click();
  await page.locator('[data-act=login-as]').first().click();
  await expect(page.getByRole('heading', { name: 'Counselor Reminder' })).toBeVisible();
  await page.locator('#daily-ok').click();
  await expect(page.locator('.modal.daily')).toHaveCount(0);
  const t = await tabs(page);
  expect(t).toContain('today');
  expect(t).not.toContain('dashboard');
  expect(t).not.toContain('setup');
});

test('an admin can add a lead and find it in the CRM sheet', async ({ page }) => {
  await loginAdmin(page);
  await page.evaluate(() => { S.me = activeCounsellors()[0].id; renderAll(); });
  await page.locator('[data-act=add]').first().click();
  await page.fill('#ad-name', 'Test Student');
  await page.fill('#ad-phone', '9847000001');
  await page.locator('#add-form button[type=submit]').click();
  await page.evaluate(() => goView('leads'));
  await expect(page.locator('#main')).toContainText('Test Student');
});
