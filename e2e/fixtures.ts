import type { FakeCall } from '../src';
import { fixture as mapFixture } from '../src/views/map/testFixture';

// Data for the layout harness. It is deliberately awkward: long identifiers, long paths, many objects and wide rows, because
// layout that only fits tidy data is not tested. Shapes follow the API as the views' own tests use it.

export const session = { user: 'user:dana', csrf: 'x', expires: '2099-01-01T00:00:00Z', auth_time: '2099-01-01T00:00:00Z', gateway: false };

const LONG_REPO = 'example-organisation/gitops-payments-settlement-service-with-a-long-name';
const LONG_PATH = 'clusters/production-eu-west/namespaces/app-payments-settlement-service-production/values-override.yaml';
const DIGEST = 'c'.repeat(64);

const change = (id: string, over: Record<string, unknown> = {}) => ({
  id, app: 'payments-settlement-service', env: 'production', cluster: 'production-eu-west', repo: LONG_REPO, pr: 7, head: 'a'.repeat(40), base: 'b'.repeat(40),
  target: `${LONG_REPO}#7@aaaaaaa`, proposer: 'user:dana', proposer_kind: 'person', agent: null, owner: 'group:default/team-payments-settlement',
  tree_digest: DIGEST, paths: [LONG_PATH, `${LONG_PATH}.second`], lines_changed: 3,
  objects: [
    { apiVersion: 'v1', kind: 'Secret', namespace: 'app-payments-settlement-service-production', name: 'database-credentials-primary', op: 'changed', fields: ['/data/password', '/data/username'], images: [], digest: 'd' },
    { apiVersion: 'apps/v1', kind: 'Deployment', namespace: 'app-payments-settlement-service-production', name: 'settlement-worker', op: 'changed', fields: ['/spec/template/spec/containers/0/image'], images: [`registry.example.com/payments/settlement-worker@sha256:${DIGEST}`], digest: 'e' },
  ],
  checks: { ci: 'pass', provenance: 'not-agent', render: 'ok' }, policy_version: 'baseline-2026-10-31', repo_policy_digest: null, tier: 3,
  reasons: [{ subject: 'Secret app-payments-settlement-service-production/database-credentials-primary', rule: 'kind:Secret', tier: 3 }],
  requirement: { owner: 1, outside: 1, ownerGroup: 'group:default/team-payments-settlement', outsideGroups: ['group:default/platform-administrators'] },
  state: 'holding', approvals: [{ person: 'user:erin', via: 'production-eu-west/app-portal/portal', role: 'owner', at: '2026-10-31T19:00:00Z' }],
  cleared_by: null, deny_reason: null, denied_by: null, superseded_by: null, created_at: '2026-10-31T18:00:00Z', updated_at: '2026-10-31T19:00:00Z',
  expires_at: '2099-11-07T18:00:00Z', decided_at: null, registered_by: 'app-payments-cicd/pipeline-runner',
  attestation: { digest: `sha256:${DIGEST}`, backend: 'keyless', key_id: 'key-a', outcome_seq: 42, record_seq: 101, rekor_log_index: 41872035, created_at: '2026-10-31T19:30:00Z', verification: null },
  ...over,
});
const changes = [change('ch-1'), change('ch-2', { app: 'gate-api', state: 'cleared', cleared_by: 'policy', tier: 1 }), change('ch-3', { state: 'denied', deny_reason: 'out of window', denied_by: 'user:sam' })];

const item = (seq: number, over: Record<string, unknown> = {}) => ({
  seq, ts: '2026-11-12T10:00:00Z', source: 'cloudtrail', coverage: 'out-of-band-detected', resource: 'security-group/web-ingress-production-eu-west-0123456789abcdef', api: 'AuthorizeSecurityGroupIngress', tier: 2, assessment: null,
  cause: null, resolution: null, resolution_seq: null, resolved_at: null, resolved_by: null, source_verified: true, ...over,
});
const statement = () => ({
  scope: 'acct-1', from: '2026-11-05T12:00:00Z', to: '2026-11-12T12:00:00Z', state: 'degraded', clean: false, truncated: false, text: '',
  cleared_and_verified: { count: 4, by_coverage: {}, items: [], truncated: false },
  seen_not_cleared: {
    count: 3, by_coverage: { 'out-of-band-detected': 2, 'observed-not-attributed': 1 }, truncated: false,
    items: [item(9723), item(9724, { coverage: 'observed-not-attributed', resource: 'role/ci' }), item(9725, { monitoring_protection: true, resource: 'trail/main' })],
  },
  could_not_see: { seconds: 600, audit_gaps: [{ seq: 41, source: 'cloudtrail', state: 'blind', reason: 'delivery stopped', ts: '2026-11-10T03:00:00Z' }], segments: [{ source: 'cloudtrail', state: 'degraded', reason: 'reported', from: '2026-11-12T09:30:00Z', to: '2026-11-12T12:00:00Z', seconds: 600, seq: 3 }] },
  health: { sources: [{ source: 'cloudtrail', state: 'degraded', now: 'degraded', stale: false, failed_checks: ['delivery-lag'], last_seq: 3, last_ts: '2026-11-12T11:55:00Z', blind_seconds: 0, degraded_seconds: 600 }] },
  source_integrity: { observations: 3, verified: 3, unverified: 0, verified_by_record: 3, verified_later: 0 },
});

const evidence = (seq: number, over: Record<string, unknown> = {}) => ({
  seq, ts: '2026-11-12T10:00:00Z', task_id: 't-1', session: 's-1', parent: null, principal: 'agent:release-assistant-with-a-long-name', agent: 'release-assistant-with-a-long-name',
  tool: 'airframe.deployment.restart.with.a.very.long.suffix.name', tier: 2, decision: 'allow', rule: null, target: 'github://example-organisation/gitops-payments/apps/payments/overlays/production',
  args_sha256: DIGEST, result: 'ok', app: 'payments-settlement-service', schema: 'v1', boundary: 'runtime', coverage: 'authorized-and-verified', verified: [], claimed: [],
  prev_hash: 'e'.repeat(64), hash: 'f'.repeat(64), assurance: 'checkpointed', ...over,
});
const evidenceRows = [evidence(3), evidence(2, { decision: 'deny', rule: 'R014-no-production-writes-outside-the-change-window', tier: 3 }), evidence(1, { tool: 'k8s.read', tier: 0 })];

const agents = [{
  name: 'release-assistant-with-a-long-name', description: 'Prepares releases.', runsIn: 'cluster', kind: 'task', owner: 'group:default/team-payments-settlement', identity: { type: 'sa', serviceAccount: 'release-assistant' },
  tierCeiling: 2, tools: ['k8s.read', 'airframe.deployment.restart.with.a.very.long.suffix.name'], models: ['model-a'],
  limits: { ttl_minutes: 30, tool_calls: 100, github_calls: 50, open_prs: 2, model_tokens: 100000, children: 0 }, network: 'none', compute: 'small',
  repos: { allow: [LONG_REPO] }, triggers: [], runtime: { framework: 'x', sandbox: 'y', image: null }, scopes: {},
}];

const policy = {
  rules: [{ id: 'R014', name: 'no-production-writes-outside-the-change-window', expression: 'tool.startsWith("airframe.") && env == "production" && !within_window(now)', message: 'Production writes are held to the change window.', hint: 'Ask in the change channel.', order: 14, pack: 'core' }],
  tools: [{ name: 'airframe.deployment.restart.with.a.very.long.suffix.name', tier: '2', summary: 'Restarts a deployment.', required_args: ['application', 'environment', 'repository_full_name'], target: 'github://o/r/apps/x/overlays/production', propose_only: false, writes_files: false, github_cost: 1 }],
  packs: ['core'],
};

const attestationRow = {
  change_id: 'ch-1', app: 'payments-settlement-service', env: 'production', cluster: 'production-eu-west', release_id: 'rel-1', tree_digest: `sha256:${DIGEST}`,
  signed_at: '2026-11-12T19:00:00Z', digest: `sha256:${'d'.repeat(64)}`, backend: 'keyless', key_id: 'key-a', rekor_log_index: 41872035, rekor_uuid: 'u', outcome_seq: 1, record_seq: 101, verification: null,
};

const counts = (items: Array<{ key: string; count: number }>) => ({ items, total: items.reduce((n, i) => n + i.count, 0) });

export function answer({ path, query }: FakeCall): unknown {
  const by = query?.by;
  if (path === '/v1/clearance-policy') return { version: 'baseline-2026-10-31', maxLinesTier1: 250, approvers: { '2': { owner: 1, outside: 0 }, '3': { owner: 1, outside: 1 } }, outsideGroups: [], ttlDays: 7, repoPolicy: null };
  if (path === '/v1/clearances/counts') {
    if (by === 'app') return counts([{ key: 'payments-settlement-service', count: 4 }, { key: 'gate-api', count: 2 }]);
    if (by === 'tier') return counts([{ key: '3', count: 2 }, { key: '1', count: 6 }]);
    if (by === 'cleared_by') return counts([{ key: 'policy', count: 5 }, { key: 'people', count: 2 }]);
    if (by === 'env') return counts([{ key: 'production', count: 3 }]);
    return counts([{ key: 'holding', count: 1 }, { key: 'denied', count: 1 }, { key: 'cleared', count: 1 }]);
  }
  if (path === '/v1/clearances') return { items: changes, next: null };
  if (path.endsWith('/records')) return { items: [{ seq: 48231, hash: 'a'.repeat(64), tool: 'deploy.request', ts: '2026-10-31T18:00:00Z', principal: 'app-payments-cicd/pipeline-runner', record: { change: 'ch-1', note: 'x'.repeat(200) } }], next: null };
  const one = /^\/v1\/clearances\/([^/]+)$/.exec(path);
  if (one) return changes.find(c => c.id === decodeURIComponent(one[1]));
  if (path === '/v1/attestation-config') return { verifiable: false, modes: ['keyless'], rekor_url: 'https://rekor.example', rekor_entry_url: 'https://rekor.example/e/{log_index}', key_ids: ['key-a'], verify_commands: [] };
  if (path === '/v1/attestations') return { items: [attestationRow, { ...attestationRow, change_id: 'ch-2', record_seq: 102, outcome_seq: 2 }], next: null };
  if (path === '/v1/evidence') return { items: evidenceRows, next: null };
  if (path === '/v1/evidence/counts') {
    if (by === 'decision') return counts([{ key: 'allow', count: 2 }, { key: 'deny', count: 1 }]);
    if (by === 'coverage') return counts([{ key: 'authorized-and-verified', count: 3 }]);
    return counts([{ key: 'R014', count: 1 }]);
  }
  if (path === '/v1/agents') return { items: agents };
  if (path === '/v1/policy') return policy;
  if (path === '/v1/map') return mapFixture();
  if (path === '/scopes' || path === '/v1/scopes') return { scopes: ['acct-1'], source: 'config' };
  if (path.startsWith('/v1/coverage')) return statement();
  if (path === '/v1/observations/health') return { items: [{ seq: 60, ts: '2026-11-12T11:00:00Z', scope: 'acct-1', source: { name: 'cloudtrail' }, health: { state: 'degraded', checks: [{ name: 'delivery-lag', ok: false }] } }], next: null };
  if (path === '/v1/observations') return { items: [{ seq: 9723, ts: '2026-11-12T10:00:00Z', actor: { subject: 'arn:aws:iam::1:user/dana' }, action: { verb: 'create', api: 'AuthorizeSecurityGroupIngress' } }], next: null };
  if (path === '/v1/exceptions') return { items: [{ seq: 700, ts: '2026-11-12T08:00:00Z', tool: 'deploy.exception', app: 'gate-api', destination: { cluster: 'cluster-a' }, exception: { kind: 'drift', actor: 'user:x', detail: 'replicas 2 -> 5, with a long explanation that runs on' } }], next: null };
  return undefined;
}
