import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { makeStyles } from '@material-ui/core/styles';
import type { Theme } from '@material-ui/core/styles';
import { Button, FilterSelect, fontBody, fontScale, ProductMark, useClearanceRead, useClearanceTokens, useMountedNow, type ClearanceTokens } from '../../src/kit';
import { OPEN_UNKNOWN_TITLE, useOpenExceptionCount } from '../../src';
import type { WebSession } from './session';

// The shell's chrome: the product mark, one link per Clearance page, the app picker (which stands where Backstage's
// catalog stands: it scopes the pages that take an app) and who is signed in. The router owns the page; `?app=` is the
// picked app and rides along every nav link, so the pages and a pasted URL agree.

export const PAGES = [
  { path: '/clearances', label: 'Clearances' },
  { path: '/evidence', label: 'Evidence' },
  { path: '/coverage', label: 'Coverage' },
  { path: '/attestations', label: 'Attestations' },
  { path: '/map', label: 'Map' },
  { path: '/policy', label: 'Policy' },
] as const;

// Below NAV_BREAKPOINT the pages and the picker fold into a menu under the bar, so the bar is the product mark and one
// button at phone width instead of a row that runs off the screen.
const NAV_BREAKPOINT = 900;
const narrow = `@media (max-width: ${NAV_BREAKPOINT - 1}px)`;

const useStyles = makeStyles<Theme, { t: ClearanceTokens }>(() => ({
  bar: {
    display: 'flex', alignItems: 'center', gap: 20, padding: '0 24px', minHeight: 52, background: ({ t }) => t.panel, borderBottom: ({ t }) => `1px solid ${t.line}`, fontFamily: fontBody, position: 'sticky', top: 0, zIndex: 10,
    [narrow]: { flexWrap: 'wrap', gap: 0, padding: '0 16px' },
  },
  brand: { display: 'flex', alignItems: 'center', gap: 8, color: ({ t }) => t.textHi, fontSize: fontScale.lg, fontWeight: 600, textDecoration: 'none', [narrow]: { height: 52 } },
  toggle: { display: 'none', [narrow]: { display: 'inline-flex', marginLeft: 'auto' } },
  menu: {
    display: 'flex', alignItems: 'center', gap: 20, flex: 1, minWidth: 0, alignSelf: 'stretch',
    [narrow]: { display: 'none', flexDirection: 'column', alignItems: 'stretch', flexBasis: '100%', gap: 12, padding: '4px 0 14px' },
  },
  menuOpen: { [narrow]: { display: 'flex' } },
  nav: { display: 'flex', alignItems: 'stretch', gap: 4, height: '100%', flex: 1, minWidth: 0, [narrow]: { flexDirection: 'column', height: 'auto', gap: 0 } },
  link: {
    display: 'flex', alignItems: 'center', padding: '0 12px', color: ({ t }) => t.textLo, fontSize: fontScale.md, textDecoration: 'none', borderBottom: '2px solid transparent', marginBottom: -1,
    '&:hover': { color: ({ t }) => t.textHi },
    [narrow]: { padding: '10px 4px', marginBottom: 0, borderBottom: 'none', borderLeft: '2px solid transparent' },
  },
  active: { color: ({ t }) => t.textHi, borderBottomColor: ({ t }) => t.amber, [narrow]: { borderBottomColor: 'transparent', borderLeftColor: ({ t }) => t.amber, paddingLeft: 10 } },
  right: { display: 'flex', alignItems: 'center', gap: 14, color: ({ t }) => t.textLo, fontSize: fontScale.sm, [narrow]: { flexWrap: 'wrap' } },
}));

/** The apps Clearance has seen a change for: GET /v1/clearances/counts?by=app. */
function useApps(): string[] {
  const read = useClearanceRead();
  const [apps, setApps] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    read
      .get<{ items: Array<{ key: string | null; count: number }> }>('/v1/clearances/counts', { by: 'app' })
      .then(r => live && setApps(r.items.map(i => i.key).filter((k): k is string => !!k).sort()))
      .catch(() => live && setApps([]));
    return () => {
      live = false;
    };
  }, [read]);
  return apps;
}

export function AppPicker() {
  const apps = useApps();
  const [params, setParams] = useSearchParams();
  const app = params.get('app') ?? '';
  const options = [{ value: '', label: 'All apps' }, ...(app && !apps.includes(app) ? [{ value: app, label: app }] : []), ...apps.map(a => ({ value: a, label: a }))];
  return (
    <FilterSelect
      label="App"
      value={app}
      options={options}
      onChange={v => {
        const next = new URLSearchParams(params);
        if (v) next.set('app', v);
        else next.delete('app');
        setParams(next);
      }}
    />
  );
}

export function TopNav({ session, onSignOut }: { session: WebSession | null; onSignOut: () => void }) {
  const t = useClearanceTokens();
  const c = useStyles({ t });
  const { search, pathname } = useLocation();
  const app = new URLSearchParams(search).get('app');
  const keep = app ? `?app=${encodeURIComponent(app)}` : '';
  const navigate = useNavigate();
  const open = useOpenExceptionCount(useMountedNow());
  const [menu, setMenu] = useState(false);
  // A page picked from the menu closes it.
  useEffect(() => setMenu(false), [pathname]);
  return (
    <header className={c.bar}>
      <a className={c.brand} href="/clearances" onClick={e => { e.preventDefault(); navigate(`/clearances${keep}`); }}>
        <ProductMark product="clearance" size={24} /> Clearance
      </a>
      <span className={c.toggle}>
        <Button small aria-expanded={menu} aria-controls="clearance-menu" onClick={() => setMenu(m => !m)}>{menu ? 'Close' : 'Menu'}</Button>
      </span>
      <div id="clearance-menu" className={`${c.menu} ${menu ? c.menuOpen : ''}`}>
      <nav className={c.nav} aria-label="Clearance pages">
        {PAGES.map(p => (
          <NavLink key={p.path} to={`${p.path}${keep}`} onClick={() => setMenu(false)} className={({ isActive }) => `${c.link} ${isActive ? c.active : ''}`}>
            {p.label}
            {p.path === '/coverage' && (open.failed || open.count) ? <span title={open.failed ? OPEN_UNKNOWN_TITLE : undefined} aria-label={open.failed ? ', open exceptions unknown' : `, ${open.count} open exceptions`} style={{ marginLeft: 6, fontVariantNumeric: 'tabular-nums' }}>{open.failed ? '?' : open.count}</span> : null}
          </NavLink>
        ))}
      </nav>
      <div className={c.right}>
        <AppPicker />
        {session && <span>{session.user}</span>}
        {session && <Button small onClick={onSignOut}>Sign out</Button>}
      </div>
      </div>
    </header>
  );
}
