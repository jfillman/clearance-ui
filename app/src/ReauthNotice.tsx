import { useEffect, useState } from 'react';
import { makeStyles } from '@material-ui/core/styles';
import type { Theme } from '@material-ui/core/styles';
import { Button, fontBody, fontScale, useClearanceTokens, type ClearanceTokens } from '../../src/kit';
import type { ReauthState } from './transport';

// The notice for a step-up sign-in: the core refused a write because the sign-in is too old. The page does not leave
// until the person has read why and pressed Continue; the refused write is not replayed, so the notice says they will
// need to repeat it. Amber warn tint, the family's colour for "needs your attention".

export const REAUTH_MESSAGE = 'Sign in again to confirm this action; you will come back here and need to repeat it.';

const useStyles = makeStyles<Theme, { t: ClearanceTokens }>(() => ({
  notice: {
    display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: '12px 24px', fontFamily: fontBody, fontSize: fontScale.md,
    background: ({ t }) => t.amberSoft, color: ({ t }) => t.amberInk, borderBottom: ({ t }) => `1px solid ${t.amberLine}`,
  },
  text: { flex: 1, minWidth: 240 },
}));

export function ReauthNotice({ reauth }: { reauth: ReauthState }) {
  const t = useClearanceTokens();
  const c = useStyles({ t });
  const [pending, setPending] = useState(reauth.pending());
  useEffect(() => {
    setPending(reauth.pending());
    return reauth.subscribe(() => setPending(reauth.pending()));
  }, [reauth]);
  if (!pending) return null;
  return (
    <div className={c.notice} role="alert">
      <span className={c.text}>{REAUTH_MESSAGE}</span>
      <Button variant="primary" autoFocus onClick={reauth.proceed}>
        Continue
      </Button>
    </div>
  );
}
