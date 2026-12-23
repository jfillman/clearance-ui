import { act, fireEvent, render, screen } from '@testing-library/react';
import { createFakeTransport } from '../../src';
import { MemoryRouter } from 'react-router-dom';
import { Shell } from './Shell';
import { REAUTH_MESSAGE } from './ReauthNotice';
import { createShellTransport } from './transport';
import type { WebSession } from './session';

const session: WebSession = { user: 'user:dana', csrf: 'x', expires: '2026-11-13T20:00:00Z', auth_time: '2026-11-13T19:00:00Z', gateway: false };
const reauthUrl = '/auth/login?reauth=1&max_age=300&return=%2Fclearances';

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }),
  });
});

function shellOn(status: number) {
  const assigned: string[] = [];
  const fetch = (async (url: string) => {
    const reauth = url !== '/auth/session' && status === 401;
    return {
      ok: status === 200 || url === '/auth/session',
      status: url === '/auth/session' ? 200 : status,
      headers: { get: (k: string) => (reauth && k === 'X-Clearance-Reauth' ? reauthUrl : null) },
      json: async () => (url === '/auth/session' ? session : {}),
      text: async () => '{}',
    };
  }) as any;
  return { shell: createShellTransport({ fetch, navigator: { assign: u => assigned.push(u) }, returnTo: () => '/clearances' }), assigned };
}

async function mount(shell: ReturnType<typeof createShellTransport>) {
  await act(async () => {
    render(<Shell transport={createFakeTransport(() => undefined)} session={async () => session} reauth={shell.reauth} router={b => <MemoryRouter initialEntries={['/clearances']}>{b}</MemoryRouter>} />);
  });
}

it('shows no notice until a write is refused for a stale sign-in', async () => {
  const { shell } = shellOn(401);
  await mount(shell);
  expect(screen.queryByText(REAUTH_MESSAGE)).toBeNull();
});

it('a step-up refusal shows why in a notice, stays on the page, and follows the sign-in only on Continue', async () => {
  const { shell, assigned } = shellOn(401);
  await mount(shell);
  await act(async () => {
    await shell.transport.post('/v1/clearances/c1/clear').catch(() => undefined);
  });
  expect(screen.getByText(REAUTH_MESSAGE).closest('[role=alert]')).toBeTruthy();
  expect(assigned).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(assigned).toEqual([reauthUrl]);
  expect(screen.queryByText(REAUTH_MESSAGE)).toBeNull();
});
