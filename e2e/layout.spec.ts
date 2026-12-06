import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

// Every page of the shell, at a phone width and at a desktop width, over the fake transport. The failure this exists to
// catch is page-level horizontal overflow: the page, not a table inside its own scroll container, is wider than the
// viewport. The check measures the document, so overflow hidden away on the body would not pass it.

const WIDTHS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 800 },
];

interface Case {
  name: string;
  url: string;
  /** A control to press before measuring (a tab inside the page). */
  press?: string;
  /** Something the page must show, so an error or empty page cannot pass as "no overflow". */
  expect: RegExp;
}

const PAGES: Case[] = [
  { name: 'clearances', url: '/clearances', expect: /payments-settlement-service/ },
  { name: 'clearance-detail', url: '/clearances?change=ch-1', expect: /database-credentials-primary/ },
  { name: 'evidence', url: '/evidence', expect: /airframe\.deployment\.restart/ },
  { name: 'coverage-open', url: '/coverage?tab=open', expect: /AuthorizeSecurityGroupIngress/ },
  { name: 'coverage-not-attributed', url: '/coverage?tab=not-attributed', expect: /Seen, not attributed/ },
  { name: 'coverage-limits', url: '/coverage?tab=limits', expect: /Named limits/ },
  { name: 'attestations', url: '/attestations', expect: /payments-settlement-service/ },
  { name: 'attestation-detail', url: '/attestations?change=ch-1', expect: /ch-1/ },
  { name: 'map', url: '/map', expect: /gate-api/ },
  { name: 'map-target', url: '/map?target=gate-api-prod', expect: /gate-api/ },
  { name: 'policy-runtime-rules', url: '/policy', expect: /no-production-writes/ },
  { name: 'policy-tool-rules', url: '/policy', press: 'Tool rules', expect: /airframe\.deployment\.restart/ },
];

const SHOTS = process.env.LAYOUT_SHOTS;

async function overflow(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    // The widest element that sticks out of the viewport, for the failure message.
    const out: string[] = [];
    document.querySelectorAll<HTMLElement>('body *').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > root.clientWidth + 1) {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const o = getComputedStyle(p).overflowX;
          if (o === 'auto' || o === 'scroll' || o === 'hidden') return; // inside its own scroll container
        }
        out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.split(/\s+/)[0]}` : ''} right=${Math.round(r.right)}`);
      }
    });
    return { scrollWidth: root.scrollWidth, clientWidth: root.clientWidth, bodyScrollWidth: document.body.scrollWidth, culprits: out.slice(0, 5) };
  });
}

for (const w of WIDTHS) {
  test.describe(`${w.name} (${w.width}px)`, () => {
    test.use({ viewport: { width: w.width, height: w.height } });
    for (const c of PAGES) {
      test(`${c.name} has no page-level horizontal overflow`, async ({ page }) => {
        await page.goto(c.url);
        if (c.press) await page.getByRole('button', { name: new RegExp(c.press) }).first().click();
        await expect(page.locator('main')).toContainText(c.expect, { timeout: 15_000 });
        await page.waitForLoadState('networkidle');
        const m = await overflow(page);
        if (SHOTS) {
          mkdirSync(SHOTS, { recursive: true });
          await page.screenshot({ path: `${SHOTS}/${c.name}-${w.width}.png`, fullPage: true });
        }
        expect(m.scrollWidth, `document is ${m.scrollWidth}px in a ${m.clientWidth}px viewport; wide elements: ${m.culprits.join(', ')}`).toBeLessThanOrEqual(m.clientWidth);
        expect(m.bodyScrollWidth, `body is ${m.bodyScrollWidth}px in a ${m.clientWidth}px viewport`).toBeLessThanOrEqual(m.clientWidth);
      });
    }
  });
}
