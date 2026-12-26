/**
 * Pure CASSIE vocabulary checker & loop token metadata helper for SCP:SL 15.0.
 * Zero React/DOM dependencies so it is directly unit-testable with node:test.
 */

export interface CassieTokenCheck {
  raw: string;
  normalized: string;
  status: 'valid' | 'control' | 'placeholder' | 'unknown';
  suggestions?: string[];
  note?: string;
}

export interface CassieCheckResult {
  tokens: CassieTokenCheck[];
  unknownTokens: CassieTokenCheck[];
  placeholderTokens: CassieTokenCheck[];
  validCount: number;
  totalSpeakable: number;
}

export interface LoopContext {
  kind: 'forEach' | 'loop';
  source?: string;
  varName?: string;
  start?: number;
  step?: number;
  count?: number;
}

export interface LoopTokenInfo {
  token: string;
  meaning: string;
}

export function getLoopTokensForContext(ctx: LoopContext): LoopTokenInfo[] {
  if (ctx.kind === 'loop') {
    return [
      { token: '[loopIndex]', meaning: 'Iteration # (0..N-1)' },
      { token: '[loopValue]', meaning: `Value (${ctx.varName || 'i'}: start + index × step)` },
    ];
  }
  const src = ctx.source || 'playerEffects';
  switch (src) {
    case 'playerEffects':
      return [
        { token: '[loopIndex]', meaning: '1..N' },
        { token: '[loopItem]', meaning: 'Effect name' },
        { token: '[loopValue]', meaning: 'Intensity' },
        { token: '[loopDuration]', meaning: 'Duration (s)' },
      ];
    case 'playerItems':
    case 'pickups':
      return [
        { token: '[loopIndex]', meaning: '1..N' },
        { token: '[loopItem]', meaning: 'ItemType' },
        { token: '[loopValue]', meaning: 'Serial' },
        { token: '[loopDuration]', meaning: 'Custom ID' },
      ];
    case 'rooms':
      return [
        { token: '[loopIndex]', meaning: '1..N' },
        { token: '[loopItem]', meaning: 'RoomName' },
        { token: '[loopValue]', meaning: 'Zone' },
        { token: '[loopDuration]', meaning: 'GameObject' },
      ];
    case 'doors':
      return [
        { token: '[loopIndex]', meaning: '1..N' },
        { token: '[loopItem]', meaning: 'Door name' },
        { token: '[loopValue]', meaning: 'Zone' },
        { token: '[loopDuration]', meaning: 'IsOpened' },
      ];
    case 'spectators':
      return [
        { token: '[loopIndex]', meaning: '1..N' },
        { token: '[loopItem]', meaning: 'Nickname' },
        { token: '[loopValue]', meaning: 'PlayerId' },
        { token: '[loopDuration]', meaning: 'Role' },
      ];
    case 'customClassPlayers':
      return [
        { token: '[loopIndex]', meaning: '1..N' },
        { token: '[loopItem]', meaning: 'Nickname' },
        { token: '[loopValue]', meaning: 'HP' },
        { token: '[loopDuration]', meaning: 'Custom Role ID' },
      ];
    default:
      return [
        { token: '[loopIndex]', meaning: '1..N' },
        { token: '[loopItem]', meaning: 'Nickname' },
        { token: '[loopValue]', meaning: 'HP' },
        { token: '[loopDuration]', meaning: 'Role' },
      ];
  }
}

export const CASSIE_COMMON_MISTAKES: Record<string, string> = {
  scps: 'scp',
  mtf: 'mobile task force',
  ntf: 'nine tailed fox',
  ci: 'chaos insurgency',
  dclass: 'classd',
  'd-class': 'classd',
  class_d: 'classd',
  lcz: 'light containment zone',
  hcz: 'heavy containment zone',
  ez: 'entrance zone',
  sec: 'seconds',
  secs: 'seconds',
  min: 'minutes',
  mins: 'minutes',
  hr: 'hour',
  hrs: 'hours',
  hp: 'health',
  decon: 'decontamination',
  evac: 'evacuation',
  detonated: 'detonation',
  cuffed: 'contained',
  killed: 'terminated',
  dead: 'terminated',
  died: 'terminated',
  players: 'personnel',
  player: 'subject',
  guards: 'facility guard',
  scientists: 'science personnel',
  zombies: 'scp 0 4 9 2',
  zombie: 'scp 0 4 9 2',
  peanut: 'scp 1 7 3',
  shyguy: 'scp 0 9 6',
  larry: 'scp 1 0 6',
  doctor: 'scp 0 4 9',
  dog: 'scp 9 3 9',
  computer: 'scp 0 7 9',
  skeleton: 'scp 3 1 1 4',
  warn: 'warning',
  msg: 'message',
  sys: 'system',
  cmd: 'command',
  dmg: 'damage',
  ammo: 'weapons',
  gen: 'generator',
  gens: 'generators',
  ok: 'operational',
};

/**
 * Curated SCP:SL CASSIE built-in vocabulary (case-insensitive).
 * Covers core numbers, NATO alphabet, letters, SCP designations, facility terms,
 * announcement phrasing, and standard sound cues. Note: rare/new 15.0 words can
 * always be verified in-game using the Remote Admin command `cassiewords`.
 */
export const CASSIE_VALID_WORDS: ReadonlySet<string> = new Set([
  // Single letters
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
  'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  // NATO phonetic
  'nato_a', 'nato_b', 'nato_c', 'nato_d', 'nato_e', 'nato_f', 'nato_g', 'nato_h', 'nato_i',
  'nato_j', 'nato_k', 'nato_l', 'nato_m', 'nato_n', 'nato_o', 'nato_p', 'nato_q', 'nato_r',
  'nato_s', 'nato_t', 'nato_u', 'nato_v', 'nato_w', 'nato_x', 'nato_y', 'nato_z',
  // Numbers & ordinals
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10',
  '11', '12', '13', '14', '15', '16', '17', '18', '19', '20',
  '30', '40', '50', '60', '70', '80', '90',
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy',
  'eighty', 'ninety', 'hundred', 'thousand', 'million', 'first', 'second', 'third',
  // Sound effects / bells
  'bell_start', 'bell_end', 'cassie_sl', 'siren', 'xmas_bouncy', 'xmas_jingle', 'xmas_epsilon',
  // SCP designations
  'scp', 'scp_049', 'scp_079', 'scp_096', 'scp_106', 'scp_173', 'scp_939', 'scp_3114', 'scp_953',
  '049', '079', '096', '106', '173', '939', '3114', '953',
  '018', '207', '244', '268', '330', '500', '914', '1344', '1576', '1853', '2176',
  // Common articles, pronouns, prepositions, verbs
  'all', 'an', 'and', 'any', 'are', 'as', 'at', 'be', 'been', 'being', 'but', 'by',
  'can', 'do', 'for', 'from', 'get', 'has', 'have', 'in', 'into', 'is', 'it', 'its',
  'may', 'more', 'must', 'no', 'not', 'now', 'of', 'off', 'on', 'or', 'out', 'over',
  'please', 'should', 'that', 'the', 'their', 'there', 'this', 'to', 'under', 'up',
  'was', 'were', 'will', 'with', 'within', 'without', 'you', 'your',
  // Core CASSIE announcement vocabulary
  'abort', 'aborted', 'access', 'accounted', 'activate', 'activated', 'activation',
  'active', 'activity', 'advised', 'affected', 'alert', 'alive', 'alpha', 'anomalous',
  'anomaly', 'area', 'armory', 'arrived', 'assigned', 'attempt', 'attention',
  'authorized', 'auto', 'automatic', 'automated', 'auxiliary', 'awaiting',
  'backup', 'bio', 'biohazard', 'blackout', 'blast', 'blue', 'body', 'breach',
  'breached', 'break', 'broadcast', 'building', 'bypass',
  'cancel', 'cancelled', 'capture', 'captured', 'cassie', 'casualties', 'category',
  'cause', 'caution', 'cease', 'cell', 'cells', 'central', 'chamber', 'change',
  'changed', 'chaos', 'check', 'checkpoint', 'checkpoints', 'class', 'classd',
  'classified', 'clear', 'cleared', 'close', 'closed', 'code', 'combat', 'command',
  'commencing', 'communications', 'complete', 'completed', 'compromised', 'condition',
  'confirmed', 'confirm', 'connection', 'contain', 'contained', 'containment',
  'control', 'corridor', 'countdown', 'critical', 'current', 'currently',
  'damage', 'damaged', 'danger', 'data', 'deactivated', 'deactivation',
  'decryption', 'decontamination', 'defense', 'delay', 'delayed', 'denied',
  'department', 'deployed', 'deployment', 'designated', 'designation', 'destroy',
  'destroyed', 'destruction', 'detected', 'detection', 'detonate', 'detonating',
  'detonation', 'device', 'directive', 'disabled', 'disarmed', 'disconnect',
  'disconnected', 'dispatched', 'district', 'division', 'doctor', 'door', 'doors',
  'down', 'drone', 'dropped', 'due', 'duration', 'during',
  'electrical', 'elevator', 'elevators', 'eliminated', 'emergency', 'enabled',
  'end', 'engaged', 'engaging', 'engine', 'engineering', 'entered', 'entering',
  'entity', 'entrance', 'epsilon', 'equipment', 'error', 'escape', 'escaped',
  'escaping', 'estimated', 'ethics', 'evacuate', 'evacuating', 'evacuation',
  'event', 'exceeded', 'exit', 'exiting', 'external', 'extraction',
  'facility', 'failed', 'failure', 'fault', 'female', 'field', 'final', 'fire',
  'floor', 'following', 'force', 'forces', 'found', 'foundation', 'fox', 'from',
  'full', 'functional',
  'gate', 'gates', 'generator', 'generators', 'global', 'go', 'green', 'group',
  'guard', 'guards', 'gun', 'guns',
  'has', 'have', 'hazard', 'hazardous', 'head', 'health', 'heavy', 'heli',
  'helicopter', 'help', 'here', 'hid', 'high', 'hold', 'hostile', 'hostiles',
  'hour', 'hours', 'human', 'humans', 'humeshield',
  'id', 'identified', 'identity', 'immediately', 'imminent', 'in', 'inbound',
  'incident', 'incoming', 'increase', 'increased', 'infection', 'information',
  'initial', 'initiate', 'initiated', 'initiating', 'insurgency', 'insurgents',
  'integrity', 'intelligence', 'intercom', 'internal', 'intruder', 'intruders',
  'investigation', 'isolated',
  'jam', 'keycard', 'kill', 'keter',
  'lab', 'laboratory', 'last', 'launch', 'left', 'level', 'life', 'lifeforms',
  'light', 'lights', 'limit', 'line', 'live', 'local', 'located', 'location',
  'lock', 'lockdown', 'locked', 'locking', 'lost', 'low', 'lower',
  'main', 'maintenance', 'male', 'malfunction', 'manual', 'maximum', 'medical',
  'medkit', 'member', 'members', 'message', 'micro', 'military', 'minimum',
  'minute', 'minutes', 'missing', 'mission', 'mobile', 'mode', 'module', 'monitor',
  'monitoring', 'movement', 'multiple',
  'name', 'near', 'nearest', 'negative', 'network', 'new', 'next', 'nine', 'no',
  'nominal', 'none', 'normal', 'north', 'notice', 'now', 'nuclear', 'number',
  'numbers',
  'object', 'objective', 'objectives', 'occult', 'office', 'officer', 'officers',
  'offline', 'omega', 'online', 'open', 'opened', 'opening', 'operating',
  'operation', 'operational', 'operative', 'operatives', 'orange', 'order', 'orders',
  'outside', 'overcharge', 'override', 'overriding',
  'panic', 'password', 'pending', 'perimeter', 'permission', 'personnel', 'phase',
  'pitch', 'platform', 'point', 'position', 'possible', 'power', 'prepare',
  'preparing', 'present', 'primary', 'priority', 'private', 'procedure', 'proceed',
  'process', 'processing', 'progress', 'protocol', 'protocols', 'purge',
  'quarantine', 'queue',
  'radiation', 'radio', 'reached', 'reactivated', 'reactor', 'ready', 'reason',
  'reboot', 'received', 'recontain', 'recontained', 'recontainment', 'red',
  'reentry', 'reinforcements', 'release', 'released', 'remain', 'remaining',
  'remote', 'remove', 'removed', 'repair', 'repeat', 'report', 'reporting',
  'request', 'requested', 'required', 'rerouting', 'reset', 'response', 'restart',
  'restarted', 'restore', 'restored', 'restricted', 'resume', 'resumed', 'retreat',
  'return', 'returning', 'room', 'rooms', 'route', 'routine',
  'safe', 'safety', 'scan', 'scanning', 'schedule', 'scheduled', 'science',
  'scientist', 'sealed', 'secondary', 'seconds', 'section', 'sector', 'secure',
  'secured', 'security', 'self', 'senior', 'sensor', 'sensors', 'sequence',
  'sergeant', 'server', 'service', 'shelter', 'shield', 'shutdown', 'shutting',
  'signal', 'site', 'situation', 'south', 'spawn', 'special', 'squad', 'staff',
  'standby', 'start', 'started', 'starting', 'state', 'station', 'status', 'stay',
  'stop', 'stopped', 'storage', 'strike', 'subject', 'subjects', 'sublevel',
  'substation', 'success', 'successful', 'successfully', 'supply', 'support',
  'surface', 'surveillance', 'survivor', 'survivors', 'suspended', 'system',
  'systems',
  'tactical', 'tailed', 'target', 'targets', 'task', 'team', 'teams', 'technical',
  'termination', 'terminated', 'tesla', 'test', 'testing', 'threat', 'threats',
  'time', 'timeout', 'timer', 'tminus', 'total', 'tracking', 'transfer',
  'transmission', 'transport', 'tunnel', 'type',
  'unable', 'unauthorized', 'uncontained', 'underground', 'underway', 'unit',
  'units', 'unknown', 'unlock', 'unlocked', 'unlocking', 'unsecured', 'until',
  'update', 'updated', 'upper', 'urgent', 'use', 'using',
  'valid', 'ventilation', 'verification', 'verified', 'vessel', 'victory',
  'violation', 'virus', 'voice', 'voltage',
  'wait', 'waiting', 'warhead', 'warning', 'weapon', 'weapons', 'west', 'white',
  'working',
  'yellow', 'yield',
  'zone', 'zones',
]);

const CONTROL_TAG_RE = /^(\.|\.g\d+|pitch_\d*\.?\d+|yield_\d*\.?\d+|jam_\d+_\d+|bell_start|bell_end)$/i;
const PLACEHOLDER_RE = /^[\[{][^\s\]}]+[\]}]$/;
const SCP_CODE_RE = /^scp[_-]?\d{2,4}$/i;
const PURE_NUMBER_RE = /^\d+(\.\d+)?$/;

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[n];
}

export function suggestCassieWords(word: string): string[] {
  const low = word.toLowerCase();
  const out: string[] = [];
  const mapped = CASSIE_COMMON_MISTAKES[low];
  if (mapped) out.push(mapped);

  if (low.length >= 2) {
    const scored: Array<{ w: string; d: number }> = [];
    for (const candidate of CASSIE_VALID_WORDS) {
      if (candidate.length < 2 || candidate === low || candidate === mapped) continue;
      if (candidate.startsWith(low) && candidate.length - low.length <= 4) {
        scored.push({ w: candidate, d: 1 });
        continue;
      }
      const d = levenshtein(low, candidate);
      if (d <= (low.length <= 4 ? 1 : 2)) {
        scored.push({ w: candidate, d });
      }
    }
    scored.sort((a, b) => a.d - b.d || a.w.length - b.w.length);
    for (const s of scored) {
      if (!out.includes(s.w)) out.push(s.w);
      if (out.length >= 3) break;
    }
  }
  return out.slice(0, 3);
}

/**
 * Splits a CASSIE message into tokens and classifies each as valid, control tag,
 * dynamic placeholder, or unknown (likely skipped silently in SCP:SL).
 */
export function checkCassieMessage(raw: string): CassieCheckResult {
  const parts = String(raw || '')
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const tokens: CassieTokenCheck[] = [];
  const unknownTokens: CassieTokenCheck[] = [];
  const placeholderTokens: CassieTokenCheck[] = [];
  let validCount = 0;
  let totalSpeakable = 0;

  for (const part of parts) {
    if (CONTROL_TAG_RE.test(part)) {
      tokens.push({ raw: part, normalized: part.toLowerCase(), status: 'control' });
      continue;
    }
    if (PLACEHOLDER_RE.test(part)) {
      const tok: CassieTokenCheck = {
        raw: part,
        normalized: part,
        status: 'placeholder',
        note: 'Dynamic value resolved at runtime (non-dictionary words may be skipped).',
      };
      tokens.push(tok);
      placeholderTokens.push(tok);
      continue;
    }
    const stripped = part.replace(/^[,;:!?()]+|[,;:!?().]+$/g, '');
    if (!stripped) {
      tokens.push({ raw: part, normalized: part, status: 'control' });
      continue;
    }
    totalSpeakable++;
    const low = stripped.toLowerCase();
    if (CASSIE_VALID_WORDS.has(low) || SCP_CODE_RE.test(low) || PURE_NUMBER_RE.test(low)) {
      validCount++;
      tokens.push({ raw: part, normalized: low, status: 'valid' });
    } else {
      const tok: CassieTokenCheck = {
        raw: part,
        normalized: low,
        status: 'unknown',
        suggestions: suggestCassieWords(low),
      };
      tokens.push(tok);
      unknownTokens.push(tok);
    }
  }

  return { tokens, unknownTokens, placeholderTokens, validCount, totalSpeakable };
}

/**
 * Replaces the first matching occurrence of `oldToken` in a whitespace-delimited
 * CASSIE message with `replacement`.
 */
export function replaceCassieToken(raw: string, oldToken: string, replacement: string): string {
  const parts = String(raw || '').split(/(\s+)/);
  let replaced = false;
  return parts
    .map((p) => {
      if (!replaced && p === oldToken) {
        replaced = true;
        return replacement;
      }
      return p;
    })
    .join('');
}
