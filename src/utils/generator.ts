import { defaultDisplayKitCanvas, getItemKind, PALETTE_MAP, VANILLA_FIREARM_MAX_MAG } from '../data/catalog';
import type {
  AllMappings,
  ApiTarget,
  BlockNode,
  CompareOp,
  Diagnostic,
  DisplayKitCanvasConfig,
  DisplayKitElement,
  EditorSettings,
  EventMapping,
  MappingProfile,
  OperandSource,
  ProjectState,
  StringSegment,
} from '../types/blocks';
import { checkCassieMessage } from './cassieWords';
import { DEFAULT_SETTINGS, resolveDisplayKitAbsEdges } from './state';

export interface GenerationResult {
  code: string;
  className: string;
  diagnostics: Diagnostic[];
}

export function getEditorBrandName(_target?: ApiTarget): string {
  return 'SCP:SL LabAPI Editor';
}

export function sanitizeIdentifier(raw: string, fallback = 'MyPlugin'): string {
  const cleaned = (raw || '').replace(/[^A-Za-z0-9_]/g, '');
  if (!cleaned) return fallback;
  return /^[0-9]/.test(cleaned) ? `P_${cleaned}` : cleaned;
}

function sanitizeVar(raw: string, fallback = 'var1'): string {
  return `v_${sanitizeIdentifier(raw, fallback)}`;
}

function sanitizeStrVar(raw: string, fallback = 'text'): string {
  return `s_${sanitizeIdentifier(raw, fallback)}`;
}

function esc(s: string): string {
  return `"${String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '').replace(/\n/g, '\\n')}"`;
}

function toInt(v: unknown, fallback: number, min: number, max: number): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function toFloatStr(v: unknown, fallback = 0): string {
  const n = Number(v);
  return `${Number.isFinite(n) ? n : fallback}f`;
}

function hexToUnityColor(hex: string, alphaPct = 100): string {
  const clean = (hex || '#000000').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  const r = Number((((n >> 16) & 255) / 255).toFixed(2));
  const g = Number((((n >> 8) & 255) / 255).toFixed(2));
  const b = Number(((n & 255) / 255).toFixed(2));
  const a = Number((Math.max(0, Math.min(100, alphaPct)) / 100).toFixed(2));
  return `new Color(${r}f, ${g}f, ${b}f, ${a}f)`;
}

function renderSnippet(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
}

const VALID_DK_FONTS = new Set([
  'RobotoRegular',
  'RobotoMedium',
  'RobotoBold',
  'RobotoBoldItalic',
  'RobotoLight',
  'RobotoThin',
  'RobotoItalic',
  'RobotoMonoRegular',
  'RobotoMonoBold',
]);
const VALID_DK_ANCHORS = new Set([
  'UpperLeft', 'UpperCenter', 'UpperRight',
  'MiddleLeft', 'MiddleCenter', 'MiddleRight',
  'LowerLeft', 'LowerCenter', 'LowerRight',
]);
const VALID_DK_ALIGNS = new Set(['FlexStart', 'Center', 'FlexEnd', 'Stretch']);
const VALID_DK_JUSTIFY = new Set(['FlexStart', 'Center', 'FlexEnd', 'SpaceBetween', 'SpaceAround']);
const PER_PLAYER_PLACEHOLDER_RE = /[\[{](player|role|customClass|customRole|hp|maxHp|ahp|targetPlayer|targetRole|targetCustomRole)[\]}]/i;
const TARGET_PLACEHOLDER_RE = /[\[{](targetPlayer|targetRole|targetCustomRole)[\]}]/i;

function mapDisplayKitFont(font: string | undefined): string {
  if (!font || font === 'RobotoBlack') return 'RobotoBold';
  return VALID_DK_FONTS.has(font) ? font : 'RobotoBold';
}
function safeDisplayKitAnchor(anchor: string | undefined): string {
  return anchor && VALID_DK_ANCHORS.has(anchor) ? anchor : 'MiddleCenter';
}
function safeDisplayKitAlign(align: string | undefined): string {
  return align && VALID_DK_ALIGNS.has(align) ? align : 'Center';
}
function safeDisplayKitJustify(justify: string | undefined): string {
  return justify && VALID_DK_JUSTIFY.has(justify) ? justify : 'Center';
}

/** Order DisplayKit elements so parents are always declared before children. */
function orderDisplayKitElements(elements: DisplayKitElement[]): DisplayKitElement[] {
  const enabled = elements.filter((el) => el.enabled);
  const byId = new Map(enabled.map((el) => [el.id, el]));
  const ordered: DisplayKitElement[] = [];
  const visited = new Set<string>();
  const visiting = new Set<string>();

  const visit = (el: DisplayKitElement) => {
    if (visited.has(el.id)) return;
    if (visiting.has(el.id)) return;
    visiting.add(el.id);
    const parent = el.parentId ? byId.get(el.parentId) : undefined;
    if (parent && parent.kind === 'frame' && parent.id !== el.id) {
      visit(parent);
    }
    visiting.delete(el.id);
    visited.add(el.id);
    ordered.push(el);
  };

  enabled.forEach(visit);
  return ordered;
}

export function generatePluginCode(
  project: ProjectState,
  mappings: AllMappings,
  settings: EditorSettings = DEFAULT_SETTINGS,
): GenerationResult {
  const profile: MappingProfile = mappings.labapi;
  const isLabApi = true;
  const className = sanitizeIdentifier(project.name, 'MyPlugin');
  const diagnostics: Diagnostic[] = [];
  let diagSeq = 0;
  const diag = (severity: Diagnostic['severity'], message: string, blockId?: string) => {
    diagnostics.push({ id: `diag_${++diagSeq}`, severity, message, blockId });
  };

  // Feature flags (only emit helpers actually used)
  let usesDisplayKit = false;
  let usesTargets = false;
  let usesLog = false;
  let usesCoroutines = false;
  let usesRoleCounts = false;
  let usesFormatText = false;
  let usesCustomItems = false;
  let usesItemGlow = false;
  let usesKeycard = false;
  let usesFirearm = false;
  let usesFirearmDamage = false;
  let usesFirearmMagCap = false;
  let usesInfiniteAmmo = false;
  let usesJailbird = false;
  let usesJailbirdNoCharge = false;
  let usesJailbirdInfinite = false;
  let usesCharge = false;
  let usesClearInv = false;
  let usesAmmo = false;
  let usesRemoveItem = false;
  let usesDetain = false;
  let usesCustomClasses = false;
  let usesStatHelper = false;
  let usesHealKill = false;
  let usesEffects = false;
  let usesPlayerFlag = false;
  let usesTeleport = false;
  let usesScale = false;
  let usesTag = false;
  let usesFfRules = false;
  let usesFfAllowOrMult = false;
  let usesMute = false;
  let usesKickBan = false;
  let usesWave = false;
  let usesWaveInfo = false;
  let usesWaveFilter = false;
  let usesWarhead = false;
  let usesDecon = false;
  let usesCleanup = false;
  let usesCassie = false;
  let usesLights = false;
  let usesDoors = false;
  let usesWebhook = false;
  let usesWriteLog = false;
  let usesRunCommand = false;
  let usesForEach = false;
  let usesForEachEffects = false;
  let usesCustomRoleEvents = false;
  let usesCustomItemEvents = false;
  let usesPlayerGroups = false;
  let usesCommands = false;
  let usesKeybinds = false;
  let usesAttackerTarget = false;
  let usesDummy = false;
  let usesSpecialChargeHook = false;
  let usesMicroHidChargePoll = false;
  let usesHitGuard = false;
  let usesCustomRoleClearOnDeath = false;
  let usesCustomRoleClearOnRoleChange = false;
  let glowIntervalSeconds = 3;
  let usesForEachRooms = false;
  let usesForEachDoors = false;
  let usesForEachPickups = false;
  let usesTeamHelper = false;
  const seenKeybindIds = new Set<number>();

  const numVars = new Set<string>();
  const strVars = new Set<string>();
  const scannedTexts: string[] = [];
  const INVENTORY_ACTION_TYPES = new Set([
    'actGiveItem',
    'actGiveCustomItem',
    'actClearInventory',
    'actRemoveItem',
    'actAmmo',
  ]);
  const containsInventoryAction = (nodes: BlockNode[]): boolean => {
    for (const n of nodes) {
      if (INVENTORY_ACTION_TYPES.has(n.type)) return true;
      if (n.body?.length && containsInventoryAction(n.body)) return true;
      if (n.elseIfs?.some((br) => br.body?.length && containsInventoryAction(br.body))) return true;
      if (n.elseBody?.length && containsInventoryAction(n.elseBody)) return true;
    }
    return false;
  };

  const markText = (txt: string) => {
    if (!txt) return;
    scannedTexts.push(txt);
    if (/[\[{](player|targetPlayer|role|targetRole|customClass|customRole|targetCustomRole|hp|maxHp|ahp|time|roundTime|online|playersOnline|SCPsLeft|humansLeft|specCount|loopItem|loopIndex|loopValue|loopDuration|str:|var:)[\]}]?/i.test(txt)) {
      usesFormatText = true;
      usesRoleCounts = true;
    }
  };
  const checkOperand = (src?: OperandSource, val?: string) => {
    if (src === 'variable' && val) numVars.add(sanitizeVar(val));
    if (src && ['scpsLeft', 'humansLeft', 'onlinePlayers', 'spectatorsCount', 'roundMinutes'].includes(src)) {
      usesRoleCounts = true;
    }
    if (src && ['waveTokensMtf', 'waveTokensChaos', 'waveInfluenceMtf', 'waveInfluenceChaos', 'waveTimerMtf', 'waveTimerChaos'].includes(src)) {
      usesWaveInfo = true;
    }
    if (src === 'playerGroupCount') {
      usesPlayerGroups = true;
    }
  };
  const markSmartText = (node: BlockNode, fallback: string) => {
    markText(fallback);
    if (node.advancedText && node.segments?.length) {
      usesFormatText = true;
      usesRoleCounts = true;
      node.segments.forEach((seg) => {
        if (seg.kind === 'ifElse') {
          checkOperand(seg.leftType, seg.leftValue);
          checkOperand(seg.rightType, seg.rightValue);
          markText(seg.thenText || '');
          markText(seg.elseText || '');
        } else {
          markText(seg.text || '');
        }
      });
    }
  };

  // Scan tree
  const scan = (nodes: BlockNode[], hasPlayer: boolean, hasAttacker = false) => {
    for (const node of nodes) {
      const def = PALETTE_MAP[node.type];
      if (!def) continue;
      const v = node.values;
      if (v.target === 'group') {
        usesPlayerGroups = true;
        usesTargets = true;
      } else if (v.target === 'customClass') {
        usesCustomClasses = true;
        usesTargets = true;
      } else if (v.target === 'attacker') {
        usesAttackerTarget = true;
        usesTargets = true;
        if (!hasAttacker) {
          diag('error', 'Target "Attacker / Shooter" only works inside a Hit / Hurt / Death event.', node.id);
        }
      }

      switch (node.type) {
        case 'evPlayerLifecycle': {
          const ev = String(v.event || 'join');
          if (ev === 'spawn' && containsInventoryAction(node.body)) {
            usesCoroutines = true;
          }
          if (ev.startsWith('customRole')) {
            usesCustomClasses = true;
            usesCustomRoleEvents = true;
          }
          scan(node.body, true, ev === 'hurt' || ev === 'death' || ev === 'customRoleDeath');
          break;
        }
        case 'evRoundLifecycle':
          scan(node.body, false, false);
          break;
        case 'evFacilityEvent': {
          const fev = String(v.event || 'warheadStarted');
          const wf = String(v.waveFilter || 'any');
          if ((fev === 'waveRespawning' || fev === 'waveRespawned') && wf !== 'any') {
            usesWaveFilter = true;
          }
          scan(node.body, false, false);
          break;
        }
        case 'evItemClass': {
          const isCustomMode = v.matchMode === 'custom';
          if (isCustomMode || String(v.customId || '').trim()) {
            usesCustomItems = true;
            usesCustomItemEvents = true;
          }
          if (isCustomMode && !String(v.customId || '').trim()) {
            diag('error', 'Item Trigger is set to Custom Item mode with an empty custom_id.', node.id);
          }
          const isHit = String(v.action || 'used') === 'hit';
          if (isHit) usesHitGuard = true;
          scan(node.body, true, isHit);
          break;
        }
        case 'evCustomFirearmHit':
          usesCustomItems = true;
          usesCustomItemEvents = true;
          usesHitGuard = true;
          if (!String(v.customId || '').trim()) {
            diag('error', 'When Shot by Custom Firearm requires a custom_id (cannot be empty).', node.id);
          }
          scan(node.body, true, true);
          break;
        case 'evSpecialItem':
          usesLog = true;
          if (isLabApi && String(v.action || 'fired') === 'charged') {
            usesSpecialChargeHook = true;
            if (String(v.item || 'Jailbird') === 'MicroHID') {
              usesMicroHidChargePoll = true;
              usesCoroutines = true;
            }
          }
          scan(node.body, true, String(v.action || 'fired') === 'hit');
          break;
        case 'evCommand': {
          usesLog = true;
          usesCommands = true;
          const cmdName = String(v.commandName ?? v.command ?? '').trim().replace(/^[./]+/, '');
          if (!cmdName || /\s/.test(cmdName) || !/[A-Za-z0-9]/.test(cmdName)) {
            diag('error', `Command Trigger has an invalid command name "${cmdName || '(empty)'}" (must be non-empty with no spaces).`, node.id);
          }
          scan(node.body, true, false);
          break;
        }
        case 'evKeybind': {
          usesLog = true;
          usesKeybinds = true;
          diag(
            'warning',
            'SCP:SL 15.0 caveat: The new game UI has the Server-Specific settings tab greyed out, so players cannot bind or trigger server keybindings in-game.',
            node.id,
          );
          const rawKbId = Number(v.settingId);
          if (!Number.isFinite(rawKbId) || rawKbId < 1) {
            diag('error', 'Key Press Trigger Setting ID must be a positive integer (>= 1).', node.id);
          }
          const kbId = toInt(v.settingId, 101, 1, 999999);
          if (seenKeybindIds.has(kbId)) {
            diag('error', `Duplicate Key Press Trigger ID ${kbId}. Each keybind must use a unique ID or one will overwrite the other.`, node.id);
          }
          seenKeybindIds.add(kbId);
          usesCoroutines = true;
          scan(node.body, true, false);
          break;
        }
        case 'actBroadcast':
          usesTargets = true;
          markSmartText(node, String(v.message || ''));
          break;
        case 'actDisplayKit': {
          usesDisplayKit = true;
          usesTargets = true;
          usesFormatText = true;
          usesRoleCounts = true;
          usesLog = true;
          const dkAction = String(v.action || 'show');
          const dkName = String(v.canvasName || '').trim();
          if (!dkName) {
            diag('error', 'DisplayKit block is missing a Canvas Name.', node.id);
          }
          if (dkAction === 'show' || dkAction === 'edit') {
            const enabledCount = (node.displayElements || []).filter((el) => el.enabled).length;
            if (enabledCount === 0) {
              diag('error', `DisplayKit "${dkName || '(unnamed)'}" has 0 enabled elements to render.`, node.id);
            }
          }
          if (Number(v.duration ?? 0) > 0 && (dkAction === 'show' || dkAction === 'edit')) usesCoroutines = true;
          const isGlobalCanvas = String(v.target || 'wholeServer') === 'wholeServer';
          if (isGlobalCanvas && (dkAction === 'show' || dkAction === 'edit')) {
            const hasPerPlayerTok = (node.displayElements || []).some((el) => el.enabled && PER_PLAYER_PLACEHOLDER_RE.test(el.text || ''));
            if (hasPerPlayerTok) {
              diag('warning', 'Global DisplayKit canvas uses per-player placeholders ([player], [hp], [role], etc.). Rendering per-player instead so every viewer sees their own data.', node.id);
            }
          }
          (node.displayElements || []).forEach((el) => markText(el.text));
          break;
        }
        case 'actGiveItem': {
          usesTargets = true;
          usesLog = true;
          const itemId = String(v.item || '');
          const kind = getItemKind(itemId);
          if (kind === 'firearm') {
            usesFirearm = true;
            usesCoroutines = true;
            if (Math.abs(Number(v.damageMult ?? 1) - 1) > 0.001) usesFirearmDamage = true;
            const magCap = Number(v.maxMagAmmo ?? 0);
            if (magCap > 0) {
              usesFirearmMagCap = true;
              const vanillaMax = VANILLA_FIREARM_MAX_MAG[itemId];
              if (vanillaMax && magCap > vanillaMax) {
                diag('error', `Mag Cap ${magCap} exceeds ${itemId}'s max vanilla capacity (${vanillaMax}). LabAPI FirearmItem.MaxAmmo is read-only and cannot be raised above vanilla.`, node.id);
              } else {
                diag('info', 'LabAPI FirearmItem.MaxAmmo is read-only. Mag Cap clamps below vanilla max only.', node.id);
              }
            }
            if (String(v.attMode || 'keep') === 'code' && !/^\d+$/.test(String(v.attCode || '').trim())) {
              diag('error', 'Firearm attachment mode is "code" but the attachment code is empty or not a valid unsigned integer.', node.id);
            }
            if (v.infiniteAmmo) usesInfiniteAmmo = true;
          } else if (kind === 'jailbird') {
            usesJailbird = true;
            if (v.disableCharge) usesJailbirdNoCharge = true;
            if (v.infiniteDurability) usesJailbirdInfinite = true;
            if (v.infiniteDurability) usesCoroutines = true;
          } else if (kind === 'charge') {
            usesCharge = true;
          } else if (kind === 'customKeycard') {
            usesKeycard = true;
          }
          break;
        }
        case 'actClearInventory':
          usesTargets = true;
          usesClearInv = true;
          break;
        case 'actRemoveItem':
          usesTargets = true;
          usesRemoveItem = true;
          break;
        case 'actDetain':
          usesTargets = true;
          usesDetain = true;
          break;
        case 'actAmmo':
          usesTargets = true;
          usesAmmo = true;
          break;
        case 'actGiveCustomItem': {
          usesTargets = true;
          usesCustomItems = true;
          usesLog = true;
          if (v.mode === 'keycard') {
            usesKeycard = true;
          } else {
            const itemId = String(v.item || '');
            const kind = getItemKind(itemId);
            if (kind === 'firearm') {
              usesFirearm = true;
              usesCoroutines = true;
              if (Math.abs(Number(v.damageMult ?? 1) - 1) > 0.001) usesFirearmDamage = true;
              const magCap = Number(v.maxMagAmmo ?? 0);
              if (magCap > 0) {
                usesFirearmMagCap = true;
                const vanillaMax = VANILLA_FIREARM_MAX_MAG[itemId];
                if (vanillaMax && magCap > vanillaMax) {
                  diag('error', `Mag Cap ${magCap} exceeds ${itemId}'s max vanilla capacity (${vanillaMax}). LabAPI FirearmItem.MaxAmmo is read-only and cannot be raised above vanilla.`, node.id);
                } else {
                  diag('info', 'LabAPI FirearmItem.MaxAmmo is read-only. Mag Cap clamps below vanilla max only.', node.id);
                }
              }
              if (String(v.attMode || 'keep') === 'code' && !/^\d+$/.test(String(v.attCode || '').trim())) {
                diag('error', 'Custom firearm attachment mode is "code" but the attachment code is empty or not a valid unsigned integer.', node.id);
              }
              if (v.infiniteAmmo) usesInfiniteAmmo = true;
            } else if (kind === 'jailbird') {
              usesJailbird = true;
              if (v.disableCharge) usesJailbirdNoCharge = true;
              if (v.infiniteDurability) {
                usesJailbirdInfinite = true;
                usesCoroutines = true;
              }
            } else if (kind === 'charge') {
              usesCharge = true;
            }
          }
          if (v.glowEnabled) {
            usesItemGlow = true;
            usesCoroutines = true;
            if (String(v.glowMode || 'event') === 'interval') {
              const rate = Math.max(0.5, Math.min(30, Number(v.glowRefreshRate ?? 3) || 3));
              glowIntervalSeconds = Math.min(glowIntervalSeconds, rate);
            }
            if (!String(v.customId || '').trim()) {
              diag('error', 'Give Custom Item has glow enabled with an empty custom_id.', node.id);
            }
          }
          break;
        }
        case 'actSetItemGlow':
          usesCustomItems = true;
          usesItemGlow = true;
          usesCoroutines = true;
          usesLog = true;
          if (String(v.glowMode || 'event') === 'interval') {
            const rate = Math.max(0.5, Math.min(30, Number(v.glowRefreshRate ?? 3) || 3));
            glowIntervalSeconds = Math.min(glowIntervalSeconds, rate);
          }
          if (!String(v.customId || '').trim()) {
            diag('error', 'Set Custom Item Glow requires a non-empty custom_id.', node.id);
          }
          break;
        case 'actAssignCustomClass':
          usesTargets = true;
          usesCustomClasses = true;
          usesCustomRoleEvents = true;
          usesClearInv = true;
          usesAmmo = true;
          usesTag = true;
          usesTeleport = true;
          usesCoroutines = true;
          usesLog = true;
          if (v.clearOnDeath !== false) usesCustomRoleClearOnDeath = true;
          if (v.clearOnRoleChange !== false) usesCustomRoleClearOnRoleChange = true;
          break;
        case 'actClearCustomClass':
          usesTargets = true;
          usesCustomClasses = true;
          usesTag = true;
          break;
        case 'actChangeRole':
          usesTargets = true;
          break;
        case 'actModifyStat': {
          usesTargets = true;
          const op = String(v.op || 'set');
          const st = String(v.stat || 'health');
          if (op === 'heal' || op === 'hurt' || (st === 'health' && (op === 'add' || op === 'remove'))) {
            usesHealKill = true;
          } else if (st === 'staminaUsage' || st === 'staminaRegen') {
            usesStatHelper = true;
            diag(
              'error',
              `Modify Stat uses "${st === 'staminaUsage' ? 'Stamina Drain ×' : 'Stamina Regen ×'}" (${st === 'staminaUsage' ? 'StaminaUsageMultiplier' : 'StaminaRegenMultiplier'}), which is EXILED-only and does not exist on LabAPI 15.0 Player. Use "Stamina (0-1)" or status effects (Invigorated / Exhausted / MovementBoost) instead.`,
              node.id,
            );
          } else if (st.startsWith('stamina')) usesStatHelper = true;
          break;
        }
        case 'actKill':
          usesTargets = true;
          usesHealKill = true;
          break;
        case 'actModifyEffect':
          usesTargets = true;
          usesEffects = true;
          break;
        case 'actPlayerFlag':
          usesTargets = true;
          usesPlayerFlag = true;
          break;
        case 'actTeleport':
          usesTargets = true;
          usesTeleport = true;
          break;
        case 'actSetScale':
          usesTargets = true;
          usesScale = true;
          break;
        case 'actSetTag':
          usesTargets = true;
          usesTag = true;
          markSmartText(node, String(v.text || ''));
          break;
        case 'actFriendlyFireRule':
          usesFfRules = true;
          usesLog = true;
          if (String(v.mode || 'deny') !== 'deny') usesFfAllowOrMult = true;
          if (v.attackerScope === 'customClass' || v.victimScope === 'customClass') usesCustomClasses = true;
          if ((v.attackerScope === 'player' || v.victimScope === 'player') && !hasPlayer) {
            diag('warning', 'Friendly Fire Rule uses "Event Player" inside a playerless event; it will not match any player.', node.id);
          }
          break;
        case 'actMute':
          usesTargets = true;
          usesMute = true;
          break;
        case 'actKickBan':
          usesTargets = true;
          usesKickBan = true;
          break;
        case 'actSpawnDummy':
          usesDummy = true;
          usesTeleport = true;
          usesCoroutines = true;
          usesLog = true;
          break;
        case 'actSpawnWave':
          usesWave = true;
          usesLog = true;
          break;
        case 'actWaveInfo':
          usesWaveInfo = true;
          usesLog = true;
          if (v.op === 'read') numVars.add(sanitizeVar(String(v.targetVar || 'waveInfo')));
          break;
        case 'actWarhead':
          usesWarhead = true;
          usesLog = true;
          break;
        case 'actDecontamination':
          usesDecon = true;
          usesLog = true;
          break;
        case 'actCleanup':
          usesCleanup = true;
          usesLog = true;
          break;
        case 'actCassie': {
          usesCassie = true;
          const rawCassie = String(v.message || '');
          markSmartText(node, rawCassie);
          markText(String(v.customSubtitle || ''));
          if (!node.advancedText && rawCassie.trim()) {
            const check = checkCassieMessage(rawCassie);
            if (check.unknownTokens.length > 0) {
              const preview = check.unknownTokens.slice(0, 5).map((t) => `"${t.raw}"`).join(', ');
              const extra = check.unknownTokens.length > 5 ? ` (+${check.unknownTokens.length - 5} more)` : '';
              diag(
                'warning',
                `CASSIE may skip unrecognized word(s): ${preview}${extra}. Verify in-game with the "cassiewords" Remote Admin command.`,
                node.id,
              );
            }
          }
          break;
        }
        case 'actClearCassie':
          usesCassie = true;
          break;
        case 'actLights':
          usesLights = true;
          usesLog = true;
          break;
        case 'actDoors':
          usesDoors = true;
          usesLog = true;
          break;
        case 'ctlIf': {
          const checkCondMode = (mode: string, lt?: OperandSource, lv?: string, rt?: OperandSource, rv?: string) => {
            if (mode === 'compare') {
              checkOperand(lt, lv);
              checkOperand(rt, rv);
            } else if (mode === 'playerCustomRole') {
              usesCustomClasses = true;
            } else if (mode === 'playerTeam') {
              usesTeamHelper = true;
            } else if (mode === 'customItemHeld') {
              usesCustomItems = true;
            } else if (mode === 'effectActive') {
              usesEffects = true;
            } else if (mode === 'playerFlag') {
              usesPlayerFlag = true;
            } else if (mode === 'inPlayerGroup') {
              usesPlayerGroups = true;
            } else if (mode === 'roundActive') {
              usesRoleCounts = true;
            } else if (mode === 'warheadActive') {
              usesWarhead = true;
            } else if (mode === 'deconActive') {
              usesDecon = true;
            }
          };
          checkCondMode(String(v.condMode || 'compare'), v.leftType as OperandSource, String(v.leftValue || ''), v.rightType as OperandSource, String(v.rightValue || ''));
          if (v.secondJoin && v.secondJoin !== 'none') {
            checkCondMode(
              String(v.secondCondMode || 'compare'),
              v.secondLeftType as OperandSource,
              String(v.secondLeftValue || ''),
              v.secondRightType as OperandSource,
              String(v.secondRightValue || ''),
            );
          }
          scan(node.body, hasPlayer, hasAttacker);
          (node.elseIfs || []).forEach((br) => {
            checkCondMode(String(br.condMode || 'compare'), br.leftType, br.leftValue, br.rightType, br.rightValue);
            if (br.secondJoin && br.secondJoin !== 'none') {
              checkCondMode(
                String(br.secondCondMode || 'compare'),
                br.secondLeftType,
                String(br.secondLeftValue || ''),
                br.secondRightType,
                String(br.secondRightValue || ''),
              );
            }
            scan(br.body, hasPlayer, hasAttacker);
          });
          if (node.elseBody) scan(node.elseBody, hasPlayer, hasAttacker);
          break;
        }
        case 'ctlIfElseChain':
          checkOperand(v.leftType as OperandSource, String(v.leftValue || ''));
          checkOperand(v.rightType as OperandSource, String(v.rightValue || ''));
          scan(node.body, hasPlayer, hasAttacker);
          (node.elseIfs || []).forEach((br) => {
            checkOperand(br.leftType, br.leftValue);
            checkOperand(br.rightType, br.rightValue);
            scan(br.body, hasPlayer, hasAttacker);
          });
          if (node.elseBody) scan(node.elseBody, hasPlayer, hasAttacker);
          break;
        case 'ctlIfRole':
          scan(node.body, hasPlayer, hasAttacker);
          if (node.elseBody) scan(node.elseBody, hasPlayer, hasAttacker);
          break;
        case 'ctlIfFlag':
          usesPlayerFlag = true;
          scan(node.body, hasPlayer, hasAttacker);
          if (node.elseBody) scan(node.elseBody, hasPlayer, hasAttacker);
          break;
        case 'ctlIfItemHeld':
          if (v.matchMode === 'custom') usesCustomItems = true;
          scan(node.body, hasPlayer, hasAttacker);
          if (node.elseBody) scan(node.elseBody, hasPlayer, hasAttacker);
          break;
        case 'ctlIfEffectActive':
          usesEffects = true;
          scan(node.body, hasPlayer, hasAttacker);
          if (node.elseBody) scan(node.elseBody, hasPlayer, hasAttacker);
          break;
        case 'ctlRandomChance':
          if (toInt(v.minPct, 0, 0, 100) > toInt(v.maxPct, 25, 0, 100)) {
            diag('warning', 'Random Chance min% is greater than max%; values will be swapped automatically in generated C#.', node.id);
          }
          scan(node.body, hasPlayer, hasAttacker);
          if (node.elseBody) scan(node.elseBody, hasPlayer, hasAttacker);
          break;
        case 'ctlRandomSplit':
          scan(node.body, hasPlayer, hasAttacker);
          (node.elseIfs || []).forEach((br) => {
            scan(br.body, hasPlayer, hasAttacker);
          });
          break;
        case 'ctlForEach': {
          const feSrc = String(v.source || 'playerEffects');
          const feTarget = String(v.target || 'eventPlayer');
          usesForEach = true;
          usesTargets = true;
          usesFormatText = true;
          if (feSrc === 'playerEffects') usesForEachEffects = true;
          if (feSrc === 'playerItems') usesCustomItems = true;
          if (feSrc === 'playerGroup') usesPlayerGroups = true;
          if (feSrc === 'customClassPlayers') usesCustomClasses = true;
          if (feSrc === 'rooms') usesForEachRooms = true;
          if (feSrc === 'doors') usesForEachDoors = true;
          if (feSrc === 'pickups') {
            usesForEachPickups = true;
            usesCustomItems = true;
          }
          if ((feSrc === 'playerEffects' || feSrc === 'playerItems') && feTarget === 'eventPlayer' && !hasPlayer) {
            diag(
              'warning',
              `For Each "${feSrc === 'playerEffects' ? 'Player effects' : 'Player items'}" uses Event Player inside a playerless event. Switch Target to a player group/team or move it inside a Player Event.`,
              node.id,
            );
          }
          const bodyHasPlayer =
            feSrc === 'rooms' || feSrc === 'doors' || feSrc === 'pickups'
              ? hasPlayer
              : true;
          scan(node.body, bodyHasPlayer, hasAttacker);
          break;
        }
        case 'ctlLoop':
          usesForEach = true;
          usesFormatText = true;
          if (String(v.countSource || 'literal') === 'variable' && v.countVar) {
            numVars.add(sanitizeVar(String(v.countVar)));
          }
          scan(node.body, hasPlayer, hasAttacker);
          break;
        case 'ctlWait':
          usesCoroutines = true;
          scan(node.body, hasPlayer, hasAttacker);
          break;
        case 'varSet':
        case 'varChange':
          numVars.add(sanitizeVar(String(v.name || 'score')));
          break;
        case 'varSetString':
          strVars.add(sanitizeStrVar(String(v.name || 'text')));
          markSmartText(node, String(v.value || ''));
          break;
        case 'varPlayerGroup':
          usesPlayerGroups = true;
          usesTargets = true;
          break;
        case 'actDebugLog':
          usesLog = true;
          markSmartText(node, String(v.message || ''));
          break;
        case 'actRunCommand':
          usesRunCommand = true;
          usesLog = true;
          break;
        case 'actWebhook': {
          usesWebhook = true;
          usesLog = true;
          const webhookUrl = String(v.url || '').trim();
          if (!/^https?:\/\/\S+$/i.test(webhookUrl) || webhookUrl.endsWith('/...')) {
            diag('error', 'Discord Webhook URL is empty, a placeholder (...), or invalid (must start with http:// or https://).', node.id);
          }
          markText(String(v.title || ''));
          markText(String(v.message || ''));
          break;
        }
        case 'actWriteLogFile':
          usesWriteLog = true;
          usesLog = true;
          markText(String(v.message || ''));
          break;
        case 'actRawHint':
          usesTargets = true;
          markText(String(v.markup || ''));
          break;
        case 'ctlComment':
          break;
      }
    }
  };

  scan(project.scripts, false);

  if (!usesFormatText && (numVars.size > 0 || strVars.size > 0)) {
    const varNames: string[] = [];
    numVars.forEach((nv) => varNames.push(nv.slice(2)));
    strVars.forEach((sv) => varNames.push(sv.slice(2)));
    const hasVarToken = scannedTexts.some((txt) => {
      if (!txt.includes('[') && !txt.includes('{')) return false;
      return varNames.some(
        (n) =>
          txt.includes(`[${n}]`) ||
          txt.includes(`{${n}}`) ||
          txt.includes(`[var:${n}]`) ||
          txt.includes(`{var:${n}}`) ||
          txt.includes(`[str:${n}]`) ||
          txt.includes(`{str:${n}}`),
      );
    });
    if (hasVarToken) {
      usesFormatText = true;
      usesRoleCounts = true;
    }
  }

  const renderText = (raw: string, pExpr: string, targetExpr?: string) =>
    usesFormatText
      ? targetExpr
        ? `FormatDynamicText(${esc(raw)}, ${pExpr}, ${targetExpr})`
        : `FormatDynamicText(${esc(raw)}, ${pExpr})`
      : esc(raw);

  const renderOperand = (src: OperandSource, val: string, hasPlayer: boolean, pVar: string): string => {
    const p = hasPlayer ? pVar : 'null';
    switch (src) {
      case 'literal': {
        const n = Number(val);
        return `${Number.isFinite(n) ? n : 0}f`;
      }
      case 'variable':
        return sanitizeVar(val);
      case 'scpsLeft':
        return '(float)CountScps()';
      case 'humansLeft':
        return '(float)CountHumans()';
      case 'onlinePlayers':
        return `(float)${profile.readyListExpr}.Count()`;
      case 'spectatorsCount':
        return '(float)CountSpectators()';
      case 'roundMinutes':
        return '(float)GetRoundMinutes()';
      case 'waveTokensMtf':
        return '(float)GetWaveTokens("foundationMini")';
      case 'waveTokensChaos':
        return '(float)GetWaveTokens("chaosMini")';
      case 'waveInfluenceMtf':
        return 'GetWaveInfluence("foundation")';
      case 'waveInfluenceChaos':
        return 'GetWaveInfluence("chaos")';
      case 'waveTimerMtf':
        return 'GetWaveTimer("foundation")';
      case 'waveTimerChaos':
        return 'GetWaveTimer("chaos")';
      case 'playerGroupCount':
        return `(float)GetPlayerGroupCount(${esc(val || 'temp1')})`;
      case 'playerHealth':
        return `(${p} != null ? ${p}.Health : 0f)`;
      case 'playerAhp':
        return `(${p} != null ? ${p}.ArtificialHealth : 0f)`;
      case 'playerHume':
        return `(${p} != null ? ${p}.HumeShield : 0f)`;
      case 'playerMaxHealth':
        return `(${p} != null ? ${p}.MaxHealth : 0f)`;
      case 'playerStamina':
        return `(${p} != null ? GetStamina(${p}) : 0f)`;
      case 'random100':
        return '(float)_rng.Next(0, 101)';
      default:
        return '0f';
    }
  };

  const renderCmp = (lt: OperandSource, lv: string, op: CompareOp, rt: OperandSource, rv: string, hasPlayer: boolean, pVar: string) =>
    `(${renderOperand(lt, lv, hasPlayer, pVar)} ${op} ${renderOperand(rt, rv, hasPlayer, pVar)})`;

  const renderTarget = (target: string, hasPlayer: boolean, pVar: string, targetArg = '', hasAttacker = false) => {
    const atkExpr = usesAttackerTarget ? `, ${hasAttacker ? 'attacker' : 'null'}` : '';
    return targetArg
      ? `GetTargets(${esc(target || 'eventPlayer')}, ${hasPlayer ? pVar : 'null'}, ${esc(targetArg)}${atkExpr})`
      : `GetTargets(${esc(target || 'eventPlayer')}, ${hasPlayer ? pVar : 'null'}, ""${atkExpr})`;
  };

  const renderTargetFor = (v: Record<string, unknown>, hasPlayer: boolean, pVar: string, fallback = 'eventPlayer', hasAttacker = false) => {
    const t = String(v.target || fallback);
    const arg = t === 'group' ? String(v.targetGroup || '') : t === 'customClass' ? String(v.targetCustomClass || '') : '';
    return renderTarget(t, hasPlayer, pVar, arg, hasAttacker);
  };

  const emitSmartText = (
    node: BlockNode,
    rawVal: string,
    pRef: string,
    hasPlayer: boolean,
    pVar: string,
    pad: string,
    prefix: string,
    out: string[],
    targetExpr?: string,
  ): string => {
    if (!node.advancedText || !node.segments?.length) {
      return renderText(rawVal, pRef, targetExpr);
    }
    const sb = `_sb_${prefix}`;
    out.push(`${pad}var ${sb} = new System.Text.StringBuilder();`);
    node.segments.forEach((seg: StringSegment) => {
      if (seg.kind === 'ifElse') {
        const cond = renderCmp(
          seg.leftType || 'scpsLeft',
          seg.leftValue || '0',
          seg.op || '>',
          seg.rightType || 'literal',
          seg.rightValue || '0',
          hasPlayer,
          pVar,
        );
        out.push(`${pad}if (${cond}) ${sb}.Append(${renderText(seg.thenText || '', pRef, targetExpr)}); else ${sb}.Append(${renderText(seg.elseText || '', pRef, targetExpr)});`);
      } else if (seg.text) {
        out.push(`${pad}${sb}.Append(${renderText(seg.text, pRef, targetExpr)});`);
      }
    });
    return `${sb}.ToString()`;
  };

  const emitDisplayKitBuild = (
    cVar: string,
    elements: DisplayKitElement[],
    canvasCfg: DisplayKitCanvasConfig,
    textOwner: string,
    pad: string,
    out: string[],
  ) => {
    out.push(`${pad}${cVar}.Flex.Shrink = 0f;`);
    out.push(`${pad}${cVar}.Flex.Grow = 1f;`);
    out.push(`${pad}${cVar}.Flex.Direction = FlexDirection.Column;`);
    out.push(`${pad}${cVar}.SortOrder = ${toInt(canvasCfg.sortOrder, 0, -1000, 1000)};`);
    out.push(`${pad}${cVar}.Background.Color = ${hexToUnityColor(canvasCfg.bgColor, canvasCfg.bgOpacity)};`);
    out.push(`${pad}${cVar}.Align.AlignItems = Align.${safeDisplayKitAlign(canvasCfg.alignItems)};`);
    out.push(`${pad}${cVar}.Align.JustifyContent = Justify.${safeDisplayKitJustify(canvasCfg.justifyContent)};`);

    const ordered = orderDisplayKitElements(elements);
    const frameIds = new Set(ordered.filter((el) => el.kind === 'frame').map((el) => el.id));
    const idToVar = new Map<string, string>();
    ordered.forEach((el, ei) => {
      idToVar.set(el.id, `${cVar}_e${ei}`);
    });

    ordered.forEach((el) => {
      const eVar = idToVar.get(el.id)!;
      const parentVar =
        el.parentId && el.parentId !== el.id && frameIds.has(el.parentId) && idToVar.has(el.parentId)
          ? idToVar.get(el.parentId)!
          : cVar;
      const isFrame = el.kind === 'frame';
      const bgOpacity = el.bgOpacity ?? (isFrame ? 85 : 0);
      const bw = Number(el.borderWidth ?? 0);
      const brd = Number(el.borderRadius ?? 0);
      const w = Number(el.width ?? 0);
      const h = Number(el.height ?? 0);
      const pd = Number(el.padding ?? 0);
      const rot = Number(el.rotation ?? 0);
      const posMode = el.positionMode || 'flow';
      const mt = Number(el.marginTop ?? 0);
      const mr = Number(el.marginRight ?? 0);
      const mb = Number(el.marginBottom ?? 0);
      const ml = Number(el.marginLeft ?? 0);

      if (isFrame) {
        out.push(`${pad}DisplayElement ${eVar} = ${parentVar}.AddElement();`);
        out.push(`${pad}${eVar}.Flex.Direction = FlexDirection.${el.flexDirection === 'Row' ? 'Row' : 'Column'};`);
        out.push(`${pad}${eVar}.Align.AlignItems = Align.${safeDisplayKitAlign(el.alignItems)};`);
        out.push(`${pad}${eVar}.Align.JustifyContent = Justify.${safeDisplayKitJustify(el.justifyContent)};`);
      } else {
        out.push(`${pad}DisplayText ${eVar} = ${parentVar}.AddText(${renderText(el.text, textOwner)});`);
        out.push(`${pad}${eVar}.Text.Font = FontType.${mapDisplayKitFont(el.font)};`);
        out.push(`${pad}${eVar}.Text.FontSize = ${el.fontSize}f;`);
        out.push(`${pad}${eVar}.Text.Color = ${hexToUnityColor(el.color, 100)};`);
        out.push(`${pad}${eVar}.Text.Align = TextAnchor.${safeDisplayKitAnchor(el.align)};`);
        out.push(`${pad}${eVar}.Text.Wrap = WhiteSpace.${el.textWrap !== false ? 'Normal' : 'NoWrap'};`);
        out.push(`${pad}${eVar}.Text.Overflow = TextOverflow.Clip;`);
        if (Number(el.textOutlineWidth ?? 0) > 0) {
          out.push(`${pad}${eVar}.Text.OutlineWidth = ${Number(el.textOutlineWidth)}f;`);
          out.push(`${pad}${eVar}.Text.OutlineColor = ${hexToUnityColor(el.textOutlineColor || '#000000', 100)};`);
        }
      }

      if (bgOpacity > 0) {
        out.push(`${pad}${eVar}.Background.Color = ${hexToUnityColor(el.bgColor || '#0f172a', bgOpacity)};`);
      }
      if (bw > 0) {
        out.push(`${pad}${eVar}.Border.Width = ${bw}f;`);
        out.push(`${pad}${eVar}.Border.Color = ${hexToUnityColor(el.borderColor || '#38bdf8', 100)};`);
      }
      if (brd > 0) {
        out.push(`${pad}${eVar}.Border.Radius = ${brd}f;`);
      }
      if (w > 0) out.push(`${pad}${eVar}.Size.Width = ${w}f;`);
      if (h > 0) out.push(`${pad}${eVar}.Size.Height = ${h}f;`);
      if (pd > 0) {
        out.push(`${pad}${eVar}.Spacing.PaddingTop = ${pd}f;`);
        out.push(`${pad}${eVar}.Spacing.PaddingRight = ${pd}f;`);
        out.push(`${pad}${eVar}.Spacing.PaddingBottom = ${pd}f;`);
        out.push(`${pad}${eVar}.Spacing.PaddingLeft = ${pd}f;`);
      }
      if (posMode === 'absolute') {
        out.push(`${pad}${eVar}.Position.Position = Position.Absolute;`);
        const edges = resolveDisplayKitAbsEdges(el);
        if (edges.top !== undefined) out.push(`${pad}${eVar}.Position.Top = ${edges.top}f;`);
        if (edges.right !== undefined) out.push(`${pad}${eVar}.Position.Right = ${edges.right}f;`);
        if (edges.bottom !== undefined) out.push(`${pad}${eVar}.Position.Bottom = ${edges.bottom}f;`);
        if (edges.left !== undefined) out.push(`${pad}${eVar}.Position.Left = ${edges.left}f;`);
      } else {
        if (mt !== 0) out.push(`${pad}${eVar}.Spacing.MarginTop = ${mt}f;`);
        if (mr !== 0) out.push(`${pad}${eVar}.Spacing.MarginRight = ${mr}f;`);
        if (mb !== 0) out.push(`${pad}${eVar}.Spacing.MarginBottom = ${mb}f;`);
        if (ml !== 0) out.push(`${pad}${eVar}.Spacing.MarginLeft = ${ml}f;`);
      }
      if (Math.abs(rot) > 0.01) {
        out.push(`${pad}${eVar}.Transform.Rotate = new UnityEngine.UIElements.Rotate(${rot}f);`);
      }
    });
  };

  const emitBody = (nodes: BlockNode[], pad: string, hasPlayer: boolean, pVar: string, key: string, out: string[], hasAttacker = false) => {
    nodes.forEach((node, idx) => {
      const def = PALETTE_MAP[node.type];
      if (!def) return;
      const v = node.values;
      const pRef = hasPlayer ? pVar : 'null';
      const tgt = (fallback = 'eventPlayer') => renderTargetFor(v, hasPlayer, pVar, fallback, hasAttacker);

      switch (node.type) {
        case 'ctlComment':
          if (settings.includeCommentsInCs) out.push(`${pad}// ${String(v.text || '').replace(/\r|\n/g, ' ')}`);
          break;
        case 'actDebugLog': {
          const expr = emitSmartText(node, String(v.message || 'Debug checkpoint'), pRef, hasPlayer, pVar, pad, `log_${key}_${idx}`, out);
          out.push(`${pad}LogInfo(${expr});`);
          break;
        }
        case 'actRunCommand':
          out.push(`${pad}RunServerCommand(${esc(String(v.command || ''))});`);
          break;
        case 'actWebhook':
          out.push(`${pad}SendWebhookAsync(${esc(String(v.url || ''))}, ${renderText(String(v.title || 'Event'), pRef)}, ${renderText(String(v.message || ''), pRef)}, ${esc(String(v.color || '#c27803'))}, ${esc(String(v.username || 'SCP:SL'))});`);
          break;
        case 'actWriteLogFile':
          out.push(`${pad}WriteLogFileSafe(${esc(String(v.fileName || 'plugin-events.log'))}, ${renderText(String(v.message || ''), pRef)});`);
          break;
        case 'actRawHint': {
          const secs = Math.max(0.5, Number(v.duration ?? 5) || 5);
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) ${renderSnippet(profile.snippets.broadcastSmall, { p: 'p', msg: renderText(String(v.markup || ''), pRef, 'p'), secs: String(secs) })}`);
          break;
        }
        case 'actBroadcast': {
          const style = String(v.style || 'big');
          const secs = toInt(v.duration, 5, 1, 60);
          const tpl = style === 'console' ? profile.snippets.broadcastConsole : style === 'small' ? profile.snippets.broadcastSmall : profile.snippets.broadcastBig;
          const rawMsg = String(v.message || '');
          const rawTarget = String(v.target || 'eventPlayer');
          const usesTargetTokens =
            TARGET_PLACEHOLDER_RE.test(rawMsg) ||
            (node.advancedText && (node.segments || []).some((s) =>
              TARGET_PLACEHOLDER_RE.test(s.text || '') || TARGET_PLACEHOLDER_RE.test(s.thenText || '') || TARGET_PLACEHOLDER_RE.test(s.elseText || ''),
            ));
          const usesPerPlayerTokens =
            rawTarget !== 'eventPlayer' && (
              PER_PLAYER_PLACEHOLDER_RE.test(rawMsg) ||
              (node.advancedText && (node.segments || []).some((s) =>
                PER_PLAYER_PLACEHOLDER_RE.test(s.text || '') || PER_PLAYER_PLACEHOLDER_RE.test(s.thenText || '') || PER_PLAYER_PLACEHOLDER_RE.test(s.elseText || ''),
              ))
            );
          if (usesTargetTokens || usesPerPlayerTokens) {
            out.push(`${pad}foreach (${profile.playerType} p in ${tgt()})`);
            out.push(`${pad}{`);
            out.push(`${pad}    if (p == null) continue;`);
            const msgOwner = usesPerPlayerTokens && !usesTargetTokens ? 'p' : pRef;
            const msgExpr = emitSmartText(node, rawMsg, msgOwner, hasPlayer, pVar, `${pad}    `, `bc_${key}_${idx}`, out, 'p');
            out.push(`${pad}    ${renderSnippet(tpl, { p: 'p', msg: msgExpr, secs: String(secs) })}`);
            out.push(`${pad}}`);
          } else {
            const msgExpr = emitSmartText(node, rawMsg, pRef, hasPlayer, pVar, pad, `bc_${key}_${idx}`, out);
            out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) ${renderSnippet(tpl, { p: 'p', msg: msgExpr, secs: String(secs) })}`);
          }
          break;
        }
        case 'actDisplayKit': {
          const action = String(v.action || 'show');
          const name = esc(String(v.canvasName || 'welcome_canvas'));
          const rawTarget = String(v.target || 'wholeServer');
          const targetExpr = renderTargetFor(v, hasPlayer, pVar, 'wholeServer', hasAttacker);
          const canvasCfg = node.displayCanvas || defaultDisplayKitCanvas();
          const elements = (node.displayElements || []).filter((el) => el.enabled);
          const hasPerPlayerTok = elements.some((el) => PER_PLAYER_PLACEHOLDER_RE.test(el.text || ''));
          // Force per-player mode when a global canvas contains per-player placeholders
          const isGlobal = rawTarget === 'wholeServer' && !hasPerPlayerTok;
          const cVar = `_dk_${key}_${idx}`;
          const dur = Number(v.duration ?? 0);

          if (action === 'hide') {
            if (rawTarget === 'wholeServer') {
              out.push(`${pad}HideDisplayKitCanvas(${name});`);
            } else {
              out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) HideDisplayKitCanvasForPlayer(${name}, GetPid(p));`);
            }
          } else if (action === 'edit') {
            const innerPad = `${pad}    `;
            out.push(`${pad}if (_dkCanvases.TryGetValue(${name}, out var ${cVar}_map) && ${cVar}_map.Count > 0)`);
            out.push(`${pad}{`);
            if (rawTarget === 'wholeServer') {
              out.push(`${innerPad}foreach (var ${cVar}_kv in ${cVar}_map.ToList())`);
              out.push(`${innerPad}{`);
              out.push(`${innerPad}    DisplayCanvas ${cVar} = ${cVar}_kv.Value;`);
              out.push(`${innerPad}    if (${cVar} == null) continue;`);
              out.push(`${innerPad}    ${profile.playerType} ${cVar}_owner = ${cVar}_kv.Key == 0 ? null : ${profile.readyListExpr}.FirstOrDefault(x => x != null && GetPid(x) == ${cVar}_kv.Key);`);
              out.push(`${innerPad}    foreach (var _ch in ${cVar}.Children.ToList()) _ch.Remove();`);
              emitDisplayKitBuild(cVar, elements, canvasCfg, `${cVar}_owner`, `${innerPad}    `, out);
              if (dur > 0) {
                out.push(`${innerPad}    int ${cVar}_ownerKey = ${cVar}_kv.Key; DisplayCanvas ${cVar}_timerRef = ${cVar};`);
                out.push(`${innerPad}    SafeCallDelayed(${dur}f, () => RemoveDisplayKitEntryIfMatch(${name}, ${cVar}_ownerKey, ${cVar}_timerRef));`);
              }
              out.push(`${innerPad}}`);
            } else {
              out.push(`${innerPad}foreach (${profile.playerType} p in ${targetExpr})`);
              out.push(`${innerPad}{`);
              out.push(`${innerPad}    if (p == null) continue;`);
              out.push(`${innerPad}    int ${cVar}_pid = GetPid(p);`);
              out.push(`${innerPad}    if (!${cVar}_map.TryGetValue(${cVar}_pid, out DisplayCanvas ${cVar}) || ${cVar} == null) { LogInfo("DisplayKit edit: no active canvas '" + ${name} + "' for player " + p.Nickname); continue; }`);
              out.push(`${innerPad}    foreach (var _ch in ${cVar}.Children.ToList()) _ch.Remove();`);
              emitDisplayKitBuild(cVar, elements, canvasCfg, 'p', `${innerPad}    `, out);
              if (dur > 0) {
                out.push(`${innerPad}    int ${cVar}_ownerKey = ${cVar}_pid; DisplayCanvas ${cVar}_timerRef = ${cVar};`);
                out.push(`${innerPad}    SafeCallDelayed(${dur}f, () => RemoveDisplayKitEntryIfMatch(${name}, ${cVar}_ownerKey, ${cVar}_timerRef));`);
              }
              out.push(`${innerPad}}`);
            }
            out.push(`${pad}}`);
            out.push(`${pad}else LogInfo("DisplayKit edit: no active canvas named '" + ${name} + "' found.");`);
          } else {
            out.push(`${pad}if (!_dkCanvases.TryGetValue(${name}, out var ${cVar}_map)) { ${cVar}_map = new Dictionary<int, DisplayCanvas>(); _dkCanvases[${name}] = ${cVar}_map; }`);
            if (isGlobal) {
              out.push(`${pad}HideDisplayKitCanvas(${name});`);
              out.push(`${pad}var ${cVar}_gmap = new Dictionary<int, DisplayCanvas>(); _dkCanvases[${name}] = ${cVar}_gmap;`);
              out.push(`${pad}DisplayCanvas ${cVar} = DisplayCanvas.Create();`);
              emitDisplayKitBuild(cVar, elements, canvasCfg, 'null', pad, out);
              out.push(`${pad}${cVar}_gmap[0] = ${cVar};`);
              out.push(`${pad}${cVar}.Spawn();`);
              if (dur > 0) {
                out.push(`${pad}DisplayCanvas ${cVar}_timerRef = ${cVar};`);
                out.push(`${pad}SafeCallDelayed(${dur}f, () => RemoveDisplayKitEntryIfMatch(${name}, 0, ${cVar}_timerRef));`);
              }
            } else {
              const buildPad = `${pad}    `;
              out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr})`);
              out.push(`${pad}{`);
              out.push(`${buildPad}if (p == null${isLabApi ? ' || !p.IsPlayer' : ''}) continue;`);
              out.push(`${buildPad}int ${cVar}_pid = GetPid(p);`);
              out.push(`${buildPad}HideDisplayKitCanvasForPlayer(${name}, ${cVar}_pid);`);
              out.push(`${buildPad}if (!_dkCanvases.TryGetValue(${name}, out ${cVar}_map)) { ${cVar}_map = new Dictionary<int, DisplayCanvas>(); _dkCanvases[${name}] = ${cVar}_map; }`);
              out.push(`${buildPad}DisplayCanvas ${cVar} = DisplayCanvas.Create();`);
              emitDisplayKitBuild(cVar, elements, canvasCfg, 'p', buildPad, out);
              out.push(`${buildPad}${cVar}_map[${cVar}_pid] = ${cVar};`);
              out.push(`${buildPad}${cVar}.Spawn(p.ReferenceHub);`);
              if (dur > 0) {
                out.push(`${buildPad}int ${cVar}_ownerKey = ${cVar}_pid; DisplayCanvas ${cVar}_timerRef = ${cVar};`);
                out.push(`${buildPad}SafeCallDelayed(${dur}f, () => RemoveDisplayKitEntryIfMatch(${name}, ${cVar}_ownerKey, ${cVar}_timerRef));`);
              }
              out.push(`${pad}}`);
            }
          }
          break;
        }
        case 'actGiveItem': {
          const item = String(v.item || 'GunCOM18');
          const kind = getItemKind(item);
          const targetExpr = tgt();
          out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr})`);
          out.push(`${pad}{`);
          out.push(`${pad}    if (p == null) continue;`);
          if (kind === 'customKeycard') {
            out.push(`${pad}    GiveCustomKeycardSafe(p, ${esc(item)}, ${esc(String(v.cardName || 'Pass'))}, ${esc(String(v.overlayLabel || 'SITE-02'))}, ${esc(String(v.holderName || 'PERSONNEL'))}, ${esc(String(v.serialNumber || '0420'))}, ${esc(String(v.cardColor || '#3b82f6'))}, ${esc(String(v.labelColor || '#ffffff'))}, ${esc(String(v.permColor || '#fde047'))}, ${toInt(v.circleIndex, 1, 0, 3)}, ${toInt(v.containment, 2, 0, 3)}, ${toInt(v.armory, 2, 0, 3)}, ${toInt(v.admin, 1, 0, 3)});`);
          } else {
            out.push(`${pad}    var given = ${renderSnippet(profile.snippets.giveItem, { p: 'p', item })};`);
            out.push(`${pad}    if (given == null) { LogInfo("GiveItem returned null for " + ${esc(item)} + " on role " + p.Role + "."); continue; }`);
            if (kind === 'firearm') {
              const slots = ['attSight', 'attBarrel', 'attMag', 'attSide', 'attStock']
                .map((k) => String(v[k] || ''))
                .filter(Boolean)
                .join(',');
              out.push(`${pad}    ApplyFirearmSettings(p, given, ${toInt(v.ammo, 15, 0, 500)}, ${toInt(v.maxMagAmmo, 0, 0, 500)}, ${toInt(v.reserveAmmo, 30, 0, 2000)}, ${toFloatStr(v.damageMult, 1)}, ${v.infiniteAmmo ? 'true' : 'false'}, ${esc(String(v.attMode || 'keep'))}, ${esc(String(v.attCode || ''))}, ${esc(slots)});`);
            } else if (kind === 'jailbird') {
              out.push(`${pad}    ApplyJailbirdSettings(p, given, ${v.disableCharge ? 'true' : 'false'}, ${v.infiniteDurability ? 'true' : 'false'}, ${toInt(v.chargesUsed, 0, 0, 50)});`);
            } else if (kind === 'charge') {
              out.push(`${pad}    ApplyChargeSettings(given, ${Math.max(0, Math.min(1, Number(v.charge ?? 100) / 100))}f);`);
            }
          }
          out.push(`${pad}}`);
          break;
        }
        case 'actClearInventory':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) TryClearInventory(p, ${v.clearAmmo ? 'true' : 'false'});`);
          break;
        case 'actRemoveItem':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) TryRemoveItem(p, ${profile.itemEnum}.${String(v.item || 'Coin')}, ${v.removeAll ? 'true' : 'false'});`);
          break;
        case 'actDetain':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) TrySetDetained(p, ${v.mode === 'undetain' ? 'false' : 'true'});`);
          break;
        case 'actAmmo':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) TryModifyAmmo(p, ${profile.itemEnum}.${String(v.ammoType || 'Ammo9x19')}, ${esc(String(v.mode || 'add'))}, ${toInt(v.amount, 60, 0, 2000)});`);
          break;
        case 'actGiveCustomItem': {
          const cid = esc(String(v.customId || 'custom_item').trim() || 'custom_item');
          const isKc = v.mode === 'keycard';
          const targetExpr = tgt();
          if (v.glowEnabled) {
            const gMode = String(v.glowMode || 'event');
            const gRate = Math.max(0.5, Math.min(30, Number(v.glowRefreshRate ?? 3) || 3));
            out.push(`${pad}SetCustomItemGlowConfig(${cid}, true, ${esc(String(v.glowColor || '#38bdf8'))}, ${toFloatStr(v.glowIntensity, 3)}, ${esc(gMode)}, ${toFloatStr(gRate, 3)});`);
          }
          out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr})`);
          out.push(`${pad}{`);
          out.push(`${pad}    if (p == null) continue;`);
          if (isKc) {
            out.push(`${pad}    var given = GiveCustomKeycardSafe(p, ${esc(String(v.baseItem || 'KeycardCustomSite02'))}, ${esc(String(v.cardName || 'Pass'))}, ${esc(String(v.overlayLabel || 'SITE-02'))}, ${esc(String(v.holderName || 'PERSONNEL'))}, ${esc(String(v.serialNumber || '0420'))}, ${esc(String(v.cardColor || '#3b82f6'))}, ${esc(String(v.labelColor || '#ffffff'))}, ${esc(String(v.permColor || '#fde047'))}, ${toInt(v.circleIndex, 1, 0, 3)}, ${toInt(v.containment, 2, 0, 3)}, ${toInt(v.armory, 2, 0, 3)}, ${toInt(v.admin, 1, 0, 3)});`);
          } else {
            const itemName = String(v.item || 'GunCOM18');
            const kind = getItemKind(itemName);
            out.push(`${pad}    var given = ${renderSnippet(profile.snippets.giveItem, { p: 'p', item: itemName })};`);
            if (kind === 'firearm') {
              const slots = ['attSight', 'attBarrel', 'attMag', 'attSide', 'attStock']
                .map((k) => String(v[k] || ''))
                .filter(Boolean)
                .join(',');
              out.push(`${pad}    ApplyFirearmSettings(p, given, ${toInt(v.ammo, 15, 0, 500)}, ${toInt(v.maxMagAmmo, 0, 0, 500)}, ${toInt(v.reserveAmmo, 30, 0, 2000)}, ${toFloatStr(v.damageMult, 1)}, ${v.infiniteAmmo ? 'true' : 'false'}, ${esc(String(v.attMode || 'keep'))}, ${esc(String(v.attCode || ''))}, ${esc(slots)});`);
            } else if (kind === 'jailbird') {
              out.push(`${pad}    ApplyJailbirdSettings(p, given, ${v.disableCharge ? 'true' : 'false'}, ${v.infiniteDurability ? 'true' : 'false'}, ${toInt(v.chargesUsed, 0, 0, 50)});`);
            } else if (kind === 'charge') {
              out.push(`${pad}    ApplyChargeSettings(given, ${Math.max(0, Math.min(1, Number(v.charge ?? 100) / 100))}f);`);
            }
          }
          out.push(`${pad}    if (given != null && given.Serial != 0) _customItemSerials[given.Serial] = ${cid};`);
          out.push(`${pad}    else if (given == null) LogInfo("GiveCustomItem returned null for " + ${esc(String(v.mode === 'keycard' ? (v.baseItem || 'KeycardCustomSite02') : (v.item || 'item')))} + " on role " + p.Role + ".");`);
          out.push(`${pad}}`);
          break;
        }
        case 'actSetItemGlow': {
          const gMode = String(v.glowMode || 'event');
          const gRate = Math.max(0.5, Math.min(30, Number(v.glowRefreshRate ?? 3) || 3));
          out.push(`${pad}SetCustomItemGlowConfig(${esc(String(v.customId || 'custom_item'))}, ${v.enabled ? 'true' : 'false'}, ${esc(String(v.glowColor || '#38bdf8'))}, ${toFloatStr(v.glowIntensity, 3)}, ${esc(gMode)}, ${toFloatStr(gRate, 3)});`);
          break;
        }
        case 'actAssignCustomClass':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) AssignCustomClassSafe(p, ${esc(String(v.classId || 'o5_agent'))}, ${esc(String(v.displayName || 'O5 Agent'))}, ${profile.roleEnum}.${String(v.role || 'FacilityGuard')}, ${v.dontRespawn ? 'true' : 'false'}, ${esc(String(v.customInfo || ''))}, ${esc(String(v.spawnDest || 'keep'))}, ${v.clearInventory ? 'true' : 'false'}, ${v.clearAmmo ? 'true' : 'false'}, ${esc(String(v.invTemplate || 'o5Agent'))}, ${v.clearOnDeath !== false ? 'true' : 'false'}, ${v.clearOnRoleChange !== false ? 'true' : 'false'});`);
          break;
        case 'actClearCustomClass':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) ClearCustomClass(p, ${v.clearInfo ? 'true' : 'false'});`);
          break;
        case 'actChangeRole':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) ${renderSnippet(profile.snippets.setRole, { p: 'p', role: String(v.role || 'NtfCaptain') })}`);
          break;
        case 'actModifyStat': {
          const op = String(v.op || 'set');
          const stat = String(v.stat || 'health');
          const amt = toFloatStr(v.amount, 100);
          const targetExpr = tgt();
          if (op === 'heal' || (stat === 'health' && op === 'add')) {
            out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) TryHealOrDamage(p, "heal", ${amt}, "");`);
          } else if (op === 'hurt' || (stat === 'health' && op === 'remove')) {
            out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) TryHealOrDamage(p, "hurt", ${amt}, ${esc(String(v.reason || 'Damaged by plugin'))});`);
          } else if (stat.startsWith('stamina')) {
            const prop = stat === 'staminaUsage' ? 'StaminaUsageMultiplier' : stat === 'staminaRegen' ? 'StaminaRegenMultiplier' : 'Stamina';
            out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) TryModifyStat(p, ${esc(prop)}, ${esc(op)}, ${amt});`);
          } else {
            const prop = stat === 'ahp' ? 'ArtificialHealth' : stat === 'hume' ? 'HumeShield' : stat === 'maxHealth' ? 'MaxHealth' : 'Health';
            if (op === 'set') out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) p.${prop} = ${amt};`);
            else if (op === 'add') out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) p.${prop} += ${amt};`);
            else out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) p.${prop} = Math.Max(0f, p.${prop} - ${amt});`);
          }
          break;
        }
        case 'actKill':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) TryHealOrDamage(p, "kill", 99999f, ${esc(String(v.reason || 'Eliminated'))});`);
          break;
        case 'actModifyEffect': {
          const action = String(v.action || 'add');
          const targetExpr = tgt();
          if (action === 'clear') out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) TryClearEffects(p);`);
          else if (action === 'remove') out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) TryDisableEffect(p, ${esc(String(v.effect || 'MovementBoost'))});`);
          else out.push(`${pad}foreach (${profile.playerType} p in ${targetExpr}) if (p != null) TryEnableEffect(p, ${esc(String(v.effect || 'MovementBoost'))}, (byte)${toInt(v.intensity, 20, 0, 255)}, ${toFloatStr(v.duration, 10)});`);
          break;
        }
        case 'actPlayerFlag':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) TrySetPlayerFlag(p, ${esc(String(v.flag || 'IsGodModeEnabled'))}, ${esc(String(v.state || 'enable'))});`);
          break;
        case 'actTeleport':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) TryTeleportPlayer(p, ${esc(String(v.dest || 'Tower'))}, ${toFloatStr(v.x, 0)}, ${toFloatStr(v.y, 1000)}, ${toFloatStr(v.z, 0)});`);
          break;
        case 'actSetScale':
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) TrySetScale(p, ${toFloatStr(v.x, 1)}, ${toFloatStr(v.y, 1)}, ${toFloatStr(v.z, 1)});`);
          break;
        case 'actSetTag': {
          const textExpr = emitSmartText(node, String(v.text || ''), pRef, hasPlayer, pVar, pad, `tag_${key}_${idx}`, out);
          out.push(`${pad}foreach (${profile.playerType} p in ${tgt()}) if (p != null) TrySetUserTag(p, ${esc(String(v.field || 'CustomInfo'))}, ${textExpr}, ${esc(String(v.badgeColor || 'gold'))});`);
          break;
        }
        case 'actFriendlyFireRule': {
          const pid = hasPlayer ? `GetPid(${pVar})` : '0';
          const ruleMode = String(v.mode || 'deny');
          const atkScopeRaw = String(v.attackerScope || 'team');
          const vicScopeRaw = String(v.victimScope || 'team');
          const atkScope = esc(atkScopeRaw);
          const atkVal = esc(String(v.attackerValue || 'FoundationForces'));
          const vicScope = esc(vicScopeRaw);
          const vicVal = esc(String(v.victimValue || 'FoundationForces'));
          const atkPid = atkScopeRaw === 'player' ? pid : '0';
          const vicPid = vicScopeRaw === 'player' ? pid : '0';
          out.push(`${pad}_ffRules.RemoveAll(r => r.AttackerScope == ${atkScope} && r.AttackerValue == ${atkVal} && r.AttackerPid == ${atkPid} && r.VictimScope == ${vicScope} && r.VictimValue == ${vicVal} && r.VictimPid == ${vicPid});`);
          out.push(`${pad}_ffRules.Add(new FriendlyFireRule { AttackerScope = ${atkScope}, AttackerValue = ${atkVal}, AttackerPid = ${atkPid}, Mode = ${esc(ruleMode)}, DamageMult = ${toFloatStr(v.damageMult, 0.5)}, VictimScope = ${vicScope}, VictimValue = ${vicVal}, VictimPid = ${vicPid} });`);
          if (isLabApi && ruleMode !== 'deny') {
            out.push(`${pad}if (!_forcedFriendlyFire) { _forcedFriendlyFire = true; Server.FriendlyFire = true; }`);
          }
          break;
        }
        case 'actMute':
          out.push(`${pad}foreach (${profile.playerType} p in ${renderTargetFor(v, hasPlayer, pVar, 'eventPlayer', hasAttacker)}) if (p != null) TrySetMuted(p, ${esc(String(v.scope || 'voice'))}, ${v.mode === 'unmute' ? 'false' : 'true'});`);
          break;
        case 'actKickBan':
          out.push(`${pad}foreach (${profile.playerType} p in ${renderTargetFor(v, hasPlayer, pVar, 'eventPlayer', hasAttacker)}) if (p != null) TryKickOrBan(p, ${esc(String(v.action || 'kick'))}, ${toInt(v.minutes, 10, 1, 525600)}, ${esc(String(v.reason || 'Removed'))});`);
          break;
        case 'actSpawnDummy':
          out.push(`${pad}SpawnDummySafe(${pRef}, ${esc(String(v.dummyName || 'Dummy'))}, ${profile.roleEnum}.${String(v.role || 'ClassD')}, ${esc(String(v.dest || 'eventPlayer'))}, ${toFloatStr(v.x, 0)}, ${toFloatStr(v.y, 1000)}, ${toFloatStr(v.z, 0)}, ${toInt(v.count, 1, 1, 10)});`);
          break;
        case 'actSpawnWave': {
          const wt = String(v.waveType || 'foundation');
          const mode = String(v.mode || 'animation');
          const tpl = wt === 'chaosMini' ? profile.snippets.spawnWaveChaosMini : wt === 'chaos' ? profile.snippets.spawnWaveChaos : wt === 'foundationMini' ? profile.snippets.spawnWaveFoundationMini : profile.snippets.spawnWaveFoundation;
          out.push(`${pad}${renderSnippet(tpl, { instant: mode === 'instant' ? 'true' : 'false', animOnly: mode === 'animationOnly' ? 'true' : 'false' })}`);
          break;
        }
        case 'actWaveInfo': {
          const isMiniWave = v.metric === 'tokens';
          const waveKey = v.faction === 'chaos'
            ? (isMiniWave ? '"chaosMini"' : '"chaos"')
            : (isMiniWave ? '"foundationMini"' : '"foundation"');
          const op = String(v.op || 'read');
          if (v.metric === 'timer') {
            if (op === 'read') {
              out.push(`${pad}${sanitizeVar(String(v.targetVar || 'waveInfo'))} = GetWaveTimer(${waveKey});`);
            } else {
              out.push(`${pad}ModifyWaveTimer(${waveKey}, ${esc(op)}, ${toFloatStr(v.amount, 10)});`);
            }
          } else if (v.metric === 'influence') {
            if (op === 'read') {
              out.push(`${pad}${sanitizeVar(String(v.targetVar || 'waveInfo'))} = GetWaveInfluence(${waveKey});`);
            } else {
              out.push(`${pad}ModifyWaveInfluence(${waveKey}, ${esc(op)}, ${toFloatStr(v.amount, 1)});`);
            }
          } else if (op === 'read') {
            out.push(`${pad}${sanitizeVar(String(v.targetVar || 'waveInfo'))} = (float)GetWaveTokens(${waveKey});`);
          } else {
            out.push(`${pad}ModifyWaveTokens(${waveKey}, ${esc(op)}, ${toInt(v.amount, 1, 0, 99)});`);
          }
          break;
        }
        case 'actWarhead':
          out.push(`${pad}TryWarhead(${esc(String(v.action || 'start'))}, ${toFloatStr(v.seconds, 90)});`);
          break;
        case 'actDecontamination':
          out.push(`${pad}TryDecontamination(${esc(String(v.action || 'disable'))});`);
          break;
        case 'actCleanup':
          out.push(`${pad}TryCleanup(${esc(String(v.cleanupType || 'all'))}, ${toInt(v.amount, 0, 0, 500)});`);
          break;
        case 'actCassie': {
          const msgExpr = emitSmartText(node, String(v.message || ''), pRef, hasPlayer, pVar, pad, `cs_${key}_${idx}`, out);
          const yieldSec = Math.max(0, Math.min(30, Number(v.yieldSeconds ?? 0) || 0));
          const pitchVal = Math.max(0.1, Math.min(3, Number(v.pitch ?? 1) || 1));
          const prefixParts: string[] = [];
          if (yieldSec > 0.01) prefixParts.push(`yield_${Number(yieldSec.toFixed(2))} `);
          if (Math.abs(pitchVal - 1) > 0.01) prefixParts.push(`pitch_${Number(pitchVal.toFixed(2))} `);
          const finalMsgExpr = prefixParts.length ? `${esc(prefixParts.join(''))} + ${msgExpr}` : msgExpr;
          const legacyMode = v.subtitles === false ? 'off' : 'auto';
          const subMode = String(v.subtitleMode || legacyMode);
          if (subMode === 'custom') {
            const subExpr = renderText(String(v.customSubtitle || ''), pRef);
            out.push(`${pad}TrySendCassie(${finalMsgExpr}, ${v.noisy ? 'true' : 'false'}, true, ${subExpr});`);
          } else if (subMode === 'off') {
            out.push(`${pad}TrySendCassie(${finalMsgExpr}, ${v.noisy ? 'true' : 'false'}, false, null);`);
          } else {
            out.push(`${pad}TrySendCassie(${finalMsgExpr}, ${v.noisy ? 'true' : 'false'}, true, null);`);
          }
          break;
        }
        case 'actClearCassie':
          out.push(`${pad}TryClearCassie();`);
          break;
        case 'actLights':
          out.push(`${pad}TryLights(${esc(String(v.action || 'color'))}, ${esc(String(v.zone || 'All'))}, ${esc(String(v.color || '#3b82f6'))}, ${toFloatStr(v.duration, 10)});`);
          break;
        case 'actDoors':
          out.push(`${pad}TryDoors(${esc(String(v.action || 'openAll'))}, ${esc(String(v.zone || 'All'))});`);
          break;
        case 'ctlIf': {
          const teamExpr = (playerExpr: string, teamVal: string) =>
            `TeamMatches(${isLabApi ? `${playerExpr}.Team` : `${playerExpr}.Role.Team`}.ToString(), ${esc(String(teamVal || 'FoundationForces'))})`;
          const buildSingleCond = (
            mode: string,
            negate: boolean | undefined,
            vals: {
              leftType?: OperandSource;
              leftValue?: string;
              op?: CompareOp;
              rightType?: OperandSource;
              rightValue?: string;
              role?: string;
              team?: string;
              customClassId?: string;
              flag?: string;
              item?: string;
              customItemId?: string;
              effect?: string;
              groupName?: string;
            },
            tag: string,
          ): string => {
            let expr = 'false';
            if (mode === 'compare') {
              expr = renderCmp((vals.leftType || 'scpsLeft') as OperandSource, String(vals.leftValue || ''), (vals.op || '>') as CompareOp, (vals.rightType || 'literal') as OperandSource, String(vals.rightValue || '0'), hasPlayer, pVar);
            } else if (mode === 'playerRole') {
              expr = hasPlayer ? `(${pVar} != null && ${pVar}.Role == ${profile.roleEnum}.${String(vals.role || 'ClassD')})` : 'false';
            } else if (mode === 'playerTeam') {
              expr = hasPlayer ? `(${pVar} != null && ${teamExpr(pVar, String(vals.team || 'FoundationForces'))})` : 'false';
            } else if (mode === 'playerCustomRole') {
              expr = hasPlayer ? `(${pVar} != null && string.Equals(GetCustomClassId(${pVar}), ${esc(String(vals.customClassId || ''))}, StringComparison.OrdinalIgnoreCase))` : 'false';
            } else if (mode === 'playerFlag') {
              expr = hasPlayer ? `(${pVar} != null && CheckPlayerFlag(${pVar}, ${esc(String(vals.flag || 'IsHuman'))}))` : 'false';
            } else if (mode === 'itemHeld') {
              expr = hasPlayer ? `(${pVar} != null && ${pVar}.CurrentItem != null && ${pVar}.CurrentItem.Type == ${profile.itemEnum}.${String(vals.item || 'KeycardO5')})` : 'false';
            } else if (mode === 'customItemHeld') {
              expr = hasPlayer ? `(${pVar} != null && ${pVar}.CurrentItem != null && _customItemSerials.TryGetValue(${pVar}.CurrentItem.Serial, out string _ci_${tag}) && _ci_${tag} == ${esc(String(vals.customItemId || ''))})` : 'false';
            } else if (mode === 'effectActive') {
              expr = hasPlayer ? `(${pVar} != null && IsEffectActive(${pVar}, ${esc(String(vals.effect || 'MovementBoost'))}))` : 'false';
            } else if (mode === 'inPlayerGroup') {
              expr = hasPlayer ? `(${pVar} != null && IsPlayerInGroup(${pVar}, ${esc(String(vals.groupName || 'temp1'))}))` : 'false';
            } else if (mode === 'roundActive') {
              expr = 'Round.IsRoundStarted';
            } else if (mode === 'warheadActive') {
              expr = 'Warhead.IsDetonationInProgress';
            } else if (mode === 'deconActive') {
              expr = '((int)Decontamination.Status >= 2)';
            }
            return negate ? `(!${expr})` : expr;
          };

          const rootPrimary = buildSingleCond(
            String(v.condMode || 'compare'),
            Boolean(v.negate),
            {
              leftType: v.leftType as OperandSource,
              leftValue: String(v.leftValue || ''),
              op: (v.op || '>') as CompareOp,
              rightType: v.rightType as OperandSource,
              rightValue: String(v.rightValue || '0'),
              role: String(v.role || 'ClassD'),
              team: String(v.team || 'FoundationForces'),
              customClassId: String(v.customClassId || ''),
              flag: String(v.flag || 'IsHuman'),
              item: String(v.item || 'KeycardO5'),
              customItemId: String(v.customItemId || ''),
              effect: String(v.effect || 'MovementBoost'),
              groupName: String(v.groupName || 'temp1'),
            },
            `${key}_${idx}_0`,
          );
          const rootJoin = String(v.secondJoin || 'none');
          const rootCond =
            rootJoin === 'and' || rootJoin === 'or'
              ? `(${rootPrimary} ${rootJoin === 'and' ? '&&' : '||'} ${buildSingleCond(
                  String(v.secondCondMode || 'compare'),
                  Boolean(v.secondNegate),
                  {
                    leftType: v.secondLeftType as OperandSource,
                    leftValue: String(v.secondLeftValue || ''),
                    op: (v.secondOp || '>') as CompareOp,
                    rightType: v.secondRightType as OperandSource,
                    rightValue: String(v.secondRightValue || '0'),
                    role: String(v.secondRole || 'Scientist'),
                    team: String(v.secondTeam || 'Scientists'),
                    customClassId: String(v.secondCustomClassId || ''),
                    flag: String(v.secondFlag || 'IsAlive'),
                    item: String(v.secondItem || 'Medkit'),
                    customItemId: String(v.secondCustomItemId || ''),
                    effect: String(v.secondEffect || 'MovementBoost'),
                    groupName: String(v.secondGroupName || 'temp1'),
                  },
                  `${key}_${idx}_0b`,
                )})`
              : rootPrimary;
          out.push(`${pad}if (${rootCond})`);
          out.push(`${pad}{`);
          emitBody(node.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}_t`, out, hasAttacker);
          out.push(`${pad}}`);
          (node.elseIfs || []).forEach((br, bi) => {
            const brPrimary = buildSingleCond(String(br.condMode || 'compare'), br.negate, br, `${key}_${idx}_ei${bi}`);
            const brJoin = br.secondJoin || 'none';
            const brCond =
              brJoin === 'and' || brJoin === 'or'
                ? `(${brPrimary} ${brJoin === 'and' ? '&&' : '||'} ${buildSingleCond(
                    String(br.secondCondMode || 'compare'),
                    br.secondNegate,
                    {
                      leftType: br.secondLeftType,
                      leftValue: br.secondLeftValue,
                      op: br.secondOp,
                      rightType: br.secondRightType,
                      rightValue: br.secondRightValue,
                      role: br.secondRole,
                      team: br.secondTeam,
                      customClassId: br.secondCustomClassId,
                      flag: br.secondFlag,
                      item: br.secondItem,
                      customItemId: br.secondCustomItemId,
                      effect: br.secondEffect,
                      groupName: br.secondGroupName,
                    },
                    `${key}_${idx}_ei${bi}b`,
                  )})`
                : brPrimary;
            out.push(`${pad}else if (${brCond})`);
            out.push(`${pad}{`);
            emitBody(br.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}_ei${bi}`, out, hasAttacker);
            out.push(`${pad}}`);
          });
          if (v.useElse && node.elseBody) {
            out.push(`${pad}else`);
            out.push(`${pad}{`);
            emitBody(node.elseBody, pad + '    ', hasPlayer, pVar, `${key}_${idx}_e`, out, hasAttacker);
            out.push(`${pad}}`);
          }
          break;
        }
        case 'ctlIfElseChain':
          out.push(`${pad}if (${renderCmp(v.leftType as OperandSource, String(v.leftValue || ''), (v.op || '>') as CompareOp, v.rightType as OperandSource, String(v.rightValue || '0'), hasPlayer, pVar)})`);
          out.push(`${pad}{`);
          emitBody(node.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}_0`, out, hasAttacker);
          out.push(`${pad}}`);
          (node.elseIfs || []).forEach((br, bi) => {
            out.push(`${pad}else if (${renderCmp(br.leftType, br.leftValue, br.op, br.rightType, br.rightValue, hasPlayer, pVar)})`);
            out.push(`${pad}{`);
            emitBody(br.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}_ei${bi}`, out, hasAttacker);
            out.push(`${pad}}`);
          });
          if (v.useElse && node.elseBody) {
            out.push(`${pad}else`);
            out.push(`${pad}{`);
            emitBody(node.elseBody, pad + '    ', hasPlayer, pVar, `${key}_${idx}_e`, out, hasAttacker);
            out.push(`${pad}}`);
          }
          break;
        case 'ctlIfRole':
          out.push(`${pad}if (${hasPlayer ? `${pVar} != null && ${pVar}.Role == ${profile.roleEnum}.${String(v.role || 'ClassD')}` : 'false'})`);
          out.push(`${pad}{`);
          emitBody(node.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}_t`, out, hasAttacker);
          out.push(`${pad}}`);
          if (v.useElse && node.elseBody) {
            out.push(`${pad}else`);
            out.push(`${pad}{`);
            emitBody(node.elseBody, pad + '    ', hasPlayer, pVar, `${key}_${idx}_e`, out, hasAttacker);
            out.push(`${pad}}`);
          }
          break;
        case 'ctlIfFlag':
          out.push(`${pad}if (${hasPlayer ? `${pVar} != null && CheckPlayerFlag(${pVar}, ${esc(String(v.flag || 'IsHuman'))})` : 'false'})`);
          out.push(`${pad}{`);
          emitBody(node.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}_t`, out, hasAttacker);
          out.push(`${pad}}`);
          if (v.useElse && node.elseBody) {
            out.push(`${pad}else`);
            out.push(`${pad}{`);
            emitBody(node.elseBody, pad + '    ', hasPlayer, pVar, `${key}_${idx}_e`, out, hasAttacker);
            out.push(`${pad}}`);
          }
          break;
        case 'ctlIfItemHeld': {
          const cond = v.matchMode === 'custom'
            ? (hasPlayer ? `${pVar} != null && ${pVar}.CurrentItem != null && _customItemSerials.TryGetValue(${pVar}.CurrentItem.Serial, out string _hc_${key}_${idx}) && _hc_${key}_${idx} == ${esc(String(v.customId || ''))}` : 'false')
            : (hasPlayer ? `${pVar} != null && ${pVar}.CurrentItem != null && ${pVar}.CurrentItem.Type == ${profile.itemEnum}.${String(v.item || 'KeycardO5')}` : 'false');
          out.push(`${pad}if (${cond})`);
          out.push(`${pad}{`);
          emitBody(node.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}_t`, out, hasAttacker);
          out.push(`${pad}}`);
          if (v.useElse && node.elseBody) {
            out.push(`${pad}else`);
            out.push(`${pad}{`);
            emitBody(node.elseBody, pad + '    ', hasPlayer, pVar, `${key}_${idx}_e`, out, hasAttacker);
            out.push(`${pad}}`);
          }
          break;
        }
        case 'ctlIfEffectActive':
          out.push(`${pad}if (${hasPlayer ? `${pVar} != null && IsEffectActive(${pVar}, ${esc(String(v.effect || 'MovementBoost'))})` : 'false'})`);
          out.push(`${pad}{`);
          emitBody(node.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}_t`, out, hasAttacker);
          out.push(`${pad}}`);
          if (v.useElse && node.elseBody) {
            out.push(`${pad}else`);
            out.push(`${pad}{`);
            emitBody(node.elseBody, pad + '    ', hasPlayer, pVar, `${key}_${idx}_e`, out, hasAttacker);
            out.push(`${pad}}`);
          }
          break;
        case 'ctlRandomChance': {
          const rawMin = toInt(v.minPct, 0, 0, 100);
          const rawMax = toInt(v.maxPct, 25, 0, 100);
          const lo = Math.min(rawMin, rawMax);
          const hi = Math.max(rawMin, rawMax);
          const rollVar = `_roll_${key}_${idx}`;
          if (lo <= 0 && hi <= 0) {
            out.push(`${pad}if (false) // 0% chance`);
          } else {
            const cmpLo = Math.max(1, lo);
            out.push(`${pad}int ${rollVar} = _rng.Next(1, 101);`);
            out.push(`${pad}if (${rollVar} >= ${cmpLo} && ${rollVar} <= ${hi})`);
          }
          out.push(`${pad}{`);
          emitBody(node.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}_t`, out, hasAttacker);
          out.push(`${pad}}`);
          if (v.useElse && node.elseBody) {
            out.push(`${pad}else`);
            out.push(`${pad}{`);
            emitBody(node.elseBody, pad + '    ', hasPlayer, pVar, `${key}_${idx}_e`, out, hasAttacker);
            out.push(`${pad}}`);
          }
          break;
        }
        case 'ctlRandomSplit': {
          const outcomes: Array<{ label: string; body: BlockNode[] }> = [
            { label: String(v.firstLabel || 'Outcome 1'), body: node.body },
            ...(node.elseIfs || []).map((br, bi) => ({
              label: String(br.label || `Outcome ${bi + 2}`),
              body: br.body,
            })),
          ];
          if (outcomes.length <= 1) {
            out.push(`${pad}// Random Choice (1/1 = 100%): ${outcomes[0].label.replace(/[\r\n]/g, ' ')}`);
            emitBody(outcomes[0].body, pad, hasPlayer, pVar, `${key}_${idx}_o0`, out, hasAttacker);
          } else {
            out.push(`${pad}switch (_rng.Next(0, ${outcomes.length})) // Equal odds: 1/${outcomes.length} (${(100 / outcomes.length).toFixed(1)}% each)`);
            out.push(`${pad}{`);
            outcomes.forEach((oc, oi) => {
              out.push(`${pad}    case ${oi}: // ${oc.label.replace(/[\r\n]/g, ' ')}`);
              emitBody(oc.body, pad + '        ', hasPlayer, pVar, `${key}_${idx}_o${oi}`, out, hasAttacker);
              out.push(`${pad}        break;`);
            });
            out.push(`${pad}}`);
          }
          break;
        }
        case 'ctlForEach': {
          const src = String(v.source || 'playerEffects');
          const lv = `p_${key}_${idx}`;
          const idxVar = `_idx_${key}_${idx}`;
          const saveTag = `_lp_${key}_${idx}`;
          const filterText = String(v.filterText || '').trim();
          const excludeSelf = Boolean(v.excludeSelf);
          const limit = toInt(v.limit, 0, 0, 500);
          const order = String(v.order || 'default');
          // Save and restore outer loop placeholders so nested For Each loops never clobber outer values
          out.push(`${pad}string ${saveTag}_i = _loopItem, ${saveTag}_x = _loopIndex, ${saveTag}_v = _loopValue, ${saveTag}_d = _loopDuration;`);
          out.push(`${pad}try`);
          out.push(`${pad}{`);
          const innerPad = pad + '    ';
          const orderExpr = (listVar: string) => {
            if (order === 'reverse') out.push(`${innerPad}${listVar}.Reverse();`);
            else if (order === 'random') out.push(`${innerPad}${listVar} = ${listVar}.OrderBy(_ => _rng.Next()).ToList();`);
          };
          if (src === 'playerEffects') {
            const listVar = `_fxl_${key}_${idx}`;
            out.push(`${innerPad}int ${idxVar} = 0;`);
            out.push(`${innerPad}foreach (${profile.playerType} _fxt_${key}_${idx} in ${renderTargetFor(v, hasPlayer, pVar, 'eventPlayer', hasAttacker)})`);
            out.push(`${innerPad}{`);
            out.push(`${innerPad}    if (_fxt_${key}_${idx} == null) continue;`);
            if (excludeSelf && hasPlayer) out.push(`${innerPad}    if (_fxt_${key}_${idx} == ${pVar}) continue;`);
            out.push(`${innerPad}    var ${listVar} = GetActiveEffects(_fxt_${key}_${idx}).ToList();`);
            if (order === 'reverse') out.push(`${innerPad}    ${listVar}.Reverse();`);
            else if (order === 'random') out.push(`${innerPad}    ${listVar} = ${listVar}.OrderBy(_ => _rng.Next()).ToList();`);
            out.push(`${innerPad}    foreach (var _fx_${key}_${idx} in ${listVar})`);
            out.push(`${innerPad}    {`);
            if (filterText) out.push(`${innerPad}        if ((_fx_${key}_${idx}.Name ?? "").IndexOf(${esc(filterText)}, StringComparison.OrdinalIgnoreCase) < 0) continue;`);
            if (limit > 0) out.push(`${innerPad}        if (${idxVar} >= ${limit}) break;`);
            out.push(`${innerPad}        ${idxVar}++; _loopIndex = ${idxVar}.ToString(); _loopItem = _fx_${key}_${idx}.Name; _loopValue = _fx_${key}_${idx}.Intensity; _loopDuration = _fx_${key}_${idx}.Duration;`);
            emitBody(node.body, innerPad + '        ', true, `_fxt_${key}_${idx}`, `${key}_${idx}`, out, hasAttacker);
            out.push(`${innerPad}    }`);
            if (limit > 0) out.push(`${innerPad}    if (${idxVar} >= ${limit}) break;`);
            out.push(`${innerPad}}`);
          } else if (src === 'playerItems') {
            const listVar = `_itl_${key}_${idx}`;
            out.push(`${innerPad}int ${idxVar} = 0;`);
            out.push(`${innerPad}foreach (${profile.playerType} _itt_${key}_${idx} in ${renderTargetFor(v, hasPlayer, pVar, 'eventPlayer', hasAttacker)})`);
            out.push(`${innerPad}{`);
            out.push(`${innerPad}    if (_itt_${key}_${idx}?.Items == null) continue;`);
            if (excludeSelf && hasPlayer) out.push(`${innerPad}    if (_itt_${key}_${idx} == ${pVar}) continue;`);
            out.push(`${innerPad}    var ${listVar} = _itt_${key}_${idx}.Items.Where(_x => _x != null).ToList();`);
            if (order === 'reverse') out.push(`${innerPad}    ${listVar}.Reverse();`);
            else if (order === 'random') out.push(`${innerPad}    ${listVar} = ${listVar}.OrderBy(_ => _rng.Next()).ToList();`);
            out.push(`${innerPad}    foreach (var _it_${key}_${idx} in ${listVar})`);
            out.push(`${innerPad}    {`);
            out.push(`${innerPad}        string _itCid_${key}_${idx} = _customItemSerials.TryGetValue(_it_${key}_${idx}.Serial, out string _tmpCid_${key}_${idx}) ? _tmpCid_${key}_${idx} : "";`);
            if (filterText) out.push(`${innerPad}        if (_it_${key}_${idx}.Type.ToString().IndexOf(${esc(filterText)}, StringComparison.OrdinalIgnoreCase) < 0 && _itCid_${key}_${idx}.IndexOf(${esc(filterText)}, StringComparison.OrdinalIgnoreCase) < 0) continue;`);
            if (limit > 0) out.push(`${innerPad}        if (${idxVar} >= ${limit}) break;`);
            out.push(`${innerPad}        ${idxVar}++; _loopIndex = ${idxVar}.ToString(); _loopItem = _it_${key}_${idx}.Type.ToString(); _loopValue = _it_${key}_${idx}.Serial.ToString(); _loopDuration = _itCid_${key}_${idx};`);
            emitBody(node.body, innerPad + '        ', true, `_itt_${key}_${idx}`, `${key}_${idx}`, out, hasAttacker);
            out.push(`${innerPad}    }`);
            if (limit > 0) out.push(`${innerPad}    if (${idxVar} >= ${limit}) break;`);
            out.push(`${innerPad}}`);
          } else if (src === 'rooms') {
            const listVar = `_rml_${key}_${idx}`;
            out.push(`${innerPad}int ${idxVar} = 0;`);
            out.push(`${innerPad}var ${listVar} = Room.List.Where(r => r != null).ToList();`);
            orderExpr(listVar);
            out.push(`${innerPad}foreach (var _rm_${key}_${idx} in ${listVar})`);
            out.push(`${innerPad}{`);
            if (filterText) out.push(`${innerPad}    if ((_rm_${key}_${idx}.Name.ToString() + " " + _rm_${key}_${idx}.Zone.ToString()).IndexOf(${esc(filterText)}, StringComparison.OrdinalIgnoreCase) < 0) continue;`);
            if (limit > 0) out.push(`${innerPad}    if (${idxVar} >= ${limit}) break;`);
            out.push(`${innerPad}    ${idxVar}++; _loopIndex = ${idxVar}.ToString(); _loopItem = _rm_${key}_${idx}.Name.ToString(); _loopValue = _rm_${key}_${idx}.Zone.ToString(); _loopDuration = _rm_${key}_${idx}.GameObject != null ? _rm_${key}_${idx}.GameObject.name : "";`);
            emitBody(node.body, innerPad + '    ', hasPlayer, pVar, `${key}_${idx}`, out, hasAttacker);
            out.push(`${innerPad}}`);
          } else if (src === 'doors') {
            const listVar = `_drl_${key}_${idx}`;
            out.push(`${innerPad}int ${idxVar} = 0;`);
            out.push(`${innerPad}var ${listVar} = Door.List.Where(d => d != null).ToList();`);
            orderExpr(listVar);
            out.push(`${innerPad}foreach (var _dr_${key}_${idx} in ${listVar})`);
            out.push(`${innerPad}{`);
            if (filterText) out.push(`${innerPad}    if (((_dr_${key}_${idx}.DoorName.ToString()) + " " + _dr_${key}_${idx}.Zone.ToString()).IndexOf(${esc(filterText)}, StringComparison.OrdinalIgnoreCase) < 0) continue;`);
            if (limit > 0) out.push(`${innerPad}    if (${idxVar} >= ${limit}) break;`);
            out.push(`${innerPad}    ${idxVar}++; _loopIndex = ${idxVar}.ToString(); _loopItem = _dr_${key}_${idx}.DoorName.ToString(); _loopValue = _dr_${key}_${idx}.Zone.ToString(); _loopDuration = _dr_${key}_${idx}.IsOpened.ToString();`);
            emitBody(node.body, innerPad + '    ', hasPlayer, pVar, `${key}_${idx}`, out, hasAttacker);
            out.push(`${innerPad}}`);
          } else if (src === 'pickups') {
            const listVar = `_pkl_${key}_${idx}`;
            out.push(`${innerPad}int ${idxVar} = 0;`);
            out.push(`${innerPad}var ${listVar} = Pickup.List.Where(pk => pk != null && !pk.IsDestroyed).ToList();`);
            orderExpr(listVar);
            out.push(`${innerPad}foreach (var _pk_${key}_${idx} in ${listVar})`);
            out.push(`${innerPad}{`);
            out.push(`${innerPad}    string _pkCid_${key}_${idx} = _customItemSerials.TryGetValue(_pk_${key}_${idx}.Serial, out string _ptmp_${key}_${idx}) ? _ptmp_${key}_${idx} : "";`);
            if (filterText) out.push(`${innerPad}    if (_pk_${key}_${idx}.Type.ToString().IndexOf(${esc(filterText)}, StringComparison.OrdinalIgnoreCase) < 0 && _pkCid_${key}_${idx}.IndexOf(${esc(filterText)}, StringComparison.OrdinalIgnoreCase) < 0) continue;`);
            if (limit > 0) out.push(`${innerPad}    if (${idxVar} >= ${limit}) break;`);
            out.push(`${innerPad}    ${idxVar}++; _loopIndex = ${idxVar}.ToString(); _loopItem = _pk_${key}_${idx}.Type.ToString(); _loopValue = _pk_${key}_${idx}.Serial.ToString(); _loopDuration = _pkCid_${key}_${idx};`);
            emitBody(node.body, innerPad + '    ', hasPlayer, pVar, `${key}_${idx}`, out, hasAttacker);
            out.push(`${innerPad}}`);
          } else {
            const grp =
              src === 'scpPlayers' ? 'scps'
              : src === 'humanPlayers' ? 'humans'
              : src === 'foundationPlayers' ? 'foundationForces'
              : src === 'chaosPlayers' ? 'chaosForces'
              : src === 'classDPlayers' ? 'classD'
              : src === 'scientistPlayers' ? 'scientists'
              : src === 'spectators' ? 'spectators'
              : src === 'playerGroup' ? 'group'
              : src === 'customClassPlayers' ? 'customClass'
              : 'wholeServer';
            const grpArg = src === 'playerGroup' ? String(v.groupName || 'temp1') : src === 'customClassPlayers' ? String(v.customClassId || '') : '';
            const listVar = `_pl_${key}_${idx}`;
            out.push(`${innerPad}int ${idxVar} = 0;`);
            out.push(`${innerPad}var ${listVar} = ${renderTarget(grp, hasPlayer, pVar, grpArg, hasAttacker)}.Where(p => p != null).ToList();`);
            orderExpr(listVar);
            out.push(`${innerPad}foreach (${profile.playerType} ${lv} in ${listVar})`);
            out.push(`${innerPad}{`);
            if (excludeSelf && hasPlayer) out.push(`${innerPad}    if (${lv} == ${pVar}) continue;`);
            if (filterText) out.push(`${innerPad}    if (((${lv}.Nickname ?? "") + " " + ${lv}.Role.ToString()).IndexOf(${esc(filterText)}, StringComparison.OrdinalIgnoreCase) < 0) continue;`);
            if (limit > 0) out.push(`${innerPad}    if (${idxVar} >= ${limit}) break;`);
            const durExpr =
              src === 'customClassPlayers'
                ? `GetCustomClassId(${lv})`
                : `${lv}.Role.ToString()`;
            const valExpr =
              src === 'spectators'
                ? `GetPid(${lv}).ToString()`
                : `${lv}.Health.ToString("0")`;
            out.push(`${innerPad}    ${idxVar}++; _loopIndex = ${idxVar}.ToString(); _loopItem = ${lv}.Nickname ?? ""; _loopValue = ${valExpr}; _loopDuration = ${durExpr};`);
            emitBody(node.body, innerPad + '    ', true, lv, `${key}_${idx}`, out, hasAttacker);
            out.push(`${innerPad}}`);
          }
          out.push(`${pad}}`);
          out.push(`${pad}finally { _loopItem = ${saveTag}_i; _loopIndex = ${saveTag}_x; _loopValue = ${saveTag}_v; _loopDuration = ${saveTag}_d; }`);
          break;
        }
        case 'ctlLoop': {
          const requestedVar = sanitizeIdentifier(String(v.varName || 'i'), 'i');
          const lv = `${requestedVar}_${key}_${idx}`;
          const startVal = toInt(v.start, 0, -1000, 1000);
          const stepVal = Math.max(1, toInt(v.step, 1, 1, 100));
          const countExpr =
            String(v.countSource || 'literal') === 'variable'
              ? `Math.Max(0, Math.Min(500, (int)${sanitizeVar(String(v.countVar || 'count'))}))`
              : `${toInt(v.count, 3, 1, 500)}`;
          const saveTag = `_rp_${key}_${idx}`;
          out.push(`${pad}string ${saveTag}_x = _loopIndex, ${saveTag}_v = _loopValue;`);
          out.push(`${pad}try`);
          out.push(`${pad}{`);
          out.push(`${pad}    int _cnt_${key}_${idx} = ${countExpr};`);
          out.push(`${pad}    for (int _it_${key}_${idx} = 0; _it_${key}_${idx} < _cnt_${key}_${idx}; _it_${key}_${idx}++)`);
          out.push(`${pad}    {`);
          out.push(`${pad}        int ${lv} = ${startVal} + (_it_${key}_${idx} * ${stepVal});`);
          out.push(`${pad}        _loopIndex = _it_${key}_${idx}.ToString(); _loopValue = ${lv}.ToString();`);
          emitBody(node.body, pad + '        ', hasPlayer, pVar, `${key}_${idx}`, out, hasAttacker);
          out.push(`${pad}    }`);
          out.push(`${pad}}`);
          out.push(`${pad}finally { _loopIndex = ${saveTag}_x; _loopValue = ${saveTag}_v; }`);
          break;
        }
        case 'ctlWait': {
          const secs = Math.max(0.05, Math.min(300, Number(v.seconds ?? 0.35) || 0.35));
          if (usesForEach) {
            const wt = `_wt_${key}_${idx}`;
            out.push(`${pad}string ${wt}_i = _loopItem, ${wt}_x = _loopIndex, ${wt}_v = _loopValue, ${wt}_d = _loopDuration;`);
            out.push(`${pad}SafeCallDelayed(${secs}f, () =>`);
            out.push(`${pad}{`);
            out.push(`${pad}    string ${wt}_si = _loopItem, ${wt}_sx = _loopIndex, ${wt}_sv = _loopValue, ${wt}_sd = _loopDuration;`);
            out.push(`${pad}    _loopItem = ${wt}_i; _loopIndex = ${wt}_x; _loopValue = ${wt}_v; _loopDuration = ${wt}_d;`);
            out.push(`${pad}    try`);
            out.push(`${pad}    {`);
            emitBody(node.body, pad + '        ', hasPlayer, pVar, `${key}_${idx}`, out, hasAttacker);
            out.push(`${pad}    }`);
            out.push(`${pad}    finally { _loopItem = ${wt}_si; _loopIndex = ${wt}_sx; _loopValue = ${wt}_sv; _loopDuration = ${wt}_sd; }`);
            out.push(`${pad}});`);
          } else {
            out.push(`${pad}SafeCallDelayed(${secs}f, () =>`);
            out.push(`${pad}{`);
            emitBody(node.body, pad + '    ', hasPlayer, pVar, `${key}_${idx}`, out, hasAttacker);
            out.push(`${pad}});`);
          }
          break;
        }
        case 'varSet':
          out.push(`${pad}${sanitizeVar(String(v.name || 'score'))} = ${toFloatStr(v.value, 0)};`);
          break;
        case 'varChange':
          out.push(`${pad}${sanitizeVar(String(v.name || 'score'))} += ${toFloatStr(v.delta, 1)};`);
          break;
        case 'varSetString': {
          const expr = emitSmartText(node, String(v.value || ''), pRef, hasPlayer, pVar, pad, `sv_${key}_${idx}`, out);
          const svName = sanitizeStrVar(String(v.name || 'text'));
          if (String(v.mode || 'set') === 'append') {
            const sepRaw = String(v.separator ?? '\\n').replace(/\\n/g, '\n');
            out.push(`${pad}${svName} = string.IsNullOrEmpty(${svName}) ? ${expr} : ${svName} + ${esc(sepRaw)} + ${expr};`);
          } else {
            out.push(`${pad}${svName} = ${expr};`);
          }
          break;
        }
        case 'varPlayerGroup': {
          const gName = esc(String(v.groupName || 'temp1').trim() || 'temp1');
          const action = String(v.action || 'add');
          if (action === 'clear') {
            out.push(`${pad}_playerGroups.Remove(${gName});`);
          } else {
            const tExpr = renderTargetFor(v, hasPlayer, pVar, 'spectators', hasAttacker);
            if (action === 'replace') {
              const pgVar = `_pg_${key}_${idx}`;
              out.push(`${pad}var ${pgVar} = new HashSet<int>();`);
              out.push(`${pad}foreach (${profile.playerType} p in ${tExpr}) if (p != null) ${pgVar}.Add(GetPid(p));`);
              out.push(`${pad}_playerGroups[${gName}] = ${pgVar};`);
            } else if (action === 'remove') {
              const pgrVar = `_pgr_${key}_${idx}`;
              out.push(`${pad}if (_playerGroups.TryGetValue(${gName}, out var ${pgrVar})) foreach (${profile.playerType} p in ${tExpr}) if (p != null) ${pgrVar}.Remove(GetPid(p));`);
            } else {
              const pgaVar = `_pga_${key}_${idx}`;
              out.push(`${pad}if (!_playerGroups.TryGetValue(${gName}, out var ${pgaVar})) { ${pgaVar} = new HashSet<int>(); _playerGroups[${gName}] = ${pgaVar}; }`);
              out.push(`${pad}foreach (${profile.playerType} p in ${tExpr}) if (p != null) ${pgaVar}.Add(GetPid(p));`);
            }
          }
          break;
        }
      }
    });
  };

  // Resolve root event hats
  const hookRegs: string[] = [];
  const hookUnregs: string[] = [];
  const methodLines: string[] = [];
  const commandClasses: string[] = [];
  let evIdx = 0;

  const mapKeyForHat = (node: BlockNode): string | null => {
    const v = node.values;
    if (node.type === 'evPlayerLifecycle') {
      const e = String(v.event || 'join');
      if (e === 'join') return 'playerJoin';
      if (e === 'leave') return 'playerLeave';
      if (e === 'spawn') return 'playerSpawn';
      if (e === 'death') return 'playerDeath';
      if (e === 'hurt') return 'playerHurt';
      if (e === 'escaped') return 'playerEscaped';
      if (e === 'spectate') return 'playerSpectating';
      if (e === 'customRoleAssigned') return null;
      if (e === 'customRoleDeath') return 'playerDeath';
      if (e === 'customRoleEscaped') return 'playerEscaped';
    }
    if (node.type === 'evRoundLifecycle') return v.event === 'end' ? 'roundEnd' : v.event === 'waiting' ? 'roundWaiting' : 'roundStart';
    if (node.type === 'evFacilityEvent') return String(v.event || 'warheadStarted');
    if (node.type === 'evItemClass') {
      const a = String(v.action || 'used');
      return a === 'pickedUp' ? 'itemPickedUp' : a === 'dropped' ? 'itemDropped' : a === 'equipped' ? 'itemEquipped' : a === 'fired' ? 'specialFired' : a === 'hit' ? 'itemHit' : 'itemUsed';
    }
    if (node.type === 'evCustomFirearmHit') return 'playerHurting';
    if (node.type === 'evSpecialItem') {
      const a = String(v.action || 'fired');
      return a === 'charged' ? 'specialCharged' : a === 'hit' ? 'specialHit' : a === 'used' ? 'specialUsed' : 'specialFired';
    }
    if (node.type === 'evCommand') return 'commandRun';
    return null;
  };

  const customRoleAssignedBlocks: BlockNode[] = [];
  const specialChargeEvents: Array<{ mName: string; item: string }> = [];
  const keybindEntries: Array<{ settingId: number; label: string; keyCode: string; preventInGui: boolean; allowSpectators: boolean; hint: string; mName: string }> = [];

  project.scripts.forEach((node) => {
    if (!PALETTE_MAP[node.type]?.isHat) return;
    evIdx++;
    const v = node.values;
    if (node.type === 'evPlayerLifecycle' && v.event === 'customRoleAssigned') {
      customRoleAssignedBlocks.push(node);
      return;
    }
    if (node.type === 'evSpecialItem' && isLabApi && String(v.action || 'fired') === 'charged') {
      const mName = `OnSpecialCharged_${evIdx}`;
      specialChargeEvents.push({ mName, item: String(v.item || 'Jailbird') });
      methodLines.push(`        private void ${mName}(${profile.playerType} player)`);
      methodLines.push('        {');
      methodLines.push('            if (player == null) return;');
      emitBody(node.body, '            ', true, 'player', `ev${evIdx}`, methodLines);
      methodLines.push('        }');
      methodLines.push('');
      return;
    }
    const key = mapKeyForHat(node);
    const evMap: EventMapping | undefined = key ? profile.events[key] : undefined;
    if (node.type === 'evPlayerLifecycle' && v.event === 'spectate') {
      const handler = isLabApi ? 'PlayerEvents.ChangedSpectator' : 'PlayerEvents.ChangingSpectatedPlayer';
      const args = isLabApi
        ? 'LabApi.Events.Arguments.PlayerEvents.PlayerChangedSpectatorEventArgs'
        : 'Exiled.Events.EventArgs.Player.ChangingSpectatedPlayerEventArgs';
      const mName = `OnSpectate_${evIdx}`;
      hookRegs.push(`            ${handler} += ${mName};`);
      hookUnregs.push(`            ${handler} -= ${mName};`);
      methodLines.push(`        private void ${mName}(${args} ev)`);
      methodLines.push('        {');
      methodLines.push(`            ${profile.playerType} player = ev.Player;`);
      methodLines.push('            if (player == null) return;');
      emitBody(node.body, '            ', true, 'player', `ev${evIdx}`, methodLines);
      methodLines.push('        }');
      methodLines.push('');
      return;
    }
    if (node.type === 'evCommand') {
      const cmdRaw = String(v.commandName || 'testkit').trim().replace(/^[./]+/, '').toLowerCase();
      const cmd = cmdRaw || 'testkit';
      const replyText = String(v.reply || 'Command executed.');
      const allowRA = v.allowRemoteAdmin !== false;
      const allowCC = v.allowClientConsole !== false;
      const allowSC = v.allowServerConsole !== false;
      const perm = String(v.permission || '').trim();
      const cmdMethod = `RunCommand_${evIdx}`;
      const cmdCls = `Cmd_${className}_${evIdx}`;
      methodLines.push(`        public void ${cmdMethod}(${profile.playerType} player, ArraySegment<string> arguments)`);
      methodLines.push('        {');
      methodLines.push('            _ = arguments;');
      emitBody(node.body, '            ', true, 'player', `ev${evIdx}`, methodLines);
      methodLines.push('        }');
      methodLines.push('');
      const hasAnyScope = allowRA || allowCC || allowSC;
      if (allowRA || !hasAnyScope) commandClasses.push('    [CommandSystem.CommandHandler(typeof(CommandSystem.RemoteAdminCommandHandler))]');
      if (allowCC) commandClasses.push('    [CommandSystem.CommandHandler(typeof(CommandSystem.ClientCommandHandler))]');
      if (allowSC) commandClasses.push('    [CommandSystem.CommandHandler(typeof(CommandSystem.GameConsoleCommandHandler))]');
      commandClasses.push(`    public class ${cmdCls} : CommandSystem.ICommand`);
      commandClasses.push('    {');
      commandClasses.push(`        public string Command => ${esc(cmd)};`);
      commandClasses.push('        public string[] Aliases => Array.Empty<string>();');
      commandClasses.push(`        public string Description => ${esc(`${project.name || className} command: ${cmd}`)};`);
      commandClasses.push('        public bool Execute(ArraySegment<string> arguments, CommandSystem.ICommandSender sender, out string response)');
      commandClasses.push('        {');
      commandClasses.push(`            var inst = ${className}Plugin.Instance;`);
      commandClasses.push('            if (inst == null) { response = "Plugin is not enabled."; return false; }');
      if (perm) {
        commandClasses.push(`            if (!${className}Plugin.CheckCommandPermission(sender, ${esc(perm)})) { response = "Missing permission: " + ${esc(perm)}; return false; }`);
      }
      commandClasses.push(`            var player = ${className}Plugin.ResolveSenderPlayer(sender);`);
      commandClasses.push('            try');
      commandClasses.push('            {');
      commandClasses.push(`                inst.${cmdMethod}(player, arguments);`);
      commandClasses.push(`                response = ${esc(replyText)};`);
      commandClasses.push('                return true;');
      commandClasses.push('            }');
      commandClasses.push('            catch (Exception ex)');
      commandClasses.push('            {');
      commandClasses.push('                response = "Command error: " + ex.Message;');
      commandClasses.push('                return false;');
      commandClasses.push('            }');
      commandClasses.push('        }');
      commandClasses.push('    }');
      commandClasses.push('');
      return;
    }
    if (node.type === 'evKeybind') {
      const settingId = toInt(v.settingId, 100 + evIdx, 1, 999999);
      const label = String(v.label || `Plugin Action ${evIdx}`).trim() || `Plugin Action ${evIdx}`;
      const keyCode = String(v.keyCode || 'K');
      const preventInGui = v.preventInGui !== false;
      const allowSpectators = Boolean(v.allowSpectators);
      const hint = String(v.hint || '').trim();
      const mName = `OnKeybind_${evIdx}`;
      keybindEntries.push({ settingId, label, keyCode, preventInGui, allowSpectators, hint, mName });
      methodLines.push(`        private void ${mName}(${profile.playerType} player)`);
      methodLines.push('        {');
      methodLines.push('            if (player == null) return;');
      emitBody(node.body, '            ', true, 'player', `ev${evIdx}`, methodLines);
      methodLines.push('        }');
      methodLines.push('');
      return;
    }
    if (!evMap) return;
    const isCustomFirearmHit = node.type === 'evCustomFirearmHit';
    const isHitEvent = isCustomFirearmHit || (node.type === 'evItemClass' && String(v.action || 'used') === 'hit') || (node.type === 'evSpecialItem' && String(v.action || 'fired') === 'hit');
    const isLifecycleAttackerEvent =
      node.type === 'evPlayerLifecycle' &&
      ['hurt', 'death', 'customRoleDeath'].includes(String(v.event || ''));
    const hasEventAttacker = isHitEvent || (isLifecycleAttackerEvent && usesAttackerTarget);
    const mName = `OnEvent_${evIdx}`;
    hookRegs.push(`            ${evMap.handler} += ${mName};`);
    hookUnregs.push(`            ${evMap.handler} -= ${mName};`);
    methodLines.push(`        private void ${mName}(${evMap.args ? `${evMap.args} ev` : ''})`);
    methodLines.push('        {');
    if (evMap.hasPlayer) {
      methodLines.push(`            ${profile.playerType} player = ${evMap.playerExpr};`);
      methodLines.push('            if (player == null) return;');
    }
    if (isHitEvent) {
      methodLines.push(`            ${profile.playerType} attacker = ev.Attacker;`);
      methodLines.push('            if (attacker == null || attacker == player) return;');
    } else if (isLifecycleAttackerEvent && usesAttackerTarget) {
      methodLines.push(`            ${profile.playerType} attacker = ev.Attacker;`);
    }
    if (isCustomFirearmHit) {
      const cidRaw = String(v.customId || '').trim();
      const dmgMode = String(v.damageMode || 'keep');
      const dmgVal = toFloatStr(v.damageValue, 1);
      if (isLabApi) {
        methodLines.push('            if (ev.DamageHandler is not FirearmDamageHandler _cfh) return;');
        methodLines.push('            if (attacker.CurrentItem == null || _cfh.WeaponType != attacker.CurrentItem.Type) return;');
        methodLines.push(
          cidRaw
            ? `            if (!_customItemSerials.TryGetValue(attacker.CurrentItem.Serial, out string _cid) || _cid != ${esc(cidRaw)}) return;`
            : '            if (!_customItemSerials.TryGetValue(attacker.CurrentItem.Serial, out string _cid)) return;',
        );
        if (dmgMode === 'cancel') {
          methodLines.push('            ev.IsAllowed = false;');
          methodLines.push('            _cfh.Damage = 0f;');
        } else if (dmgMode === 'multiply') {
          methodLines.push(`            _cfh.Damage = Math.Max(0f, _cfh.Damage * ${dmgVal});`);
        } else if (dmgMode === 'set') {
          methodLines.push(`            _cfh.Damage = Math.Max(0f, ${dmgVal});`);
        }
      } else {
        methodLines.push('            if (ev.DamageHandler?.Type != Exiled.API.Enums.DamageType.Firearm) return;');
        methodLines.push('            if (attacker.CurrentItem == null) return;');
        methodLines.push(
          cidRaw
            ? `            if (!_customItemSerials.TryGetValue(attacker.CurrentItem.Serial, out string _cid) || _cid != ${esc(cidRaw)}) return;`
            : '            if (!_customItemSerials.TryGetValue(attacker.CurrentItem.Serial, out string _cid)) return;',
        );
        if (dmgMode === 'cancel') {
          methodLines.push('            ev.IsAllowed = false;');
          methodLines.push('            ev.Amount = 0f;');
        } else if (dmgMode === 'multiply') {
          methodLines.push(`            ev.Amount = Math.Max(0f, ev.Amount * ${dmgVal});`);
        } else if (dmgMode === 'set') {
          methodLines.push(`            ev.Amount = Math.Max(0f, ${dmgVal});`);
        }
      }
    }
    if (node.type === 'evItemClass') {
      if (isHitEvent && isLabApi) {
        methodLines.push('            string _dhType = ev.DamageHandler?.GetType().Name ?? "";');
        methodLines.push('            if (ev.DamageHandler is not AttackerDamageHandler || _dhType.IndexOf("Poison", StringComparison.OrdinalIgnoreCase) >= 0 || _dhType.IndexOf("Burn", StringComparison.OrdinalIgnoreCase) >= 0 || _dhType.IndexOf("Bleed", StringComparison.OrdinalIgnoreCase) >= 0 || _dhType.IndexOf("Corrode", StringComparison.OrdinalIgnoreCase) >= 0 || _dhType.IndexOf("Status", StringComparison.OrdinalIgnoreCase) >= 0) return;');
      } else if (isHitEvent && !isLabApi) {
        methodLines.push('            var _exDt = ev.DamageHandler?.Type ?? Exiled.API.Enums.DamageType.Unknown;');
        methodLines.push('            if (_exDt == Exiled.API.Enums.DamageType.Poison || _exDt == Exiled.API.Enums.DamageType.Bleeding || _exDt == Exiled.API.Enums.DamageType.Scp207 || _exDt == Exiled.API.Enums.DamageType.Asphyxiation || _exDt == Exiled.API.Enums.DamageType.Hypothermia || _exDt == Exiled.API.Enums.DamageType.CardiacArrest) return;');
      }
      if (v.matchMode === 'custom' && String(v.customId || '').trim() && evMap.serialExpr) {
        if (isHitEvent && isLabApi) {
          methodLines.push('            if (ev.DamageHandler is FirearmDamageHandler _cfdh && attacker.CurrentItem != null && _cfdh.WeaponType != attacker.CurrentItem.Type) return;');
        } else if (isHitEvent && !isLabApi && getItemKind(String(v.item || '')) === 'firearm') {
          methodLines.push('            if (_exDt != Exiled.API.Enums.DamageType.Firearm) return;');
        }
        methodLines.push(`            if (!_customItemSerials.TryGetValue((ushort)(${evMap.serialExpr}), out string _cid) || _cid != ${esc(String(v.customId))}) return;`);
      } else if (isHitEvent && isLabApi && getItemKind(String(v.item || 'Medkit')) === 'firearm') {
        methodLines.push(`            if (ev.DamageHandler is not FirearmDamageHandler _fdh || _fdh.WeaponType != ${profile.itemEnum}.${String(v.item || 'GunCOM18')}) return;`);
      } else if (isHitEvent && !isLabApi && getItemKind(String(v.item || 'Medkit')) === 'firearm') {
        methodLines.push(`            if (_exDt != Exiled.API.Enums.DamageType.Firearm || attacker.CurrentItem == null || attacker.CurrentItem.Type != ${profile.itemEnum}.${String(v.item || 'GunCOM18')}) return;`);
      } else if (evMap.itemExpr) {
        methodLines.push(`            if (${evMap.itemExpr} != ${profile.itemEnum}.${String(v.item || 'Medkit')}) return;`);
      }
    }
    if (node.type === 'evSpecialItem' && evMap.itemExpr) {
      methodLines.push(`            if (${evMap.itemExpr} != ${profile.itemEnum}.${String(v.item || 'MicroHID')}) return;`);
    }
    if (node.type === 'evPlayerLifecycle' && String(v.event).startsWith('customRole')) {
      const rid = String(v.customRoleId || '').trim();
      methodLines.push(rid ? `            if (!string.Equals(GetCustomClassId(player), ${esc(rid)}, StringComparison.OrdinalIgnoreCase)) return;` : '            if (string.IsNullOrEmpty(GetCustomClassId(player))) return;');
    }
    if (node.type === 'evFacilityEvent' && (String(v.event || '') === 'waveRespawning' || String(v.event || '') === 'waveRespawned')) {
      const wf = String(v.waveFilter || 'any');
      if (wf !== 'any') {
        methodLines.push(`            if (!WaveMatchesFilter(ev.Wave, ${esc(wf)})) return;`);
      }
      if (String(v.event || '') === 'waveRespawning' && Boolean(v.cancelWave)) {
        methodLines.push('            ev.IsAllowed = false;');
      }
    }
    if (node.type === 'evPlayerLifecycle' && String(v.event || 'join') === 'spawn' && containsInventoryAction(node.body)) {
      methodLines.push('            // Delay inventory actions after PlayerEvents.Spawned so base-game loadout initialization does not overwrite granted items.');
      methodLines.push('            var _spawnRole = player.Role;');
      methodLines.push('            SafeCallDelayed(0.2f, () =>');
      methodLines.push('            {');
      methodLines.push('                if (player == null || player.Role != _spawnRole) return;');
      emitBody(node.body, '                ', evMap.hasPlayer, 'player', `ev${evIdx}`, methodLines, hasEventAttacker);
      methodLines.push('            });');
    } else {
      emitBody(node.body, '            ', evMap.hasPlayer, 'player', `ev${evIdx}`, methodLines, hasEventAttacker);
    }
    methodLines.push('        }');
    methodLines.push('');
  });

  // Auto hooks — unify Friendly Fire + Firearm Damage into ONE deterministic Hurting handler
  const ffEv = profile.events.playerHurting || profile.events.playerHurt;
  const usesUnifiedHurting = (usesFfRules || usesFirearmDamage) && Boolean(ffEv);
  if (usesUnifiedHurting && ffEv) {
    hookRegs.push(`            ${ffEv.handler} += OnAutoUnifiedHurting;`);
    hookUnregs.push(`            ${ffEv.handler} -= OnAutoUnifiedHurting;`);
  }
  if (usesInfiniteAmmo && profile.events.specialFired) {
    hookRegs.push(`            ${profile.events.specialFired.handler} += OnAutoInfiniteAmmo;`);
    hookUnregs.push(`            ${profile.events.specialFired.handler} -= OnAutoInfiniteAmmo;`);
  }
  if (usesFirearmMagCap && profile.events.specialFired) {
    hookRegs.push(`            ${profile.events.specialFired.handler} += OnAutoFirearmMagCapShot;`);
    hookUnregs.push(`            ${profile.events.specialFired.handler} -= OnAutoFirearmMagCapShot;`);
  }
  if (usesFirearmMagCap && profile.events.itemEquipped) {
    hookRegs.push(`            ${profile.events.itemEquipped.handler} += OnAutoFirearmMagCapEquipped;`);
    hookUnregs.push(`            ${profile.events.itemEquipped.handler} -= OnAutoFirearmMagCapEquipped;`);
  }
  if (usesItemGlow && profile.events.itemDropped) {
    hookRegs.push(`            ${profile.events.itemDropped.handler} += OnAutoItemGlowDrop;`);
    hookUnregs.push(`            ${profile.events.itemDropped.handler} -= OnAutoItemGlowDrop;`);
  }
  if (usesItemGlow && profile.events.itemPickedUp) {
    hookRegs.push(`            ${profile.events.itemPickedUp.handler} += OnAutoItemGlowPickedUp;`);
    hookUnregs.push(`            ${profile.events.itemPickedUp.handler} -= OnAutoItemGlowPickedUp;`);
  }
  if (usesItemGlow && isLabApi) {
    hookRegs.push('            ServerEvents.PickupCreated += OnAutoItemGlowPickupCreated;');
    hookUnregs.push('            ServerEvents.PickupCreated -= OnAutoItemGlowPickupCreated;');
    hookRegs.push('            PlayerEvents.Joined += OnAutoItemGlowPlayerJoined;');
    hookUnregs.push('            PlayerEvents.Joined -= OnAutoItemGlowPlayerJoined;');
  }
  if (usesCustomClasses && usesCustomRoleClearOnDeath && isLabApi) {
    hookRegs.push('            PlayerEvents.Death += OnAutoCustomRoleDeath;');
    hookUnregs.push('            PlayerEvents.Death -= OnAutoCustomRoleDeath;');
  }
  if (usesCustomClasses && usesCustomRoleClearOnRoleChange && isLabApi) {
    hookRegs.push('            PlayerEvents.ChangedRole += OnAutoCustomRoleChangedRole;');
    hookUnregs.push('            PlayerEvents.ChangedRole -= OnAutoCustomRoleChangedRole;');
  }
  if (isLabApi && (usesSpecialChargeHook || usesJailbirdNoCharge || usesJailbirdInfinite)) {
    hookRegs.push('            PlayerEvents.ProcessingJailbirdMessage += OnAutoJailbirdProcessing;');
    hookUnregs.push('            PlayerEvents.ProcessingJailbirdMessage -= OnAutoJailbirdProcessing;');
  }
  if (usesKeybinds && isLabApi) {
    hookRegs.push('            PlayerEvents.Joined += OnAutoKeybindPlayerJoined;');
    hookUnregs.push('            PlayerEvents.Joined -= OnAutoKeybindPlayerJoined;');
  }
  const needsPlayerLeftCleanup = usesDisplayKit || usesPlayerGroups;
  if (needsPlayerLeftCleanup && profile.events.playerLeave) {
    hookRegs.push(`            ${profile.events.playerLeave.handler} += OnAutoPlayerLeft;`);
    hookUnregs.push(`            ${profile.events.playerLeave.handler} -= OnAutoPlayerLeft;`);
  }
  const needsSerialTracking = usesCustomItems || usesFirearmDamage || usesFirearmMagCap || usesInfiniteAmmo || usesJailbirdNoCharge || usesJailbirdInfinite;
  const needsRoundReset =
    needsSerialTracking ||
    usesItemGlow ||
    usesCustomClasses ||
    usesSpecialChargeHook ||
    usesMicroHidChargePoll ||
    usesKeybinds ||
    usesDisplayKit ||
    usesPlayerGroups ||
    usesFfRules;
  if (needsRoundReset) {
    const resetHandler = isLabApi ? 'ServerEvents.WaitingForPlayers' : 'ServerEvents.RestartingRound';
    hookRegs.push(`            ${resetHandler} += OnAutoRoundReset;`);
    hookUnregs.push(`            ${resetHandler} -= OnAutoRoundReset;`);
  }

  // Assemble Usings
  const usings = new Set<string>(profile.usings);
  const needsMec = isLabApi && (usesCoroutines || usesDisplayKit || usesItemGlow || usesMicroHidChargePoll || usesFirearm || usesCustomClasses || usesDummy || usesJailbirdInfinite);
  if (needsMec) usings.add('MEC');
  if (usesDisplayKit) {
    usings.add('DisplayKit.Elements');
    if (isLabApi) usings.add('DisplayKit.Enums');
    usings.add('UnityEngine');
    usings.add('UnityEngine.UIElements');
  }
  if (isLabApi) {
    if (usesLog || usesDisplayKit || usesDummy || usesWebhook || usesWriteLog || usesFirearm || usesJailbird || usesItemGlow || usesWave || usesWaveInfo || usesWarhead || usesDecon || usesCleanup || usesCassie || usesLights || usesDoors || usesTeleport || usesFfRules || usesCustomClasses || usesKeycard || usesCustomItems) {
      usings.add('LabApi.Features.Console');
    }
    if (usesKeybinds) {
      usings.add('UnityEngine');
      usings.add('UserSettings.ServerSpecific');
    }
    if (usesCommands) {
      usings.add('LabApi.Features.Permissions');
      usings.add('RemoteAdmin');
    }
    if (usesKeycard) {
      usings.add('Interactables.Interobjects.DoorUtils');
      usings.add('InventorySystem.Items.Keycards');
    }
    if (usesDecon) usings.add('LightContainmentZoneDecontamination');
    if (usesFfRules || usesFirearmDamage || usesHitGuard) usings.add('PlayerStatsSystem');
    if (usesEffects || usesForEachEffects) usings.add('CustomPlayerEffects');
    if (usesDoors || usesForEachDoors) usings.add('Interactables.Interobjects.DoorUtils');
    if (usesLights || usesDoors || usesForEachRooms || usesForEachDoors) usings.add('MapGeneration');
    if (usesFirearm) usings.add('InventorySystem.Items.Firearms.Attachments');
    if (usesWave || usesWaveInfo || usesWaveFilter || usesForEachPickups) usings.add('LabApi.Features.Wrappers');
  } else {
    if (usesFirearm) usings.add('InventorySystem.Items.Firearms.Attachments');
  }
  if (usesWebhook) {
    usings.add('System.Net.Http');
    usings.add('System.Text');
    usings.add('System.Threading.Tasks');
  }
  if (usesWriteLog) usings.add('System.IO');

  const lines: string[] = [];
  if (settings.includeCommentsInCs) {
    lines.push(`// Generated by ${getEditorBrandName(project.target)} — ${profile.label}`);
    lines.push('// Target build: SCP:SL 15.0 Public Beta (LabAPI direct wrappers)');
    if (usesDisplayKit) lines.push('// DisplayKit API: https://github.com/northwood-studios/LabAPI/wiki/DisplayKit');
  }
  Array.from(usings).forEach((u) => lines.push(`using ${u};`));
  if (usesItemGlow) {
    lines.push('using OutlineEffect = Effects.Outlines.OutlineEffect;');
  }
  lines.push('');
  lines.push(`namespace ${className}`);
  lines.push('{');
  const qualifiedBase = profile.pluginBaseClass === 'Plugin'
    ? 'LabApi.Loader.Features.Plugins.Plugin'
    : profile.pluginBaseClass;

  lines.push(`    public class ${className}Plugin : ${qualifiedBase}`);
  lines.push('    {');
  lines.push(`        public override string Name => ${esc(project.name || className)};`);
  if (isLabApi) {
    lines.push(`        public override string Description => ${esc(project.description || `Built with ${getEditorBrandName(project.target)}`)};`);
    lines.push(`        public override string Author => ${esc(project.author || 'Developer')};`);
    lines.push(`        public override Version Version => new Version(${esc(project.version || '1.0.0')});`);
    lines.push('        public override Version RequiredApiVersion => new Version(LabApiProperties.CompiledVersion);');
  } else {
    lines.push(`        public override string Author => ${esc(project.author || 'Developer')};`);
    lines.push(`        public override Version Version => new Version(${esc(project.version || '1.0.0')});`);
  }
  lines.push('');

  if (usesCommands) lines.push(`        public static ${className}Plugin Instance { get; private set; }`);
  lines.push('        private static readonly System.Random _rng = new System.Random();');
  if (usesDisplayKit) {
    lines.push('        // Keyed by canvas name -> playerId (0 = global whole-server canvas)');
    lines.push('        private readonly Dictionary<string, Dictionary<int, DisplayCanvas>> _dkCanvases = new Dictionary<string, Dictionary<int, DisplayCanvas>>(StringComparer.OrdinalIgnoreCase);');
  }
  if (usesCustomItems) lines.push('        private readonly Dictionary<ushort, string> _customItemSerials = new Dictionary<ushort, string>();');
  if (usesItemGlow) {
    lines.push('        private readonly Dictionary<string, (UnityEngine.Color Color, float Thickness, string Mode, float RefreshRate)> _itemGlows = new Dictionary<string, (UnityEngine.Color, float, string, float)>();');
    if (isLabApi) {
      lines.push('        private readonly HashSet<ushort> _activeGlowPickups = new HashSet<ushort>();');
      lines.push('        private readonly Dictionary<ushort, (UnityEngine.Color Color, float Thickness)> _appliedGlowState = new Dictionary<ushort, (UnityEngine.Color, float)>();');
      lines.push('        private readonly Dictionary<ushort, DateTime> _glowNextRefresh = new Dictionary<ushort, DateTime>();');
      lines.push('        private bool _glowLoopRunning = false;');
      lines.push('        private bool _glowJoinSyncPending = false;');
      lines.push(`        private float _glowRefreshSeconds = ${toFloatStr(glowIntervalSeconds, 3)};`);
    }
  }
  if (usesSpecialChargeHook) {
    lines.push('        private readonly Dictionary<int, DateTime> _specialChargeCooldown = new Dictionary<int, DateTime>();');
  }
  if (usesMicroHidChargePoll) {
    lines.push('        private bool _microChargeMonRunning = false;');
    lines.push('        private readonly Dictionary<int, bool> _microChargeActive = new Dictionary<int, bool>();');
    lines.push('        private readonly Dictionary<int, ushort> _microChargeLastSerial = new Dictionary<int, ushort>();');
  }
  if (usesCustomClasses) {
    lines.push('        private readonly Dictionary<int, string> _playerCustomClasses = new Dictionary<int, string>();');
    lines.push('        private readonly Dictionary<string, string> _customClassNames = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);');
    lines.push('        private readonly HashSet<int> _assigningCustomClass = new HashSet<int>();');
    lines.push('        private readonly Dictionary<int, int> _customClassAssignSeq = new Dictionary<int, int>();');
    lines.push('        private readonly HashSet<string> _customClassClearOnDeath = new HashSet<string>(StringComparer.OrdinalIgnoreCase);');
    lines.push('        private readonly HashSet<string> _customClassClearOnRoleChange = new HashSet<string>(StringComparer.OrdinalIgnoreCase);');
  }
  if (usesPlayerGroups) {
    lines.push('        private readonly Dictionary<string, HashSet<int>> _playerGroups = new Dictionary<string, HashSet<int>>(StringComparer.OrdinalIgnoreCase);');
  }
  if (usesFirearmDamage) lines.push('        private readonly Dictionary<ushort, float> _firearmDamageMult = new Dictionary<ushort, float>();');
  if (usesFirearmMagCap) {
    lines.push('        private readonly Dictionary<ushort, int> _firearmMagCaps = new Dictionary<ushort, int>();');
    if (isLabApi) {
      lines.push('        private readonly HashSet<int> _magCapHolders = new HashSet<int>();');
      lines.push('        private bool _magCapLoopRunning = false;');
    }
  }
  if (usesInfiniteAmmo) lines.push('        private readonly HashSet<ushort> _infiniteAmmoSerials = new HashSet<ushort>();');
  if (usesJailbirdNoCharge) lines.push('        private readonly HashSet<ushort> _noChargeJailbirdSerials = new HashSet<ushort>();');
  if (usesJailbirdInfinite) lines.push('        private readonly HashSet<ushort> _infiniteJailbirdSerials = new HashSet<ushort>();');
  if (usesForEach) lines.push('        private string _loopItem = "", _loopIndex = "0", _loopValue = "", _loopDuration = "";');
  if (usesKeybinds && isLabApi) {
    lines.push('        private readonly HashSet<int> _registeredKeybindIds = new HashSet<int>();');
    lines.push('        private readonly Dictionary<string, DateTime> _keybindCooldown = new Dictionary<string, DateTime>();');
  }
  if (usesFfRules) {
    lines.push('        private class FriendlyFireRule { public string AttackerScope, AttackerValue, Mode, VictimScope, VictimValue; public int AttackerPid, VictimPid; public float DamageMult; }');
    lines.push('        private readonly List<FriendlyFireRule> _ffRules = new List<FriendlyFireRule>();');
    if (isLabApi) {
      lines.push('        private bool _origFriendlyFire = false;');
      lines.push('        private bool _forcedFriendlyFire = false;');
    }
  }
  numVars.forEach((vn) => lines.push(`        private float ${vn} = 0f;`));
  strVars.forEach((sv) => lines.push(`        private string ${sv} = "";`));
  lines.push('');

  lines.push(`        public override void ${profile.enableMethod}()`);
  lines.push('        {');
  if (usesCommands) lines.push('            Instance = this;');
  if (usesFfRules && isLabApi) {
    lines.push('            _origFriendlyFire = Server.FriendlyFire;');
    if (usesFfAllowOrMult) {
      lines.push('            _forcedFriendlyFire = true;');
      lines.push('            Server.FriendlyFire = true;');
    }
  }
  lines.push(...hookRegs);
  if (usesKeybinds && isLabApi) {
    lines.push('            RegisterKeybindSettings();');
  }
  if (usesMicroHidChargePoll) {
    lines.push('            _microChargeMonRunning = true;');
    lines.push('            Timing.CallDelayed(0.15f, PollMicroHidCharges);');
  }
  lines.push('        }');
  lines.push('');

  lines.push(`        public override void ${profile.disableMethod}()`);
  lines.push('        {');
  if (usesMicroHidChargePoll) lines.push('            _microChargeMonRunning = false;');
  if (usesItemGlow && isLabApi) {
    lines.push('            _glowLoopRunning = false;');
    lines.push('            _glowJoinSyncPending = false;');
    lines.push('            _activeGlowPickups.Clear();');
    lines.push('            _appliedGlowState.Clear();');
    lines.push('            _glowNextRefresh.Clear();');
  }
  if (usesFirearmMagCap && isLabApi) {
    lines.push('            _magCapLoopRunning = false;');
    lines.push('            _magCapHolders.Clear();');
  }
  if (usesKeybinds && isLabApi) {
    lines.push('            UnregisterKeybindSettings();');
  }
  lines.push(...hookUnregs);
  if (usesFfRules && isLabApi) {
    lines.push('            if (_forcedFriendlyFire) { Server.FriendlyFire = _origFriendlyFire; _forcedFriendlyFire = false; }');
  }
  if (usesDisplayKit) {
    lines.push('            foreach (var k in _dkCanvases.Keys.ToList()) HideDisplayKitCanvas(k);');
  }
  if (usesCommands) lines.push('            Instance = null;');
  lines.push('        }');
  lines.push('');

  lines.push(...methodLines);

  if (needsPlayerLeftCleanup && profile.events.playerLeave) {
    lines.push(`        private void OnAutoPlayerLeft(${profile.events.playerLeave.args} ev)`);
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push(`                int pid = GetPid(${profile.events.playerLeave.playerExpr});`);
    lines.push('                if (pid == 0) return;');
    if (usesDisplayKit) lines.push('                CleanupPlayerDisplayKit(pid);');
    if (usesPlayerGroups) {
      lines.push('                foreach (var gk in _playerGroups.Keys.ToList()) { _playerGroups[gk].Remove(pid); if (_playerGroups[gk].Count == 0) _playerGroups.Remove(gk); }');
    }
    if (usesFirearmMagCap && isLabApi) lines.push('                _magCapHolders.Remove(pid);');
    lines.push('            } catch { }');
    lines.push('        }');
    lines.push('');
  }

  if (needsRoundReset) {
    lines.push('        private void OnAutoRoundReset()');
    lines.push('        {');
    if (usesCustomItems) lines.push('            _customItemSerials.Clear();');
    if (usesItemGlow && isLabApi) {
      lines.push('            _glowLoopRunning = false;');
      lines.push('            _glowJoinSyncPending = false;');
      lines.push('            _activeGlowPickups.Clear();');
      lines.push('            _appliedGlowState.Clear();');
      lines.push('            _glowNextRefresh.Clear();');
    }
    if (usesFirearmDamage) lines.push('            _firearmDamageMult.Clear();');
    if (usesFirearmMagCap) {
      lines.push('            _firearmMagCaps.Clear();');
      if (isLabApi) {
        lines.push('            _magCapLoopRunning = false;');
        lines.push('            _magCapHolders.Clear();');
      }
    }
    if (usesInfiniteAmmo) lines.push('            _infiniteAmmoSerials.Clear();');
    if (usesJailbirdNoCharge) lines.push('            _noChargeJailbirdSerials.Clear();');
    if (usesJailbirdInfinite) lines.push('            _infiniteJailbirdSerials.Clear();');
    if (usesCustomClasses) {
      lines.push('            _playerCustomClasses.Clear();');
      lines.push('            _assigningCustomClass.Clear();');
      lines.push('            _customClassAssignSeq.Clear();');
      lines.push('            _customClassClearOnDeath.Clear();');
      lines.push('            _customClassClearOnRoleChange.Clear();');
    }
    if (usesPlayerGroups) lines.push('            _playerGroups.Clear();');
    if (usesSpecialChargeHook) lines.push('            _specialChargeCooldown.Clear();');
    if (usesMicroHidChargePoll) {
      lines.push('            _microChargeActive.Clear();');
      lines.push('            _microChargeLastSerial.Clear();');
    }
    if (usesKeybinds && isLabApi) lines.push('            _keybindCooldown.Clear();');
    if (usesFfRules) lines.push('            _ffRules.RemoveAll(r => r.AttackerScope == "player" || r.VictimScope == "player");');
    if (usesDisplayKit) lines.push('            foreach (var k in _dkCanvases.Keys.ToList()) HideDisplayKitCanvas(k);');
    lines.push('        }');
  }

  if (needsSerialTracking) {
    lines.push('        private void PruneStaleSerials()');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push(`                var live = new HashSet<ushort>();`);
    lines.push(`                foreach (var p in ${profile.readyListExpr}) { if (p?.Items == null) continue; foreach (var it in p.Items) if (it != null && it.Serial != 0) live.Add(it.Serial); }`);
    if (isLabApi) {
      lines.push('                foreach (var pk in Pickup.List) if (pk != null && pk.Serial != 0) live.Add(pk.Serial);');
    } else {
      lines.push('                foreach (var pk in Exiled.API.Features.Pickups.Pickup.List) if (pk != null && pk.Serial != 0) live.Add(pk.Serial);');
    }
    if (usesCustomItems) lines.push('                foreach (var k in _customItemSerials.Keys.Where(k => !live.Contains(k)).ToList()) _customItemSerials.Remove(k);');
    if (usesFirearmDamage) lines.push('                foreach (var k in _firearmDamageMult.Keys.Where(k => !live.Contains(k)).ToList()) _firearmDamageMult.Remove(k);');
    if (usesFirearmMagCap) lines.push('                foreach (var k in _firearmMagCaps.Keys.Where(k => !live.Contains(k)).ToList()) _firearmMagCaps.Remove(k);');
    if (usesInfiniteAmmo) lines.push('                _infiniteAmmoSerials.RemoveWhere(k => !live.Contains(k));');
    if (usesJailbirdNoCharge) lines.push('                _noChargeJailbirdSerials.RemoveWhere(k => !live.Contains(k));');
    if (usesJailbirdInfinite) lines.push('                _infiniteJailbirdSerials.RemoveWhere(k => !live.Contains(k));');
    lines.push('            } catch { }');
    lines.push('        }');
  }

  // ==================== HELPERS ====================
  lines.push(`        private static int GetPid(${profile.playerType} p) => p != null ? p.PlayerId : 0;`);

  if (usesLog || usesDisplayKit || usesDummy || usesWebhook || usesWriteLog || usesFirearm || usesJailbird || usesItemGlow || usesWave || usesWaveInfo || usesWarhead || usesDecon || usesCleanup || usesCassie || usesLights || usesDoors || usesTeleport || usesFfRules || usesCustomClasses || usesKeycard || usesCustomItems) {
    lines.push(`        private static void LogInfo(string msg) { LabApi.Features.Console.Logger.Info("[${className}] " + msg); }`);
  }

  if (usesCoroutines) {
    if (isLabApi) {
      lines.push('        private static void SafeCallDelayed(float seconds, Action action)');
      lines.push('        {');
      lines.push('            float delay = Math.Max(0.05f, seconds);');
      lines.push(`            Timing.CallDelayed(delay, () => { try { action?.Invoke(); } catch (Exception ex) { ${usesLog ? 'LogInfo(ex.Message);' : '_ = ex;'} } });`);
      lines.push('        }');
    } else {
      lines.push('        private static void SafeCallDelayed(float seconds, Action action)');
      lines.push('        {');
      lines.push('            float delay = Math.Max(0.05f, seconds);');
      lines.push('            try');
      lines.push('            {');
      lines.push('                var timingType = AppDomain.CurrentDomain.GetAssemblies().SelectMany(a => { try { return a.GetTypes(); } catch { return Type.EmptyTypes; } }).FirstOrDefault(t => t.FullName == "MEC.Timing");');
      lines.push('                var callM = timingType?.GetMethods(BindingFlags.Static | BindingFlags.Public).FirstOrDefault(m => m.Name == "CallDelayed" && m.GetParameters().Length == 2 && m.GetParameters()[0].ParameterType == typeof(float) && m.GetParameters()[1].ParameterType == typeof(Action));');
      lines.push(`                if (callM != null) { callM.Invoke(null, new object[] { delay, new Action(() => { try { action?.Invoke(); } catch (Exception ex) { ${usesLog ? 'LogInfo(ex.Message);' : '_ = ex;'} } }) }); return; }`);
      lines.push('            } catch { }');
      lines.push('            System.Threading.Tasks.Task.Delay(TimeSpan.FromSeconds(delay)).ContinueWith(_ => { try { action?.Invoke(); } catch { } });');
      lines.push('        }');
    }
  }

  if (usesCommands) {
    if (isLabApi) {
      lines.push('        public static Player ResolveSenderPlayer(CommandSystem.ICommandSender sender) => sender != null ? Player.Get(sender) : null;');
      lines.push('        public static bool CheckCommandPermission(CommandSystem.ICommandSender sender, string perm)');
      lines.push('        {');
      lines.push('            if (string.IsNullOrWhiteSpace(perm) || sender == null) return true;');
      lines.push('            if (sender is not PlayerCommandSender) return true;');
      lines.push('            var p = Player.Get(sender);');
      lines.push('            if (p == null) return false;');
      lines.push('            string clean = perm.Trim();');
      lines.push('            if (p.HasPermissions(clean)) return true;');
      lines.push('            if (Enum.TryParse(clean, true, out PlayerPermissions pp) && p.HasPermission(pp)) return true;');
      lines.push('            return false;');
      lines.push('        }');
    } else {
      lines.push(`        public static ${profile.playerType} ResolveSenderPlayer(object sender) => sender is CommandSystem.ICommandSender cs ? ${profile.playerType}.Get(cs) : null;`);
      lines.push('        public static bool CheckCommandPermission(object sender, string perm)');
      lines.push('        {');
      lines.push('            if (string.IsNullOrWhiteSpace(perm) || sender == null) return true;');
      lines.push('            string sType = sender.GetType().Name;');
      lines.push('            if (sType.Contains("ServerConsole") || sType.Contains("Dedicated")) return true;');
      lines.push('            if (sender is CommandSystem.ICommandSender cs && Enum.TryParse(perm.Trim(), true, out PlayerPermissions pp)) return cs.CheckPermission(pp);');
      lines.push('            return false;');
      lines.push('        }');
    }
  }

  if (usesTargets) {
    const targetStatic = usesPlayerGroups || usesCustomClasses ? '' : 'static ';
    const atkParam = usesAttackerTarget ? `, ${profile.playerType} attacker = null` : '';
    lines.push(`        private ${targetStatic}List<${profile.playerType}> GetTargets(string target, ${profile.playerType} evPlayer, string targetArg = ""${atkParam})`);
    lines.push('        {');
    lines.push(`            var all = ${profile.readyListExpr}.Where(p => p != null).ToList();`);
    lines.push('            switch (target)');
    lines.push('            {');
    if (usesAttackerTarget) {
      lines.push(`                case "attacker": return attacker != null ? new List<${profile.playerType}> { attacker } : new List<${profile.playerType}>();`);
    }
    lines.push('                case "wholeServer": return all;');
    lines.push('                case "scps": return all.Where(p => p.Role.ToString().StartsWith("Scp")).ToList();');
    lines.push('                case "humans": return all.Where(p => p.IsAlive && !p.Role.ToString().StartsWith("Scp")).ToList();');
    lines.push(`                case "foundationForces": return all.Where(p => p.Role.ToString().StartsWith("Ntf") || p.Role == ${profile.roleEnum}.FacilityGuard).ToList();`);
    lines.push('                case "chaosForces": return all.Where(p => p.Role.ToString().StartsWith("Chaos")).ToList();');
    lines.push(`                case "classD": return all.Where(p => p.Role == ${profile.roleEnum}.ClassD).ToList();`);
    lines.push(`                case "scientists": return all.Where(p => p.Role == ${profile.roleEnum}.Scientist).ToList();`);
    lines.push(`                case "spectators": return all.Where(p => p.Role == ${profile.roleEnum}.Spectator).ToList();`);
    if (usesCustomClasses) {
      lines.push('                case "customClass": return string.IsNullOrWhiteSpace(targetArg) ? all.Where(p => !string.IsNullOrEmpty(GetCustomClassId(p))).ToList() : all.Where(p => string.Equals(GetCustomClassId(p), targetArg, StringComparison.OrdinalIgnoreCase)).ToList();');
    }
    if (usesPlayerGroups) {
      lines.push(`                case "group": return !string.IsNullOrWhiteSpace(targetArg) && _playerGroups.TryGetValue(targetArg, out var _pids) ? all.Where(p => _pids.Contains(GetPid(p))).ToList() : new List<${profile.playerType}>();`);
    }
    lines.push(`                default: return evPlayer != null ? new List<${profile.playerType}> { evPlayer } : new List<${profile.playerType}>();`);
    lines.push('            }');
    lines.push('        }');
  }

  if (usesPlayerGroups) {
    lines.push(`        private bool IsPlayerInGroup(${profile.playerType} p, string groupName) => p != null && !string.IsNullOrWhiteSpace(groupName) && _playerGroups.TryGetValue(groupName, out var pids) && pids.Contains(GetPid(p));`);
    lines.push('        private int GetPlayerGroupCount(string groupName) => !string.IsNullOrWhiteSpace(groupName) && _playerGroups.TryGetValue(groupName, out var pids) ? pids.Count : 0;');
  }

  if (usesDisplayKit) {
    lines.push('        private void HideDisplayKitCanvas(string name)');
    lines.push('        {');
    lines.push('            if (!_dkCanvases.TryGetValue(name, out var map) || map == null) return;');
    lines.push('            foreach (var c in map.Values) { try { c?.Destroy(); } catch { } }');
    lines.push('            _dkCanvases.Remove(name);');
    lines.push('        }');
    lines.push('        private void HideDisplayKitCanvasForPlayer(string name, int pid)');
    lines.push('        {');
    lines.push('            if (!_dkCanvases.TryGetValue(name, out var map) || map == null) return;');
    lines.push('            if (map.TryGetValue(pid, out var c)) { try { c?.Destroy(); } catch { } map.Remove(pid); }');
    lines.push('            if (map.Count == 0) _dkCanvases.Remove(name);');
    lines.push('        }');
    lines.push('        private void CleanupPlayerDisplayKit(int pid)');
    lines.push('        {');
    lines.push('            foreach (var name in _dkCanvases.Keys.ToList()) HideDisplayKitCanvasForPlayer(name, pid);');
    lines.push('        }');
    lines.push('        private void RemoveDisplayKitEntryIfMatch(string name, int ownerKey, DisplayCanvas expected)');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push('                if (_dkCanvases.TryGetValue(name, out var map) && map.TryGetValue(ownerKey, out var cur) && ReferenceEquals(cur, expected))');
    lines.push('                {');
    lines.push('                    try { expected?.Destroy(); } catch { }');
    lines.push('                    map.Remove(ownerKey);');
    lines.push('                    if (map.Count == 0) _dkCanvases.Remove(name);');
    lines.push('                }');
    lines.push('            } catch { }');
    lines.push('        }');
  }

  if (usesRoleCounts || usesFormatText) {
    lines.push(`        private static int CountScps() => ${profile.readyListExpr}.Count(p => p != null && p.Role.ToString().StartsWith("Scp"));`);
    lines.push(`        private static int CountHumans() => ${profile.readyListExpr}.Count(p => p != null && p.IsAlive && !p.Role.ToString().StartsWith("Scp"));`);
    lines.push(`        private static int CountSpectators() => ${profile.readyListExpr}.Count(p => p != null && p.Role == ${profile.roleEnum}.Spectator);`);
    lines.push('        private static double GetRoundMinutes() => Round.Duration.TotalMinutes;');
  }

  if (usesFormatText) {
    lines.push(`        private string FormatDynamicText(string text, ${profile.playerType} p, ${profile.playerType} target = null)`);
    lines.push('        {');
    lines.push('            if (string.IsNullOrEmpty(text)) return "";');
    lines.push('            try');
    lines.push('            {');
    lines.push('                var dur = Round.Duration;');
    lines.push('                var tp = target ?? p;');
    lines.push('                string rt = string.Format("{0:00}:{1:00}", (int)Math.Max(0, dur.TotalMinutes), Math.Max(0, dur.Seconds));');
    lines.push('                string nowStr = DateTime.Now.ToString("HH:mm:ss");');
    lines.push(`                string onlineStr = ${profile.readyListExpr}.Count().ToString();`);
    lines.push('                string scpsStr = CountScps().ToString();');
    lines.push('                string humansStr = CountHumans().ToString();');
    lines.push('                string specsStr = CountSpectators().ToString();');
    lines.push(`                string pCustom = ${usesCustomClasses ? 'GetCustomClassName(p)' : '"None"'};`);
    lines.push(`                string tpCustom = ${usesCustomClasses ? 'GetCustomClassName(tp)' : '"None"'};`);
    lines.push('                string pName = p?.Nickname ?? "Player";');
    lines.push('                string pRole = p?.Role.ToString() ?? "None";');
    lines.push('                string tpName = tp?.Nickname ?? "Player";');
    lines.push('                string tpRole = tp?.Role.ToString() ?? "None";');
    lines.push('                string hpStr = p != null ? ((int)p.Health).ToString() : "0";');
    lines.push('                string maxHpStr = p != null ? ((int)p.MaxHealth).ToString() : "0";');
    lines.push('                string ahpStr = p != null ? ((int)p.ArtificialHealth).ToString() : "0";');
    lines.push('                string r = text');
    lines.push('                    .Replace("[player]", pName).Replace("{player}", pName)');
    lines.push('                    .Replace("[role]", pRole).Replace("{role}", pRole)');
    lines.push('                    .Replace("[customClass]", pCustom).Replace("{customClass}", pCustom)');
    lines.push('                    .Replace("[customRole]", pCustom).Replace("{customRole}", pCustom)');
    lines.push('                    .Replace("[targetPlayer]", tpName).Replace("{targetPlayer}", tpName)');
    lines.push('                    .Replace("[targetRole]", tpRole).Replace("{targetRole}", tpRole)');
    lines.push('                    .Replace("[targetCustomRole]", tpCustom).Replace("{targetCustomRole}", tpCustom)');
    lines.push('                    .Replace("[hp]", hpStr).Replace("{hp}", hpStr)');
    lines.push('                    .Replace("[maxHp]", maxHpStr).Replace("{maxHp}", maxHpStr)');
    lines.push('                    .Replace("[ahp]", ahpStr).Replace("{ahp}", ahpStr)');
    lines.push('                    .Replace("[time]", nowStr).Replace("{time}", nowStr)');
    lines.push('                    .Replace("[roundTime]", rt).Replace("{roundTime}", rt)');
    lines.push('                    .Replace("[online]", onlineStr).Replace("{online}", onlineStr).Replace("[playersOnline]", onlineStr).Replace("{playersOnline}", onlineStr)');
    lines.push('                    .Replace("[SCPsLeft]", scpsStr).Replace("{SCPsLeft}", scpsStr)');
    lines.push('                    .Replace("[humansLeft]", humansStr).Replace("{humansLeft}", humansStr)');
    lines.push('                    .Replace("[specCount]", specsStr).Replace("{specCount}", specsStr);');
    if (usesForEach) {
      lines.push('                r = r.Replace("[loopItem]", _loopItem ?? "").Replace("{loopItem}", _loopItem ?? "").Replace("[loopIndex]", _loopIndex ?? "0").Replace("{loopIndex}", _loopIndex ?? "0").Replace("[loopValue]", _loopValue ?? "").Replace("{loopValue}", _loopValue ?? "").Replace("[loopDuration]", _loopDuration ?? "").Replace("{loopDuration}", _loopDuration ?? "");');
    }
    const reservedPlaceholders = new Set([
      'player', 'role', 'customclass', 'customrole',
      'targetplayer', 'targetrole', 'targetcustomrole',
      'hp', 'maxhp', 'ahp', 'time', 'roundtime',
      'online', 'playersonline', 'scpsleft', 'humansleft', 'speccount',
      'loopitem', 'loopindex', 'loopvalue', 'loopduration',
    ]);
    const claimedBare = new Set<string>();
    strVars.forEach((sv) => {
      const clean = sv.slice(2);
      const lower = clean.toLowerCase();
      let line = `                r = r.Replace("[str:${clean}]", ${sv} ?? "").Replace("{str:${clean}}", ${sv} ?? "")`;
      if (!reservedPlaceholders.has(lower) && !claimedBare.has(lower)) {
        claimedBare.add(lower);
        line += `.Replace("[${clean}]", ${sv} ?? "").Replace("{${clean}}", ${sv} ?? "")`;
      }
      lines.push(`${line};`);
    });
    numVars.forEach((nv) => {
      const clean = nv.slice(2);
      const lower = clean.toLowerCase();
      const expr = `((Math.Abs(${nv} % 1f) < 0.0001f) ? ((int)${nv}).ToString() : ${nv}.ToString("0.##"))`;
      lines.push(`                string _nv_${clean} = ${expr};`);
      let line = `                r = r.Replace("[var:${clean}]", _nv_${clean}).Replace("{var:${clean}}", _nv_${clean})`;
      if (!reservedPlaceholders.has(lower) && !claimedBare.has(lower)) {
        claimedBare.add(lower);
        line += `.Replace("[${clean}]", _nv_${clean}).Replace("{${clean}}", _nv_${clean})`;
      }
      lines.push(`${line};`);
    });
    lines.push('                return r;');
    lines.push('            } catch { return text; }');
    lines.push('        }');
  }

  // ==================== SERVER-SPECIFIC KEYBINDS ====================
  if (usesKeybinds && isLabApi) {
    lines.push('        private static ServerSpecificSettingBase CreateGroupHeaderSafe(string title)');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push('                foreach (var ctor in typeof(SSGroupHeader).GetConstructors().OrderBy(c => c.GetParameters().Length))');
    lines.push('                {');
    lines.push('                    var ps = ctor.GetParameters();');
    lines.push('                    var args = new object[ps.Length];');
    lines.push('                    bool ok = true;');
    lines.push('                    for (int i = 0; i < ps.Length; i++)');
    lines.push('                    {');
    lines.push('                        var pt = Nullable.GetUnderlyingType(ps[i].ParameterType) ?? ps[i].ParameterType;');
    lines.push('                        if (pt == typeof(string) && i == 0) args[i] = title;');
    lines.push('                        else if (ps[i].HasDefaultValue) args[i] = ps[i].DefaultValue;');
    lines.push('                        else if (pt == typeof(string)) args[i] = "";');
    lines.push('                        else if (pt == typeof(bool)) args[i] = false;');
    lines.push('                        else if (pt == typeof(int)) args[i] = 0;');
    lines.push('                        else { ok = false; break; }');
    lines.push('                    }');
    lines.push('                    if (ok) return (ServerSpecificSettingBase)ctor.Invoke(args);');
    lines.push('                }');
    lines.push('            } catch (Exception ex) { LogInfo("Keybind header ctor error: " + ex.Message); }');
    lines.push('            return null;');
    lines.push('        }');
    lines.push('        private static ServerSpecificSettingBase CreateKeybindSettingSafe(int settingId, string label, KeyCode suggestedKey, bool preventInGui, bool allowSpectators, string hint)');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push('                foreach (var ctor in typeof(SSKeybindSetting).GetConstructors().OrderByDescending(c => c.GetParameters().Length))');
    lines.push('                {');
    lines.push('                    var ps = ctor.GetParameters();');
    lines.push('                    var args = new object[ps.Length];');
    lines.push('                    bool ok = true;');
    lines.push('                    int strIdx = 0;');
    lines.push('                    int boolIdx = 0;');
    lines.push('                    for (int i = 0; i < ps.Length; i++)');
    lines.push('                    {');
    lines.push('                        var pt = Nullable.GetUnderlyingType(ps[i].ParameterType) ?? ps[i].ParameterType;');
    lines.push('                        string pn = (ps[i].Name ?? "").ToLowerInvariant();');
    lines.push('                        if (pt == typeof(int)) args[i] = pn.Contains("id") || i == 0 ? settingId : (ps[i].HasDefaultValue ? ps[i].DefaultValue : 0);');
    lines.push('                        else if (pt == typeof(byte)) args[i] = ps[i].HasDefaultValue ? ps[i].DefaultValue : (byte)0;');
    lines.push('                        else if (pt == typeof(string)) { args[i] = pn.Contains("hint") || pn.Contains("desc") ? (hint ?? "") : (strIdx == 0 ? label : (hint ?? "")); strIdx++; }');
    lines.push('                        else if (pt == typeof(KeyCode)) args[i] = suggestedKey;');
    lines.push('                        else if (pt == typeof(bool)) { args[i] = pn.Contains("spec") ? allowSpectators : pn.Contains("gui") || pn.Contains("prevent") ? preventInGui : (boolIdx == 0 ? preventInGui : allowSpectators); boolIdx++; }');
    lines.push('                        else if (ps[i].HasDefaultValue) args[i] = ps[i].DefaultValue;');
    lines.push('                        else { ok = false; break; }');
    lines.push('                    }');
    lines.push('                    if (ok) return (ServerSpecificSettingBase)ctor.Invoke(args);');
    lines.push('                }');
    lines.push('                LogInfo("Keybind warning: no compatible SSKeybindSetting constructor found for id=" + settingId);');
    lines.push('            } catch (Exception ex) { LogInfo("Keybind ctor error: " + ex.Message); }');
    lines.push('            return null;');
    lines.push('        }');
    lines.push('        private static void SendKeybindsToPlayer(ReferenceHub hub)');
    lines.push('        {');
    lines.push('            if (hub == null) return;');
    lines.push('            try');
    lines.push('            {');
    lines.push('                var m = typeof(ServerSpecificSettingsSync).GetMethods(BindingFlags.Static | BindingFlags.Public).FirstOrDefault(x => x.Name == "SendToPlayer" && x.GetParameters().Length >= 1 && x.GetParameters()[0].ParameterType == typeof(ReferenceHub));');
    lines.push('                if (m == null) { ServerSpecificSettingsSync.SendToAll(); return; }');
    lines.push('                var ps = m.GetParameters();');
    lines.push('                var args = new object[ps.Length];');
    lines.push('                args[0] = hub;');
    lines.push('                for (int i = 1; i < ps.Length; i++) args[i] = ps[i].HasDefaultValue ? ps[i].DefaultValue : null;');
    lines.push('                m.Invoke(null, args);');
    lines.push('            } catch (Exception ex) { LogInfo("Keybind SendToPlayer error: " + ex.Message); }');
    lines.push('        }');
    lines.push('        private void OnAutoKeybindPlayerJoined(PlayerJoinedEventArgs ev)');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push('                var hub = ev.Player?.ReferenceHub;');
    lines.push('                if (hub == null) return;');
    lines.push('                Timing.CallDelayed(0.6f, () => { try { if (hub != null && hub.gameObject != null) SendKeybindsToPlayer(hub); } catch { } });');
    lines.push('            } catch { }');
    lines.push('        }');
    lines.push('        private void RegisterKeybindSettings()');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push('                var list = ServerSpecificSettingsSync.DefinedSettings != null ? ServerSpecificSettingsSync.DefinedSettings.ToList() : new List<ServerSpecificSettingBase>();');
    lines.push('                _registeredKeybindIds.Clear();');
    lines.push(`                string grpTitle = ${esc(project.name || className)};`);
    lines.push('                if (!list.Any(x => x is SSGroupHeader gh && string.Equals(gh.Label, grpTitle, StringComparison.OrdinalIgnoreCase)))');
    lines.push('                {');
    lines.push('                    var header = CreateGroupHeaderSafe(grpTitle);');
    lines.push('                    if (header != null) list.Add(header);');
    lines.push('                }');
    lines.push('                int added = 0;');
    keybindEntries.forEach((kb) => {
      lines.push(`                { var s = CreateKeybindSettingSafe(${kb.settingId}, ${esc(kb.label)}, KeyCode.${kb.keyCode}, ${kb.preventInGui ? 'true' : 'false'}, ${kb.allowSpectators ? 'true' : 'false'}, ${esc(kb.hint)}); if (s != null) { list.RemoveAll(x => x != null && x.SettingId == ${kb.settingId}); list.Add(s); _registeredKeybindIds.Add(${kb.settingId}); added++; } }`);
    });
    lines.push('                ServerSpecificSettingsSync.DefinedSettings = list.ToArray();');
    lines.push('                ServerSpecificSettingsSync.ServerOnSettingValueReceived -= OnServerSpecificSettingReceived;');
    lines.push('                ServerSpecificSettingsSync.ServerOnSettingValueReceived += OnServerSpecificSettingReceived;');
    lines.push('                try { ServerSpecificSettingsSync.SendToAll(); } catch { }');
    lines.push('                LogInfo($"Registered {added} Server-Specific keybind(s) (DefinedSettings={ServerSpecificSettingsSync.DefinedSettings.Length}). Check Pause -> Settings -> Server-Specific.");');
    lines.push('            } catch (Exception ex) { LogInfo("Keybind register error: " + ex.Message); }');
    lines.push('        }');
    lines.push('        private void UnregisterKeybindSettings()');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push('                ServerSpecificSettingsSync.ServerOnSettingValueReceived -= OnServerSpecificSettingReceived;');
    lines.push('                if (ServerSpecificSettingsSync.DefinedSettings != null && _registeredKeybindIds.Count > 0)');
    lines.push('                    ServerSpecificSettingsSync.DefinedSettings = ServerSpecificSettingsSync.DefinedSettings.Where(x => x != null && !_registeredKeybindIds.Contains(x.SettingId)).ToArray();');
    lines.push('                _registeredKeybindIds.Clear();');
    lines.push('                _keybindCooldown.Clear();');
    lines.push('            } catch { }');
    lines.push('        }');
    lines.push('        private void OnServerSpecificSettingReceived(ReferenceHub hub, ServerSpecificSettingBase setting)');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push('                if (hub == null || setting is not SSKeybindSetting kb || !kb.SyncIsPressed) return;');
    lines.push('                var player = Player.Get(hub);');
    lines.push('                if (player == null) return;');
    lines.push('                string cdKey = GetPid(player) + ":" + kb.SettingId;');
    lines.push('                var now = DateTime.UtcNow;');
    lines.push('                if (_keybindCooldown.TryGetValue(cdKey, out var last) && (now - last).TotalSeconds < 0.15) return;');
    lines.push('                _keybindCooldown[cdKey] = now;');
    keybindEntries.forEach((kb) => {
      lines.push(`                if (kb.SettingId == ${kb.settingId}) { ${kb.mName}(player); return; }`);
    });
    lines.push('            } catch (Exception ex) { LogInfo("Keybind trigger error: " + ex.Message); }');
    lines.push('        }');
  }

  // ==================== FIREARMS ====================
  if (usesFirearm) {
    if (isLabApi) {
      lines.push('        private static void TrySetFirearmStoredAmmo(FirearmItem fi, int target)');
      lines.push('        {');
      lines.push('            if (fi == null || fi.IsDestroyed) return;');
      lines.push('            int max = fi.MaxAmmo;');
      lines.push('            int safeTarget = Math.Max(0, max > 0 ? Math.Min(target, max) : target);');
      lines.push('            try { fi.StoredAmmo = safeTarget; } catch (Exception ex) { LogInfo("Set stored ammo: " + ex.Message); }');
      lines.push('        }');
      if (usesFirearmMagCap) {
        lines.push('        private static void ClampMagAndRefund(Player p, FirearmItem fi, int cap)');
        lines.push('        {');
        lines.push('            if (fi == null || fi.IsDestroyed || cap <= 0) return;');
        lines.push('            int cur = fi.StoredAmmo;');
        lines.push('            if (cur <= cap) return;');
        lines.push('            int excess = cur - cap;');
        lines.push('            TrySetFirearmStoredAmmo(fi, cap);');
        lines.push('            if (p != null && excess > 0 && fi.AmmoType != ItemType.None)');
        lines.push('            { try { p.AddAmmo(fi.AmmoType, (ushort)Math.Min(2000, excess)); } catch { } }');
        lines.push('        }');
        lines.push('        private void StartMagCapWatchLoop()');
        lines.push('        {');
        lines.push('            if (_magCapLoopRunning || _magCapHolders.Count == 0) return;');
        lines.push('            _magCapLoopRunning = true;');
        lines.push('            Timing.CallDelayed(0.25f, WatchCappedFirearms);');
        lines.push('        }');
        lines.push('        private void WatchCappedFirearms()');
        lines.push('        {');
        lines.push('            if (!_magCapLoopRunning) return;');
        lines.push('            try');
        lines.push('            {');
        lines.push('                foreach (int pid in _magCapHolders.ToList())');
        lines.push('                {');
        lines.push('                    var p = Player.ReadyList.FirstOrDefault(x => x != null && x.PlayerId == pid);');
        lines.push('                    if (p == null || p.CurrentItem is not FirearmItem fi || !_firearmMagCaps.TryGetValue(fi.Serial, out int cap) || cap <= 0)');
        lines.push('                    { _magCapHolders.Remove(pid); continue; }');
        lines.push('                    ClampMagAndRefund(p, fi, cap);');
        lines.push('                }');
        lines.push('            } catch { }');
        lines.push('            if (_magCapHolders.Count > 0 && _magCapLoopRunning) Timing.CallDelayed(0.25f, WatchCappedFirearms);');
        lines.push('            else _magCapLoopRunning = false;');
        lines.push('        }');
        lines.push('        private void OnAutoFirearmMagCapShot(PlayerShotWeaponEventArgs ev)');
        lines.push('        {');
        lines.push('            try');
        lines.push('            {');
        lines.push('                var fi = ev.FirearmItem;');
        lines.push('                if (fi == null || !_firearmMagCaps.TryGetValue(fi.Serial, out int cap) || cap <= 0) return;');
        lines.push('                ClampMagAndRefund(ev.Player, fi, cap);');
        lines.push('            } catch { }');
        lines.push('        }');
        lines.push('        private void OnAutoFirearmMagCapEquipped(PlayerChangedItemEventArgs ev)');
        lines.push('        {');
        lines.push('            try');
        lines.push('            {');
        lines.push('                if (ev.Player == null) return;');
        lines.push('                int pid = GetPid(ev.Player);');
        lines.push('                if (ev.NewItem is not FirearmItem fi || !_firearmMagCaps.TryGetValue(fi.Serial, out int cap) || cap <= 0)');
        lines.push('                { _magCapHolders.Remove(pid); return; }');
        lines.push('                ClampMagAndRefund(ev.Player, fi, cap);');
        lines.push('                _magCapHolders.Add(pid);');
        lines.push('                StartMagCapWatchLoop();');
        lines.push('            } catch { }');
        lines.push('        }');
      }
      lines.push('        private void ApplyFirearmSettings(Player player, Item item, int ammo, int maxMagAmmo, int reserveAmmo, float dmgMult, bool inf, string attMode, string attCode, string slotCsv)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (item is not FirearmItem fi) return;');
      lines.push('                PruneStaleSerials();');
      if (usesFirearmDamage) lines.push('                if (fi.Serial != 0 && Math.Abs(dmgMult - 1f) > 0.001f) _firearmDamageMult[fi.Serial] = dmgMult;');
      if (usesFirearmMagCap) lines.push('                if (fi.Serial != 0 && maxMagAmmo > 0) _firearmMagCaps[fi.Serial] = maxMagAmmo;');
      if (usesInfiniteAmmo) lines.push('                if (fi.Serial != 0 && inf) _infiniteAmmoSerials.Add(fi.Serial);');
      lines.push('                // Apply attachments FIRST so magazine capacity reflects final attachments');
      lines.push('                if (attMode == "code" && !string.IsNullOrWhiteSpace(attCode) && uint.TryParse(attCode.Trim(), out uint parsedCode))');
      lines.push('                {');
      lines.push('                    fi.AttachmentsCode = fi.Base.ValidateAttachmentsCode(parsedCode);');
      lines.push('                }');
      lines.push('                else if (attMode == "slots" && !string.IsNullOrWhiteSpace(slotCsv))');
      lines.push('                {');
      lines.push('                    var attNames = new List<AttachmentName>();');
      lines.push('                    foreach (var rawTok in slotCsv.Split(new[] { \',\' }, StringSplitOptions.RemoveEmptyEntries))');
      lines.push('                    {');
      lines.push('                        string tok = rawTok.Trim();');
      lines.push('                        if (Enum.TryParse<AttachmentName>(tok, true, out var parsed)) attNames.Add(parsed);');
      lines.push('                        else LogInfo("Unknown AttachmentName \'" + tok + "\' on " + fi.Type + " — skipping.");');
      lines.push('                    }');
      lines.push('                    if (attNames.Count > 0)');
      lines.push('                    {');
      lines.push('                        var rawCode = fi.Base.GetCodeFromAttachmentNamesRaw(attNames.ToArray());');
      lines.push('                        fi.AttachmentsCode = fi.Base.ValidateAttachmentsCode(rawCode);');
      lines.push('                    }');
      lines.push('                }');
      lines.push('                if (maxMagAmmo > 0 && fi.MaxAmmo > 0 && maxMagAmmo > fi.MaxAmmo) LogInfo("Mag Cap " + maxMagAmmo + " exceeds vanilla max (" + fi.MaxAmmo + ") on " + fi.Type + "; clamping to vanilla max.");');
      lines.push('                void SetMagOnce() { if (fi.IsDestroyed) return; int realMax = fi.MaxAmmo; int effCap = (maxMagAmmo > 0 && realMax > 0) ? Math.Min(maxMagAmmo, realMax) : (realMax > 0 ? realMax : maxMagAmmo); int target = inf && effCap > 0 ? effCap : (effCap > 0 ? Math.Min(ammo, effCap) : ammo); TrySetFirearmStoredAmmo(fi, target); }');
      lines.push('                SetMagOnce();');
      lines.push('                if (player != null && reserveAmmo > 0 && fi.AmmoType != ItemType.None) player.AddAmmo(fi.AmmoType, (ushort)Math.Min(2000, reserveAmmo));');
      lines.push('            } catch (Exception ex) { LogInfo("Firearm error: " + ex.Message); }');
      lines.push('        }');
    } else {
      if (usesFirearmMagCap) {
        lines.push('        private void OnAutoFirearmMagCapShot(Exiled.Events.EventArgs.Player.ShotEventArgs ev) { try { if (ev.Firearm != null && _firearmMagCaps.TryGetValue(ev.Firearm.Serial, out int cap) && cap > 0 && ev.Firearm.MagazineAmmo > cap) { int excess = ev.Firearm.MagazineAmmo - cap; ev.Firearm.MagazineAmmo = cap; if (ev.Player != null && excess > 0) ev.Player.AddAmmo(ev.Firearm.AmmoType, (ushort)Math.Min(2000, excess)); } } catch { } }');
        lines.push('        private void OnAutoFirearmMagCapEquipped(Exiled.Events.EventArgs.Player.ChangingItemEventArgs ev) { try { if (ev.Item is Exiled.API.Features.Items.Firearm fa && _firearmMagCaps.TryGetValue(fa.Serial, out int cap) && cap > 0) { fa.MaxMagazineAmmo = cap; if (fa.MagazineAmmo > cap) fa.MagazineAmmo = cap; } } catch { } }');
      }
      lines.push('        private void ApplyFirearmSettings(Player player, Item item, int ammo, int maxMagAmmo, int reserveAmmo, float dmgMult, bool inf, string attMode, string attCode, string slotCsv)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (item is not Exiled.API.Features.Items.Firearm fa) return;');
      lines.push('                PruneStaleSerials();');
      if (usesFirearmDamage) lines.push('                if (fa.Serial != 0 && Math.Abs(dmgMult - 1f) > 0.001f) _firearmDamageMult[fa.Serial] = dmgMult;');
      if (usesFirearmMagCap) lines.push('                if (fa.Serial != 0 && maxMagAmmo > 0) { _firearmMagCaps[fa.Serial] = maxMagAmmo; fa.MaxMagazineAmmo = maxMagAmmo; }');
      if (usesInfiniteAmmo) lines.push('                if (fa.Serial != 0 && inf) _infiniteAmmoSerials.Add(fa.Serial);');
      lines.push('                // Apply attachments FIRST so magazine capacity reflects final attachments');
      lines.push('                if (attMode == "code" && !string.IsNullOrWhiteSpace(attCode) && uint.TryParse(attCode.Trim(), out uint parsedCode))');
      lines.push('                {');
      lines.push('                    fa.Base.ApplyAttachmentsCode(parsedCode, true);');
      lines.push('                }');
      lines.push('                else if (attMode == "slots" && !string.IsNullOrWhiteSpace(slotCsv))');
      lines.push('                {');
      lines.push('                    var attNames = new List<AttachmentName>();');
      lines.push('                    foreach (var rawTok in slotCsv.Split(new[] { \',\' }, StringSplitOptions.RemoveEmptyEntries))');
      lines.push('                    {');
      lines.push('                        string tok = rawTok.Trim();');
      lines.push('                        if (Enum.TryParse<AttachmentName>(tok, true, out var parsed)) attNames.Add(parsed);');
      lines.push('                        else LogInfo("Unknown AttachmentName \'" + tok + "\' on " + fa.Type + " — skipping.");');
      lines.push('                    }');
      lines.push('                    if (attNames.Count > 0)');
      lines.push('                    {');
      lines.push('                        uint code = fa.Base.GetCodeFromAttachmentNamesRaw(attNames.ToArray());');
      lines.push('                        fa.Base.ApplyAttachmentsCode(fa.Base.ValidateAttachmentsCode(code), true);');
      lines.push('                    }');
      lines.push('                }');
      lines.push('                int cap = maxMagAmmo > 0 ? maxMagAmmo : fa.MaxMagazineAmmo;');
      lines.push('                fa.MagazineAmmo = inf && cap > 0 ? cap : (cap > 0 ? Math.Min(ammo, cap) : ammo);');
      lines.push('                if (player != null && reserveAmmo > 0) player.AddAmmo(fa.AmmoType, (ushort)Math.Min(2000, reserveAmmo));');
      lines.push('            } catch (Exception ex) { LogInfo("Firearm error: " + ex.Message); }');
      lines.push('        }');
    }
  }
  if (usesInfiniteAmmo && profile.events.specialFired) {
    lines.push(`        private void OnAutoInfiniteAmmo(${profile.events.specialFired.args} ev)`);
    lines.push('        {');
    if (isLabApi) {
      lines.push(`            try { if (ev.FirearmItem != null && _infiniteAmmoSerials.Contains(ev.FirearmItem.Serial)) { int cap = ${usesFirearmMagCap ? '_firearmMagCaps.TryGetValue(ev.FirearmItem.Serial, out int c) && c > 0 ? c : ' : ''}ev.FirearmItem.MaxAmmo; if (cap > 0) TrySetFirearmStoredAmmo(ev.FirearmItem, cap); } } catch { }`);
    } else {
      lines.push(`            try { if (ev.Firearm != null && _infiniteAmmoSerials.Contains(ev.Firearm.Serial)) { int cap = ${usesFirearmMagCap ? '_firearmMagCaps.TryGetValue(ev.Firearm.Serial, out int c) && c > 0 ? c : ' : ''}ev.Firearm.MaxMagazineAmmo; if (cap > 0) ev.Firearm.MagazineAmmo = cap; } } catch { }`);
    }
    lines.push('        }');
  }

  // ==================== JAILBIRD & CHARGE ITEMS ====================
  if (usesJailbird) {
    lines.push(`        private void ApplyJailbirdSettings(${profile.playerType} p, ${isLabApi ? 'Item' : 'object'} item, bool noCharge, bool inf, int used)`);
    lines.push('        {');
    lines.push('            _ = p;');
    lines.push('            try');
    lines.push('            {');
    if (isLabApi) {
      lines.push('                if (item is not JailbirdItem jb) return;');
      if (usesJailbirdNoCharge) lines.push('                if (jb.Serial != 0 && noCharge) _noChargeJailbirdSerials.Add(jb.Serial);');
      if (usesJailbirdInfinite) lines.push('                if (jb.Serial != 0 && inf) _infiniteJailbirdSerials.Add(jb.Serial);');
      lines.push('                if (jb.Base != null) { jb.Base.TotalChargesPerformed = Math.Max(0, used); if (inf) jb.Base.TotalDamageDealt = 0f; }');
    } else {
      lines.push('                if (item is Exiled.API.Features.Items.Jailbird jb) { if (jb.Serial != 0 && noCharge) _noChargeJailbirdSerials.Add(jb.Serial); if (jb.Serial != 0 && inf) _infiniteJailbirdSerials.Add(jb.Serial); jb.TotalCharges = Math.Max(0, used); }');
    }
    lines.push('            } catch (Exception ex) { LogInfo("Jailbird error: " + ex.Message); }');
    lines.push('        }');
  }

  if (isLabApi && (usesSpecialChargeHook || usesJailbirdNoCharge || usesJailbirdInfinite)) {
    lines.push('        private void OnAutoJailbirdProcessing(PlayerProcessingJailbirdMessageEventArgs ev)');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push('                if (ev.Player == null || ev.JailbirdItem == null) return;');
    lines.push('                string m = ev.Message.ToString();');
    lines.push('                bool isChargeMsg = m.IndexOf("Charge", StringComparison.OrdinalIgnoreCase) >= 0 && m.IndexOf("Fail", StringComparison.OrdinalIgnoreCase) < 0;');
    if (usesJailbirdNoCharge) {
      lines.push('                if (_noChargeJailbirdSerials.Contains(ev.JailbirdItem.Serial) && m.IndexOf("Charge", StringComparison.OrdinalIgnoreCase) >= 0)');
      lines.push('                {');
      lines.push('                    try { var pAllow = ev.GetType().GetProperty("AllowAttack"); if (pAllow != null && pAllow.CanWrite) pAllow.SetValue(ev, false); } catch { }');
      lines.push('                    ev.IsAllowed = false;');
      lines.push('                    return;');
      lines.push('                }');
    }
    if (usesJailbirdInfinite) {
      lines.push('                if (_infiniteJailbirdSerials.Contains(ev.JailbirdItem.Serial))');
      lines.push('                {');
      lines.push('                    var jb = ev.JailbirdItem;');
      lines.push('                    Timing.CallDelayed(0.05f, () => { try { if (jb != null && !jb.IsDestroyed) { if (jb.Base != null) { jb.Base.TotalChargesPerformed = 0; jb.Base.TotalDamageDealt = 0f; } var mReset = jb.GetType().GetMethod("Reset", Type.EmptyTypes); mReset?.Invoke(jb, null); } } catch { } });');
      lines.push('                }');
    }
    if (usesSpecialChargeHook) {
      lines.push('                if (ev.IsAllowed && isChargeMsg) DispatchSpecialCharged(ev.Player, "Jailbird");');
    }
    lines.push('            } catch { }');
    lines.push('        }');
  }

  if (usesSpecialChargeHook) {
    lines.push(`        private void DispatchSpecialCharged(${profile.playerType} p, string itemName)`);
    lines.push('        {');
    lines.push('            if (p == null) return;');
    lines.push('            int pid = GetPid(p); var now = DateTime.UtcNow;');
    lines.push('            if (_specialChargeCooldown.TryGetValue(pid, out var last) && (now - last).TotalSeconds < 0.45) return;');
    lines.push('            _specialChargeCooldown[pid] = now;');
    specialChargeEvents.forEach((sc) => {
      lines.push(`            if (string.Equals(${esc(sc.item)}, itemName, StringComparison.OrdinalIgnoreCase)) ${sc.mName}(p);`);
    });
    lines.push('        }');
  }

  if (usesMicroHidChargePoll) {
    lines.push('        private void PollMicroHidCharges()');
    lines.push('        {');
    lines.push('            if (!_microChargeMonRunning) return;');
    lines.push('            try');
    lines.push('            {');
    lines.push('                foreach (var p in Player.ReadyList)');
    lines.push('                {');
    lines.push('                    if (p == null) continue; int pid = GetPid(p);');
    lines.push('                    ushort ser = p.CurrentItem?.Serial ?? 0;');
    lines.push('                    _microChargeLastSerial.TryGetValue(pid, out ushort prevSer);');
    lines.push('                    _microChargeActive.TryGetValue(pid, out bool wasChg);');
    lines.push('                    if (p.CurrentItem is not MicroHIDItem mh)');
    lines.push('                    {');
    lines.push('                        _microChargeActive[pid] = false; _microChargeLastSerial[pid] = ser; continue;');
    lines.push('                    }');
    lines.push('                    string ph = mh.Phase.ToString();');
    lines.push('                    bool isChg = mh.WindUpProgress > 0.05f || ph.IndexOf("Wind", StringComparison.OrdinalIgnoreCase) >= 0 || ph.IndexOf("Firing", StringComparison.OrdinalIgnoreCase) >= 0;');
    lines.push('                    if (isChg && !wasChg && ser == prevSer) DispatchSpecialCharged(p, "MicroHID");');
    lines.push('                    _microChargeActive[pid] = isChg; _microChargeLastSerial[pid] = ser;');
    lines.push('                }');
    lines.push('            } catch { }');
    lines.push('            if (_microChargeMonRunning) Timing.CallDelayed(0.08f, PollMicroHidCharges);');
    lines.push('        }');
  }

  if (usesCharge) {
    if (isLabApi) {
      lines.push('        private static void ApplyChargeSettings(Item item, float c) { try { if (item is RadioItem ri) ri.BatteryPercent = (byte)Math.Round(Math.Max(0f, Math.Min(1f, c)) * 100f); else if (item is MicroHIDItem mh) mh.Energy = Math.Max(0f, Math.Min(1f, c)); } catch { } }');
    } else {
      lines.push('        private static void ApplyChargeSettings(object item, float c) { try { var p = item?.GetType().GetProperty("BatteryPercent") ?? item?.GetType().GetProperty("Energy"); if (p != null && p.CanWrite) p.SetValue(item, Convert.ChangeType(p.Name == "BatteryPercent" ? Math.Round(c * 100f) : c, p.PropertyType)); } catch { } }');
    }
  }

  // ==================== CUSTOM KEYCARDS ====================
  if (usesKeycard) {
    if (isLabApi) {
      lines.push('        private static KeycardLevels BuildKeycardLevels(int c, int a, int ad)');
      lines.push('        {');
      lines.push('            var c3Int = typeof(KeycardLevels).GetConstructor(new[] { typeof(int), typeof(int), typeof(int) });');
      lines.push('            if (c3Int != null) return (KeycardLevels)c3Int.Invoke(new object[] { c, a, ad });');
      lines.push('            var c3Byte = typeof(KeycardLevels).GetConstructor(new[] { typeof(byte), typeof(byte), typeof(byte) });');
      lines.push('            if (c3Byte != null) return (KeycardLevels)c3Byte.Invoke(new object[] { (byte)c, (byte)a, (byte)ad });');
      lines.push('            ulong mask = 0;');
      lines.push('            void AddPerm(string hint) { if (Enum.TryParse(hint, true, out DoorPermissionFlags fl)) mask |= Convert.ToUInt64(fl); }');
      lines.push('            if (c >= 1 || ad >= 1) AddPerm("Checkpoints");');
      lines.push('            if (c >= 2 || a >= 2 || ad >= 2) AddPerm("ExitGates");');
      lines.push('            if (ad >= 2) AddPerm("Intercom");');
      lines.push('            if (ad >= 3) AddPerm("AlphaWarhead");');
      lines.push('            if (c >= 1) AddPerm("ContainmentLevelOne");');
      lines.push('            if (c >= 2) AddPerm("ContainmentLevelTwo");');
      lines.push('            if (c >= 3) AddPerm("ContainmentLevelThree");');
      lines.push('            if (a >= 1) AddPerm("ArmoryLevelOne");');
      lines.push('            if (a >= 2) AddPerm("ArmoryLevelTwo");');
      lines.push('            if (a >= 3) AddPerm("ArmoryLevelThree");');
      lines.push('            return new KeycardLevels((DoorPermissionFlags)Enum.ToObject(typeof(DoorPermissionFlags), mask));');
      lines.push('        }');
      lines.push('        private static KeycardItem GiveCustomKeycardSafe(Player player, string tpl, string inv, string ovl, string hld, string ser, string brd, string lbl, string dot, int ci, int c, int a, int ad)');
      lines.push('        {');
      lines.push('            if (player == null) return null;');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (!UnityEngine.ColorUtility.TryParseHtmlString(brd, out UnityEngine.Color colBrd)) colBrd = UnityEngine.Color.white;');
      lines.push('                if (!UnityEngine.ColorUtility.TryParseHtmlString(lbl, out UnityEngine.Color colLbl)) colLbl = UnityEngine.Color.white;');
      lines.push('                if (!UnityEngine.ColorUtility.TryParseHtmlString(dot, out UnityEngine.Color colDot)) colDot = UnityEngine.Color.yellow;');
      lines.push('                var levels = BuildKeycardLevels(c, a, ad);');
      lines.push('                byte wear = (byte)Math.Max(0, Math.Min(3, ci));');
      lines.push('                if (tpl.IndexOf("TaskForce", StringComparison.OrdinalIgnoreCase) >= 0)');
      lines.push('                    return KeycardItem.CreateCustomKeycardTaskForce(player, inv, hld, levels, colBrd, colDot, ser, Math.Max(0, Math.Min(3, ci)));');
      lines.push('                if (tpl.IndexOf("Metal", StringComparison.OrdinalIgnoreCase) >= 0)');
      lines.push('                    return KeycardItem.CreateCustomKeycardMetal(player, inv, hld, ovl, levels, colBrd, colDot, colLbl, wear, ser);');
      lines.push('                if (tpl.IndexOf("Management", StringComparison.OrdinalIgnoreCase) >= 0)');
      lines.push('                    return KeycardItem.CreateCustomKeycardManagement(player, inv, ovl, levels, colBrd, colDot, colLbl);');
      lines.push('                return KeycardItem.CreateCustomKeycardSite02(player, inv, hld, ovl, levels, colBrd, colDot, colLbl, wear);');
      lines.push('            }');
      lines.push('            catch (Exception ex) { LogInfo("CustomKeycard error: " + ex.Message); return null; }');
      lines.push('        }');
    } else {
      lines.push('        private static Exiled.API.Features.Items.Item GiveCustomKeycardSafe(Player player, string tpl, string inv, string ovl, string hld, string ser, string brd, string lbl, string dot, int ci, int c, int a, int ad)');
      lines.push('        {');
      lines.push('            if (player == null) return null;');
      lines.push('            var before = new HashSet<ushort>(player.Items?.Select(i => i.Serial) ?? Enumerable.Empty<ushort>());');
      lines.push('            string cDot = dot.TrimStart(\'#\'); string cBrd = brd.TrimStart(\'#\'); string cLbl = lbl.TrimStart(\'#\');');
      lines.push('            string cmd = $"ckeycard {GetPid(player)} {tpl} {inv.Replace(" ", "_")} {c} {a} {ad} {cDot} {cBrd} {ovl.Replace(" ", "_")} {cLbl} {hld.Replace(" ", "_")} {ci}";');
      lines.push('            RunServerCommand(cmd);');
      lines.push('            return player.Items?.FirstOrDefault(i => !before.Contains(i.Serial));');
      lines.push('        }');
    }
  }

  // ==================== ITEM OUTLINES (GLOW) ====================
  if (usesItemGlow) {
    if (isLabApi) {
      lines.push('        private void RemoveGlowTracking(ushort serial)');
      lines.push('        {');
      lines.push('            _activeGlowPickups.Remove(serial);');
      lines.push('            _appliedGlowState.Remove(serial);');
      lines.push('            _glowNextRefresh.Remove(serial);');
      lines.push('        }');
      lines.push('        private void ApplyPickupOutline(Pickup pickup, UnityEngine.Color col, float thickness, bool force = false)');
      lines.push('        {');
      lines.push('            if (pickup == null || pickup.IsDestroyed || pickup.Serial == 0) return;');
      lines.push('            float thick = Math.Max(0.5f, thickness);');
      lines.push('            if (!force && _appliedGlowState.TryGetValue(pickup.Serial, out var applied) && applied.Color == col && Math.Abs(applied.Thickness - thick) < 0.01f) return;');
      lines.push('            pickup.RemoveAllOutlines();');
      lines.push('            pickup.TryAddOutline(new OutlineEffect(0, col, thick, 0f, true, false, null));');
      lines.push('            _appliedGlowState[pickup.Serial] = (col, thick);');
      lines.push('        }');
      lines.push('        private bool HasIntervalGlowConfig()');
      lines.push('        {');
      lines.push('            foreach (var cfg in _itemGlows.Values) if (cfg.Mode == "interval") return true;');
      lines.push('            return false;');
      lines.push('        }');
      lines.push('        private void StartGlowRefreshLoop(float delaySeconds = -1f)');
      lines.push('        {');
      lines.push('            // Only runs when at least one active pickup uses "interval" mode.');
      lines.push('            // Default "event" mode applies outlines once per pickup when needed, with zero idle polling.');
      lines.push('            if (_glowLoopRunning || _activeGlowPickups.Count == 0 || !HasIntervalGlowConfig()) return;');
      lines.push('            _glowLoopRunning = true;');
      lines.push('            float wait = delaySeconds > 0f ? Math.Max(0.5f, Math.Min(30f, delaySeconds)) : Math.Max(0.5f, _glowRefreshSeconds);');
      lines.push('            Timing.CallDelayed(wait, RefreshTrackedGlowPickups);');
      lines.push('        }');
      lines.push('        private void RefreshTrackedGlowPickups()');
      lines.push('        {');
      lines.push('            if (!_glowLoopRunning) return;');
      lines.push('            bool anyInterval = false;');
      lines.push('            DateTime now = DateTime.UtcNow;');
      lines.push('            double nextWait = 30.0;');
      lines.push('            try');
      lines.push('            {');
      lines.push('                foreach (ushort serial in _activeGlowPickups.ToList())');
      lines.push('                {');
      lines.push('                    var pk = Pickup.Get(serial);');
      lines.push('                    if (pk == null || pk.IsDestroyed || !_customItemSerials.TryGetValue(serial, out string cid) || !_itemGlows.TryGetValue(cid, out var cfg))');
      lines.push('                    {');
      lines.push('                        RemoveGlowTracking(serial);');
      lines.push('                        continue;');
      lines.push('                    }');
      lines.push('                    if (cfg.Mode != "interval") { _glowNextRefresh.Remove(serial); continue; }');
      lines.push('                    anyInterval = true;');
      lines.push('                    if (!_glowNextRefresh.TryGetValue(serial, out DateTime due) || now >= due)');
      lines.push('                    {');
      lines.push('                        ApplyPickupOutline(pk, cfg.Color, cfg.Thickness, true);');
      lines.push('                        due = now.AddSeconds(cfg.RefreshRate);');
      lines.push('                        _glowNextRefresh[serial] = due;');
      lines.push('                    }');
      lines.push('                    double rem = (due - now).TotalSeconds;');
      lines.push('                    if (rem < nextWait) nextWait = rem;');
      lines.push('                }');
      lines.push('            } catch (Exception ex) { LogInfo("ItemOutline refresh error: " + ex.Message); }');
      lines.push('            if (_activeGlowPickups.Count > 0 && _glowLoopRunning && anyInterval)');
      lines.push('                Timing.CallDelayed(Math.Max(0.5f, Math.Min(30f, (float)nextWait)), RefreshTrackedGlowPickups);');
      lines.push('            else');
      lines.push('                _glowLoopRunning = false;');
      lines.push('        }');
      lines.push('        private void SetCustomItemGlowConfig(string cid, bool on, string color, float intensity, string mode = "event", float refreshRate = 3f)');
      lines.push('        {');
      lines.push('            if (!UnityEngine.ColorUtility.TryParseHtmlString(color, out UnityEngine.Color col)) col = UnityEngine.Color.cyan;');
      lines.push('            float thick = Math.Max(0.5f, Math.Min(10f, intensity));');
      lines.push('            string cleanMode = mode == "interval" ? "interval" : "event";');
      lines.push('            float cleanRate = Math.Max(0.5f, Math.Min(30f, refreshRate));');
      lines.push('            if (on) _itemGlows[cid] = (col, thick, cleanMode, cleanRate); else _itemGlows.Remove(cid);');
      lines.push('            float minInterval = _itemGlows.Values.Where(x => x.Mode == "interval").Select(x => x.RefreshRate).DefaultIfEmpty(3f).Min();');
      lines.push('            _glowRefreshSeconds = Math.Max(0.5f, Math.Min(30f, minInterval));');
      lines.push('            if (!on && !HasIntervalGlowConfig()) _glowLoopRunning = false;');
      lines.push('            try');
      lines.push('            {');
      lines.push('                DateTime now = DateTime.UtcNow;');
      lines.push('                bool anyTrackedForCfg = false;');
      lines.push('                foreach (var pk in Pickup.List.ToList())');
      lines.push('                {');
      lines.push('                    if (pk == null || pk.IsDestroyed || !_customItemSerials.TryGetValue(pk.Serial, out string mcid) || mcid != cid) continue;');
      lines.push('                    if (on)');
      lines.push('                    {');
      lines.push('                        anyTrackedForCfg = true;');
      lines.push('                        _activeGlowPickups.Add(pk.Serial);');
      lines.push('                        ApplyPickupOutline(pk, col, thick);');
      lines.push('                        if (cleanMode == "interval") _glowNextRefresh[pk.Serial] = now.AddSeconds(cleanRate);');
      lines.push('                        else _glowNextRefresh.Remove(pk.Serial);');
      lines.push('                    }');
      lines.push('                    else if (_activeGlowPickups.Contains(pk.Serial) || _appliedGlowState.ContainsKey(pk.Serial))');
      lines.push('                    {');
      lines.push('                        RemoveGlowTracking(pk.Serial);');
      lines.push('                        pk.RemoveAllOutlines();');
      lines.push('                    }');
      lines.push('                }');
      lines.push('                if (on && cleanMode == "interval" && anyTrackedForCfg) StartGlowRefreshLoop(cleanRate);');
      lines.push('            } catch (Exception ex) { LogInfo("ItemOutline sync error: " + ex.Message); }');
      lines.push('        }');
      lines.push('        private void TryApplyGlowForPickup(Pickup pickup)');
      lines.push('        {');
      lines.push('            if (pickup == null || pickup.IsDestroyed || pickup.Serial == 0) return;');
      lines.push('            if (!_customItemSerials.TryGetValue(pickup.Serial, out string cid)) return;');
      lines.push('            if (!_itemGlows.TryGetValue(cid, out var cfg)) return;');
      lines.push('            _activeGlowPickups.Add(pickup.Serial);');
      lines.push('            ApplyPickupOutline(pickup, cfg.Color, cfg.Thickness);');
      lines.push('            if (cfg.Mode == "interval")');
      lines.push('            {');
      lines.push('                _glowNextRefresh[pickup.Serial] = DateTime.UtcNow.AddSeconds(cfg.RefreshRate);');
      lines.push('                StartGlowRefreshLoop(cfg.RefreshRate);');
      lines.push('            }');
      lines.push('        }');
      lines.push('        private void OnAutoItemGlowPlayerJoined(PlayerJoinedEventArgs ev)');
      lines.push('        {');
      lines.push('            if (ev.Player == null || _activeGlowPickups.Count == 0 || _glowJoinSyncPending) return;');
      lines.push('            // Coalesce burst joins into a single delayed sync so we never spam redundant outline packets.');
      lines.push('            _glowJoinSyncPending = true;');
      lines.push('            Timing.CallDelayed(0.75f, () =>');
      lines.push('            {');
      lines.push('                _glowJoinSyncPending = false;');
      lines.push('                try');
      lines.push('                {');
      lines.push('                    foreach (ushort serial in _activeGlowPickups.ToList())');
      lines.push('                    {');
      lines.push('                        var pk = Pickup.Get(serial);');
      lines.push('                        if (pk == null || pk.IsDestroyed || !_customItemSerials.TryGetValue(serial, out string cid) || !_itemGlows.TryGetValue(cid, out var cfg)) { RemoveGlowTracking(serial); continue; }');
      lines.push('                        ApplyPickupOutline(pk, cfg.Color, cfg.Thickness, true);');
      lines.push('                    }');
      lines.push('                } catch { }');
      lines.push('            });');
      lines.push('        }');
      lines.push('        private void OnAutoItemGlowDrop(PlayerDroppedItemEventArgs ev) { try { TryApplyGlowForPickup(ev.Pickup); } catch { } }');
      lines.push('        private void OnAutoItemGlowPickupCreated(PickupCreatedEventArgs ev) { try { TryApplyGlowForPickup(ev.Pickup); } catch { } }');
      lines.push('        private void OnAutoItemGlowPickedUp(PlayerPickedUpItemEventArgs ev)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (ev.Item == null) return;');
      lines.push('                ushort serial = ev.Item.Serial;');
      lines.push('                bool wasTracked = _activeGlowPickups.Contains(serial) || _appliedGlowState.ContainsKey(serial);');
      lines.push('                if (!wasTracked) return;');
      lines.push('                RemoveGlowTracking(serial);');
      lines.push('                var pk = Pickup.Get(serial);');
      lines.push('                if (pk != null && !pk.IsDestroyed) pk.RemoveAllOutlines();');
      lines.push('            } catch { }');
      lines.push('        }');
    } else {
      lines.push('        private void SetCustomItemGlowConfig(string cid, bool on, string color, float intensity, float range, string mode = "event", float refreshRate = 3f)');
      lines.push('        {');
      lines.push('            if (!UnityEngine.ColorUtility.TryParseHtmlString(color, out UnityEngine.Color col)) col = UnityEngine.Color.cyan;');
      lines.push('            if (on) _itemGlows[cid] = (col, intensity, range, mode, refreshRate); else _itemGlows.Remove(cid);');
      lines.push('        }');
      if (profile.events.itemDropped) {
        lines.push(`        private void OnAutoItemGlowDrop(${profile.events.itemDropped.args} ev) { _ = ev; }`);
      }
      if (profile.events.itemPickedUp) {
        lines.push(`        private void OnAutoItemGlowPickedUp(${profile.events.itemPickedUp.args} ev) { _ = ev; }`);
      }
    }
  }

  // ==================== COMMANDS RUNNER ====================
  if (usesRunCommand) {
    if (isLabApi) {
      lines.push('        private static void RunServerCommand(string cmd)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                string clean = (cmd ?? "").Trim().TrimStart(\'/\');');
      lines.push('                if (string.IsNullOrEmpty(clean)) return;');
      lines.push('                string resp = Server.RunCommand(clean);');
      lines.push('                if (!string.IsNullOrEmpty(resp)) LogInfo("Command => " + resp);');
      lines.push('            } catch (Exception ex) { LogInfo("RunServerCommand: " + ex.Message); }');
      lines.push('        }');
    } else {
      lines.push('        private static void RunServerCommand(string cmd) { try { string clean = (cmd ?? "").Trim().TrimStart(\'/\'); if (!string.IsNullOrEmpty(clean)) Exiled.API.Features.Server.ExecuteCommand("/" + clean); } catch (Exception ex) { LogInfo("RunServerCommand: " + ex.Message); } }');
    }
  }

  // ==================== INVENTORY / DETAIN / MUTE ====================
  if (usesClearInv) {
    if (isLabApi) {
      lines.push('        private static void TryClearInventory(Player p, bool clearAmmo) { try { p.ClearInventory(clearAmmo, true); } catch { } }');
    } else {
      lines.push('        private static void TryClearInventory(Player p, bool clearAmmo) { try { p.ClearInventory(); if (clearAmmo) foreach (var a in new[] { ItemType.Ammo9x19, ItemType.Ammo556x45, ItemType.Ammo762x39, ItemType.Ammo12gauge, ItemType.Ammo44cal }) p.SetAmmo(a, 0); } catch { } }');
    }
  }
  if (usesAmmo) {
    if (isLabApi) {
      lines.push('        private static void TryModifyAmmo(Player p, ItemType type, string mode, int amount) { try { int cur = p.GetAmmo(type); int next = mode == "set" ? amount : mode == "add" ? cur + amount : Math.Max(0, cur - amount); p.SetAmmo(type, (ushort)Math.Max(0, Math.Min(65000, next))); } catch { } }');
    } else {
      lines.push('        private static void TryModifyAmmo(Player p, ItemType type, string mode, int amount) { try { int cur = p.GetAmmo(type); int next = mode == "set" ? amount : mode == "add" ? cur + amount : Math.Max(0, cur - amount); p.SetAmmo(type, (ushort)Math.Max(0, Math.Min(65000, next))); } catch { } }');
    }
  }
  if (usesRemoveItem) {
    if (isLabApi) {
      lines.push('        private static void TryRemoveItem(Player p, ItemType type, bool all) { try { p.RemoveItem(type, all ? 999 : 1); } catch { } }');
    } else {
      lines.push('        private static void TryRemoveItem(Player p, ItemType type, bool all) { try { foreach (var it in p.Items.Where(i => i.Type == type).ToList()) { p.RemoveItem(it); if (!all) break; } } catch { } }');
    }
  }
  if (usesDetain) {
    if (isLabApi) {
      lines.push('        private static void TrySetDetained(Player p, bool detained) { try { p.IsDisarmed = detained; } catch { } }');
    } else {
      lines.push('        private static void TrySetDetained(Player p, bool detained) { try { p.IsCuffed = detained; } catch { } }');
    }
  }
  if (usesMute) {
    if (isLabApi) {
      lines.push('        private static void TrySetMuted(Player p, string scope, bool muted)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (scope == "voice" || scope == "both") { if (muted) p.Mute(true); else p.Unmute(true); }');
      lines.push('                if (scope == "intercom" || scope == "both") { if (muted) p.IntercomMute(true); else p.IntercomUnmute(true); }');
      lines.push('            } catch { }');
      lines.push('        }');
    } else {
      lines.push('        private static void TrySetMuted(Player p, string scope, bool muted) { try { if (scope == "voice" || scope == "both") p.IsMuted = muted; if (scope == "intercom" || scope == "both") p.IsIntercomMuted = muted; } catch { } }');
    }
  }

  // ==================== CUSTOM ROLES ====================
  if (usesCustomClasses) {
    lines.push(`        private string GetCustomClassId(${profile.playerType} p) => p != null && _playerCustomClasses.TryGetValue(GetPid(p), out string c) ? c : "";`);
    lines.push(`        private string GetCustomClassName(${profile.playerType} p) { string c = GetCustomClassId(p); return _customClassNames.TryGetValue(c, out string n) ? n : c; }`);
    lines.push(`        private void ClearCustomClass(${profile.playerType} p, bool clearInfo)`);
    lines.push('        {');
    lines.push('            if (p == null) return;');
    lines.push('            _playerCustomClasses.Remove(GetPid(p));');
    lines.push('            if (clearInfo) TrySetUserTag(p, "CustomInfo", "", "");');
    lines.push('        }');
    const loadouts = settings.loadoutTemplates || [];
    lines.push(`        private static void ApplyInventoryTemplate(${profile.playerType} player, string tpl)`);
    lines.push('        {');
    lines.push('            switch (tpl)');
    lines.push('            {');
    loadouts.forEach((l) => {
      const items = l.items.map((it) => `${renderSnippet(profile.snippets.giveItem, { p: 'player', item: it })};`).join(' ');
      const ammos = (l.ammo || []).map((a) => `TryModifyAmmo(player, ${profile.itemEnum}.${a.ammoType}, "set", ${a.amount});`).join(' ');
      lines.push(`                case ${esc(l.id)}: ${items} ${ammos} break;`);
    });
    lines.push('            }');
    lines.push('        }');
    lines.push(`        private void AssignCustomClassSafe(${profile.playerType} player, string id, string name, ${profile.roleEnum} baseRole, bool dontRespawn, string info, string dest, bool clearInv, bool clearAmmo, string tpl, bool clearOnDeath = true, bool clearOnRoleChange = true)`);
    lines.push('        {');
    lines.push('            if (player == null) return;');
    lines.push('            int pid = GetPid(player);');
    lines.push('            int seq = (_customClassAssignSeq.TryGetValue(pid, out int curSeq) ? curSeq : 0) + 1;');
    lines.push('            _customClassAssignSeq[pid] = seq;');
    lines.push('            _playerCustomClasses[pid] = id; _customClassNames[id] = name;');
    lines.push('            if (clearOnDeath) _customClassClearOnDeath.Add(id); else _customClassClearOnDeath.Remove(id);');
    lines.push('            if (clearOnRoleChange) _customClassClearOnRoleChange.Add(id); else _customClassClearOnRoleChange.Remove(id);');
    lines.push('            Action apply = () =>');
    lines.push('            {');
    lines.push('                if (!_customClassAssignSeq.TryGetValue(pid, out int activeSeq) || activeSeq != seq) return;');
    lines.push('                _assigningCustomClass.Remove(pid);');
    lines.push('                if (player == null) return;');
    lines.push('                if (clearInv) TryClearInventory(player, clearAmmo);');
    lines.push('                if (tpl != "none" && tpl != "empty") ApplyInventoryTemplate(player, tpl);');
    lines.push('                if (!string.IsNullOrEmpty(info)) TrySetUserTag(player, "CustomInfo", info, "");');
    lines.push('                if (dest != "keep") TryTeleportPlayer(player, dest, 0f, 1000f, 0f);');
    if (customRoleAssignedBlocks.length > 0) {
      customRoleAssignedBlocks.forEach((blk, bi) => {
        const rid = String(blk.values.customRoleId || '').trim();
        lines.push(rid ? `                if (string.Equals(id, ${esc(rid)}, StringComparison.OrdinalIgnoreCase)) {` : '                {');
        emitBody(blk.body, '                    ', true, 'player', `cr_${bi}`, lines);
        lines.push('                }');
      });
    }
    lines.push('            };');
    lines.push('            if (!dontRespawn) { _assigningCustomClass.Add(pid); player.SetRole(baseRole); SafeCallDelayed(0.35f, apply); } else apply();');
    lines.push('        }');
    if (usesCustomRoleClearOnDeath && isLabApi) {
      lines.push('        private void OnAutoCustomRoleDeath(PlayerDeathEventArgs ev)');
      lines.push('        {');
      lines.push('            try { if (ev.Player == null) return; string cid = GetCustomClassId(ev.Player); if (!string.IsNullOrEmpty(cid) && _customClassClearOnDeath.Contains(cid)) ClearCustomClass(ev.Player, true); } catch { }');
      lines.push('        }');
    }
    if (usesCustomRoleClearOnRoleChange && isLabApi) {
      lines.push('        private void OnAutoCustomRoleChangedRole(PlayerChangedRoleEventArgs ev)');
      lines.push('        {');
      lines.push('            try { if (ev.Player == null) return; int pid = GetPid(ev.Player); if (_assigningCustomClass.Contains(pid)) return; string cid = GetCustomClassId(ev.Player); if (!string.IsNullOrEmpty(cid) && _customClassClearOnRoleChange.Contains(cid)) ClearCustomClass(ev.Player, true); } catch { }');
      lines.push('        }');
    }
  }

  if (usesStatHelper || usesFormatText) {
    if (isLabApi) {
      lines.push('        private static float GetStamina(Player p) => p != null ? p.StaminaRemaining : 1f;');
      lines.push('        private static void TryModifyStat(Player p, string prop, string op, float val)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (p == null) return;');
      lines.push('                if (prop == "Stamina") { float cur = p.StaminaRemaining; p.StaminaRemaining = Math.Max(0f, Math.Min(1f, op == "set" ? val : op == "add" ? cur + val : cur - val)); return; }');
      lines.push('                LogInfo("TryModifyStat: \'" + prop + "\' is not supported on LabAPI 15.0 Player (EXILED-only). Use Stamina (0-1) or status effects like Invigorated / Exhausted.");');
      lines.push('            } catch { }');
      lines.push('        }');
    } else {
      lines.push('        private static float GetStamina(Player p) => p != null ? p.Stamina.RemainingStamina : 1f;');
      lines.push('        private static void TryModifyStat(Player p, string prop, string op, float val)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (p == null) return;');
      lines.push('                if (prop == "Stamina") { float cur = p.Stamina.RemainingStamina; p.Stamina.RemainingStamina = op == "set" ? val : op == "add" ? cur + val : Math.Max(0f, cur - val); return; }');
      lines.push('                var pi = p.Stamina?.GetType().GetProperty(prop, BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic) ?? p.GetType().GetProperty(prop, BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic);');
      lines.push('                if (pi != null && pi.CanRead && pi.CanWrite) { object host = pi.DeclaringType == p.GetType() ? (object)p : p.Stamina; float cur = Convert.ToSingle(pi.GetValue(host)); float next = Math.Max(0f, op == "set" ? val : op == "add" ? cur + val : cur - val); pi.SetValue(host, Convert.ChangeType(next, pi.PropertyType)); }');
      lines.push('            } catch { }');
      lines.push('        }');
    }
  }

  if (usesHealKill) {
    lines.push(`        private static void TryHealOrDamage(${profile.playerType} p, string mode, float amount, string reason) { try { if (mode == "heal") p.Heal(amount); else if (mode == "kill") p.Kill(reason); else p.Damage(amount, reason); } catch { } }`);
  }

  // ==================== EFFECTS ====================
  if (usesEffects || usesForEachEffects) {
    lines.push('        private static string FormatEffectDuration(object e)');
    lines.push('        {');
    lines.push('            try');
    lines.push('            {');
    lines.push('                var t = e?.GetType(); if (t == null) return "∞";');
    lines.push('                var p = t.GetProperty("TimeLeft") ?? t.GetProperty("RemainingTime") ?? t.GetProperty("Duration");');
    lines.push('                if (p != null) { float secs = Convert.ToSingle(p.GetValue(e)); return secs > 0.01f ? $"{secs:0.0}s" : "∞"; }');
    lines.push('            } catch { }');
    lines.push('            return "∞";');
    lines.push('        }');
    if (isLabApi) {
      lines.push('        private static void TryEnableEffect(Player p, string name, byte intensity, float secs) { try { if (p != null && p.TryGetEffect(name, out var fx)) p.EnableEffect(fx, intensity, secs, false); } catch { } }');
      lines.push('        private static void TryDisableEffect(Player p, string name) { try { if (p != null && p.TryGetEffect(name, out var fx)) p.DisableEffect(fx); } catch { } }');
      lines.push('        private static void TryClearEffects(Player p) { try { p?.DisableAllEffects(); } catch { } }');
      lines.push('        private static bool IsEffectActive(Player p, string name) { try { return p?.ActiveEffects.Any(e => e != null && e.GetType().Name.IndexOf(name, StringComparison.OrdinalIgnoreCase) >= 0) ?? false; } catch { return false; } }');
      lines.push('        private static List<(string Name, string Intensity, string Duration)> GetActiveEffects(Player p) { var list = new List<(string, string, string)>(); try { if (p != null) foreach (var e in p.ActiveEffects) if (e != null) list.Add((e.GetType().Name, e.Intensity.ToString(), FormatEffectDuration(e))); } catch { } return list; }');
    } else {
      lines.push('        private static void TryEnableEffect(Player p, string name, byte intensity, float secs) { try { if (Enum.TryParse(name, true, out EffectType et)) p.EnableEffect(et, intensity, secs); } catch { } }');
      lines.push('        private static void TryDisableEffect(Player p, string name) { try { if (Enum.TryParse(name, true, out EffectType et)) p.DisableEffect(et); } catch { } }');
      lines.push('        private static void TryClearEffects(Player p) { try { p.DisableAllEffects(); } catch { } }');
      lines.push('        private static bool IsEffectActive(Player p, string name) { try { return p.ActiveEffects.Any(e => e.GetType().Name.IndexOf(name, StringComparison.OrdinalIgnoreCase) >= 0); } catch { return false; } }');
      lines.push('        private static List<(string Name, string Intensity, string Duration)> GetActiveEffects(Player p) { var list = new List<(string, string, string)>(); try { foreach (var e in p.ActiveEffects) if (e != null) list.Add((e.GetType().Name, e.Intensity.ToString(), FormatEffectDuration(e))); } catch { } return list; }');
    }
  }

  // ==================== FLAGS / TELEPORT / SCALE / TAGS ====================
  if (usesPlayerFlag) {
    if (isLabApi) {
      lines.push('        private static void TrySetPlayerFlag(Player p, string flag, string state)');
      lines.push('        {');
      lines.push('            if (p == null) return;');
      lines.push('            bool cur = CheckPlayerFlag(p, flag);');
      lines.push('            bool next = state == "enable" ? true : state == "disable" ? false : !cur;');
      lines.push('            try');
      lines.push('            {');
      lines.push('                switch (flag)');
      lines.push('                {');
      lines.push('                    case "IsGodModeEnabled": p.IsGodModeEnabled = next; break;');
      lines.push('                    case "IsBypassEnabled": p.IsBypassEnabled = next; break;');
      lines.push('                    case "IsNoclipEnabled": p.IsNoclipEnabled = next; break;');
      lines.push('                    case "IsMuted": if (next) p.Mute(true); else p.Unmute(true); break;');
      lines.push('                    case "IsIntercomMuted": if (next) p.IntercomMute(true); else p.IntercomUnmute(true); break;');
      lines.push('                    case "IsDisarmed": p.IsDisarmed = next; break;');
      lines.push('                    case "IsSpawnProtected": if (p.TryGetEffect("SpawnProtected", out var sp)) { if (next) p.EnableEffect(sp, 1, 10f); else p.DisableEffect(sp); } break;');
      lines.push('                }');
      lines.push('            } catch { }');
      lines.push('        }');
      lines.push('        private static bool CheckPlayerFlag(Player p, string flag)');
      lines.push('        {');
      lines.push('            if (p == null) return false;');
      lines.push('            return flag switch');
      lines.push('            {');
      lines.push('                "IsGodModeEnabled" => p.IsGodModeEnabled,');
      lines.push('                "IsBypassEnabled" => p.IsBypassEnabled,');
      lines.push('                "IsNoclipEnabled" => p.IsNoclipEnabled,');
      lines.push('                "IsMuted" => p.IsMuted,');
      lines.push('                "IsIntercomMuted" => VoiceChat.VoiceChatMutes.GetFlags(p.ReferenceHub).HasFlag(VoiceChat.VcMuteFlags.LocalIntercom),');
      lines.push('                "IsDisarmed" => p.IsDisarmed,');
      lines.push('                "IsSpawnProtected" => p.ActiveEffects.Any(e => e != null && e.GetType().Name.Contains("SpawnProtected")),');
      lines.push('                "IsAlive" => p.IsAlive,');
      lines.push('                "IsSCP" => p.IsSCP,');
      lines.push('                "IsHuman" => p.IsAlive && !p.IsSCP,');
      lines.push('                _ => false');
      lines.push('            };');
      lines.push('        }');
    } else {
      lines.push('        private static void TrySetPlayerFlag(Player p, string flag, string state) { try { if (flag == "IsHuman" || flag == "IsAlive" || flag == "IsSCP") return; var pi = p.GetType().GetProperty(flag); if (pi != null && pi.CanWrite) { bool cur = Convert.ToBoolean(pi.GetValue(p)); pi.SetValue(p, state == "enable" ? true : state == "disable" ? false : !cur); } } catch { } }');
      lines.push('        private static bool CheckPlayerFlag(Player p, string flag) { if (p == null) return false; if (flag == "IsHuman") return p.IsAlive && !p.IsScp; if (flag == "IsSCP") return p.IsScp; if (flag == "IsAlive") return p.IsAlive; var pi = p.GetType().GetProperty(flag); return pi != null && Convert.ToBoolean(pi.GetValue(p)); }');
    }
  }

  if (usesTeleport) {
    if (isLabApi) {
      lines.push('        private static void TryTeleportPlayer(Player p, string dest, float x, float y, float z)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (p == null) return;');
      lines.push('                if (dest == "Tower") { p.Position = new UnityEngine.Vector3(39.1f, 1014.1f, -31.8f); return; }');
      lines.push('                if (dest == "Coords") { p.Position = new UnityEngine.Vector3(x, y, z); return; }');
      lines.push('                if (dest == "Pocket") { p.Position = new UnityEngine.Vector3(0f, -1997f, 0f); return; }');
      lines.push('                if (dest == "NtfSpawn") { p.Position = new UnityEngine.Vector3(129.0f, 995.5f, -43.0f); return; }');
      lines.push('                if (dest == "ChaosSpawn") { p.Position = new UnityEngine.Vector3(-1.5f, 995.5f, -44.0f); return; }');
      lines.push('                if (dest == "EscapeArea") { p.Position = new UnityEngine.Vector3(123.8f, 989.5f, 21.6f); return; }');
      lines.push('                if (dest == "GateAElevator" || dest == "GateBElevator")');
      lines.push('                {');
      lines.push('                    string needle = dest == "GateAElevator" ? "GateA" : "GateB";');
      lines.push('                    try');
      lines.push('                    {');
      lines.push('                        var el = Elevator.List.FirstOrDefault(e => { if (e == null) return false; var pg = e.GetType().GetProperty("Group") ?? e.GetType().GetProperty("ElevatorGroup"); string g = pg?.GetValue(e)?.ToString() ?? e.ToString() ?? ""; return g.IndexOf(needle, StringComparison.OrdinalIgnoreCase) >= 0; });');
      lines.push('                        if (el != null)');
      lines.push('                        {');
      lines.push('                            var pb = el.GetType().GetProperty("WorldspaceBounds");');
      lines.push('                            if (pb?.GetValue(el) is UnityEngine.Bounds wb) { p.Position = wb.center + UnityEngine.Vector3.up * 0.25f; return; }');
      lines.push('                            var pBase = el.GetType().GetProperty("Base");');
      lines.push('                            object rawBase = pBase?.GetValue(el);');
      lines.push('                            if (rawBase != null)');
      lines.push('                            {');
      lines.push('                                var pBaseBounds = rawBase.GetType().GetProperty("WorldspaceBounds");');
      lines.push('                                if (pBaseBounds?.GetValue(rawBase) is UnityEngine.Bounds bwb) { p.Position = bwb.center + UnityEngine.Vector3.up * 0.25f; return; }');
      lines.push('                                if (rawBase is UnityEngine.Component bcomp) { p.Position = bcomp.transform.position + UnityEngine.Vector3.up * 1.25f; return; }');
      lines.push('                            }');
      lines.push('                            var pTr = el.GetType().GetProperty("Transform");');
      lines.push('                            if (pTr?.GetValue(el) is UnityEngine.Transform tr) { p.Position = tr.position + UnityEngine.Vector3.up * 1.25f; return; }');
      lines.push('                            var pGo = el.GetType().GetProperty("GameObject");');
      lines.push('                            if (pGo?.GetValue(el) is UnityEngine.GameObject go) { p.Position = go.transform.position + UnityEngine.Vector3.up * 1.25f; return; }');
      lines.push('                        }');
      lines.push('                    } catch { }');
      lines.push('                    p.Position = dest == "GateAElevator" ? new UnityEngine.Vector3(12f, 991f, -43f) : new UnityEngine.Vector3(123f, 989f, 21f);');
      lines.push('                    return;');
      lines.push('                }');
      lines.push('                string[] roomHints = dest switch');
      lines.push('                {');
      lines.push('                    "LCZ" => new[] { "LightContainment" },');
      lines.push('                    "Lcz914" => new[] { "Lcz914" },');
      lines.push('                    "LczClassDSpawn" => new[] { "LczClassDSpawn" },');
      lines.push('                    "LczArmory" => new[] { "LczArmory" },');
      lines.push('                    "LczAirlock" => new[] { "LczAirlock" },');
      lines.push('                    "LczTCross" => new[] { "LczTCross" },');
      lines.push('                    "LczPlants" => new[] { "LczGreenhouse", "LczPlants" },');
      lines.push('                    "LczToilets" => new[] { "LczToilets", "LczWC" },');
      lines.push('                    "LczChkpA" => new[] { "LczCheckpointA", "LczChkpA" },');
      lines.push('                    "LczChkpB" => new[] { "LczCheckpointB", "LczChkpB" },');
      lines.push('                    "Lcz173" => new[] { "Lcz173", "LczGlassbox" },');
      lines.push('                    "HCZ" => new[] { "HeavyContainment" },');
      lines.push('                    "Hcz049" => new[] { "Hcz049" },');
      lines.push('                    "Hcz079" => new[] { "Hcz079" },');
      lines.push('                    "Hcz096" => new[] { "Hcz096" },');
      lines.push('                    "Hcz106" => new[] { "Hcz106" },');
      lines.push('                    "Hcz939" => new[] { "Hcz939" },');
      lines.push('                    "HczArmory" => new[] { "HczArmory" },');
      lines.push('                    "HczMicroHID" => new[] { "HczMicroHID", "MicroHID" },');
      lines.push('                    "HczNuke" => new[] { "HczWarhead", "HczNuke" },');
      lines.push('                    "HczServers" => new[] { "HczServers", "HczServer" },');
      lines.push('                    "HczTesla" => new[] { "HczTesla" },');
      lines.push('                    "HczChkpA" => new[] { "HczCheckpointA", "HczEzCheckpointA", "HczChkpA" },');
      lines.push('                    "HczChkpB" => new[] { "HczCheckpointB", "HczEzCheckpointB", "HczChkpB" },');
      lines.push('                    "EZ" => new[] { "Entrance" },');
      lines.push('                    "EzGateA" => new[] { "EzGateA" },');
      lines.push('                    "EzGateB" => new[] { "EzGateB" },');
      lines.push('                    "EzIntercom" => new[] { "EzIntercom" },');
      lines.push('                    "EzRedroom" => new[] { "EzCollapsedTunnel", "EzRedroom", "EzSmallrooms" },');
      lines.push('                    "EzShelter" => new[] { "EzShelter", "EzEvac" },');
      lines.push('                    "Surface" => new[] { "Surface" },');
      lines.push('                    _ => new[] { dest }');
      lines.push('                };');
      lines.push('                foreach (string h in roomHints)');
      lines.push('                {');
      lines.push('                    var match = Room.List.FirstOrDefault(r => r != null && (r.Name.ToString().IndexOf(h, StringComparison.OrdinalIgnoreCase) >= 0 || r.Zone.ToString().IndexOf(h, StringComparison.OrdinalIgnoreCase) >= 0));');
      lines.push('                    if (match != null) { p.Position = match.Position + UnityEngine.Vector3.up * 1.5f; return; }');
      lines.push('                }');
      lines.push('                string fallbackZone = dest.StartsWith("Lcz", StringComparison.OrdinalIgnoreCase) ? "LightContainment" : dest.StartsWith("Hcz", StringComparison.OrdinalIgnoreCase) ? "HeavyContainment" : dest.StartsWith("Ez", StringComparison.OrdinalIgnoreCase) ? "Entrance" : "Surface";');
      lines.push('                var zMatch = Room.List.FirstOrDefault(r => r != null && r.Zone.ToString().IndexOf(fallbackZone, StringComparison.OrdinalIgnoreCase) >= 0);');
      lines.push('                if (zMatch != null) { p.Position = zMatch.Position + UnityEngine.Vector3.up * 1.5f; return; }');
      lines.push('                if (dest == "Surface") p.Position = new UnityEngine.Vector3(12f, 991f, -43f);');
      lines.push('            } catch (Exception ex) { LogInfo("Teleport error: " + ex.Message); }');
      lines.push('        }');
    } else {
      lines.push('        private static void TryTeleportPlayer(Player p, string dest, float x, float y, float z)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (p == null) return;');
      lines.push('                if (dest == "Tower") { p.Position = new UnityEngine.Vector3(39.1f, 1014.1f, -31.8f); return; }');
      lines.push('                if (dest == "Coords") { p.Position = new UnityEngine.Vector3(x, y, z); return; }');
      lines.push('                if (dest == "Pocket") { p.Position = new UnityEngine.Vector3(0f, -1997f, 0f); return; }');
      lines.push('                if (dest == "NtfSpawn") { p.Position = new UnityEngine.Vector3(129.0f, 995.5f, -43.0f); return; }');
      lines.push('                if (dest == "ChaosSpawn") { p.Position = new UnityEngine.Vector3(-1.5f, 995.5f, -44.0f); return; }');
      lines.push('                if (dest == "EscapeArea") { p.Position = new UnityEngine.Vector3(123.8f, 989.5f, 21.6f); return; }');
      lines.push('                if (dest == "GateAElevator") { p.Position = new UnityEngine.Vector3(12f, 991f, -43f); return; }');
      lines.push('                if (dest == "GateBElevator") { p.Position = new UnityEngine.Vector3(123f, 989f, 21f); return; }');
      lines.push('                string hint = dest switch');
      lines.push('                {');
      lines.push('                    "LCZ" => "LightContainment", "Lcz914" => "Lcz914", "LczClassDSpawn" => "LczClassDSpawn", "LczArmory" => "LczArmory",');
      lines.push('                    "LczAirlock" => "LczAirlock", "LczTCross" => "LczTCross", "LczPlants" => "LczGreenhouse", "LczToilets" => "LczToilets",');
      lines.push('                    "LczChkpA" => "LczCheckpointA", "LczChkpB" => "LczCheckpointB", "Lcz173" => "Lcz173",');
      lines.push('                    "HCZ" => "HeavyContainment", "Hcz049" => "Hcz049", "Hcz079" => "Hcz079", "Hcz096" => "Hcz096", "Hcz106" => "Hcz106",');
      lines.push('                    "Hcz939" => "Hcz939", "HczArmory" => "HczArmory", "HczMicroHID" => "HczHid", "HczNuke" => "HczNuke",');
      lines.push('                    "HczServers" => "HczServers", "HczTesla" => "HczTesla", "HczChkpA" => "HczEzCheckpointA", "HczChkpB" => "HczEzCheckpointB",');
      lines.push('                    "EZ" => "Entrance", "EzGateA" => "EzGateA", "EzGateB" => "EzGateB", "EzIntercom" => "EzIntercom",');
      lines.push('                    "EzRedroom" => "EzCollapsedTunnel", "EzShelter" => "EzShelter", "Surface" => "Surface", _ => dest');
      lines.push('                };');
      lines.push('                var rm = Room.List.FirstOrDefault(r => r != null && (r.Type.ToString().IndexOf(hint, StringComparison.OrdinalIgnoreCase) >= 0 || r.Zone.ToString().IndexOf(hint, StringComparison.OrdinalIgnoreCase) >= 0));');
      lines.push('                if (rm != null) { p.Position = rm.Position + UnityEngine.Vector3.up * 1.5f; return; }');
      lines.push('                if (dest == "Surface") p.Position = new UnityEngine.Vector3(12f, 991f, -43f);');
      lines.push('            } catch { }');
      lines.push('        }');
    }
  }

  if (usesScale) {
    lines.push(`        private static void TrySetScale(${profile.playerType} p, float x, float y, float z) { try { if (p != null) p.Scale = new UnityEngine.Vector3(x, y, z); } catch { } }`);
  }

  if (usesTag) {
    if (isLabApi) {
      lines.push('        private static void TrySetUserTag(Player p, string field, string text, string badgeColor)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (p == null) return;');
      lines.push('                if (field == "RankName") { p.GroupName = text; if (!string.IsNullOrEmpty(badgeColor)) p.GroupColor = badgeColor; }');
      lines.push('                else if (field == "RankColor") p.GroupColor = text;');
      lines.push('                else if (field == "DisplayNickname" || field == "DisplayName") p.DisplayName = text;');
      lines.push('                else p.CustomInfo = text;');
      lines.push('            } catch { }');
      lines.push('        }');
    } else {
      lines.push('        private static void TrySetUserTag(Player p, string field, string text, string badgeColor) { try { if (field == "RankName") { p.RankName = text; if (!string.IsNullOrEmpty(badgeColor)) p.RankColor = badgeColor; } else if (field == "RankColor") p.RankColor = text; else if (field == "DisplayNickname" || field == "DisplayName") p.DisplayName = text; else p.CustomInfo = text; } catch { } }');
    }
  }

  // ==================== FRIENDLY FIRE RULES ====================
  if (usesFfRules || usesTeamHelper) {
    lines.push('        private static bool TeamMatches(string actual, string wanted)');
    lines.push('        {');
    lines.push('            if (string.Equals(actual, wanted, StringComparison.OrdinalIgnoreCase)) return true;');
    lines.push('            if (wanted == "FoundationForces") return actual.Contains("Foundation") || actual.Contains("MTF") || actual.Contains("Ntf") || actual.Contains("Guard");');
    lines.push('            if (wanted == "ChaosInsurgency") return actual.Contains("Chaos");');
    lines.push('            if (wanted == "Scientists") return actual.Contains("Scientist");');
    lines.push('            if (wanted == "ClassD") return actual.Contains("ClassD");');
    lines.push('            if (wanted == "SCPs") return actual.Contains("Scp");');
    lines.push('            if (wanted == "Tutorial") return actual.Contains("OtherAlive") || actual.Contains("Tutorial");');
    lines.push('            return false;');
    lines.push('        }');
  }
  if (usesFfRules) {
    lines.push(`        private bool MatchesFfTarget(${profile.playerType} p, string scope, string val, int pid)`);
    lines.push('        {');
    lines.push('            if (p == null) return false;');
    lines.push('            if (scope == "any") return true;');
    lines.push('            if (scope == "player") return GetPid(p) == pid;');
    lines.push('            if (scope == "role") return string.Equals(p.Role.ToString(), val, StringComparison.OrdinalIgnoreCase);');
    lines.push(`            if (scope == "team") return TeamMatches(${isLabApi ? 'p.Team' : 'p.Role.Team'}.ToString(), val);`);
    if (usesCustomClasses) {
      lines.push('            if (scope == "customClass") return string.Equals(GetCustomClassId(p), val, StringComparison.OrdinalIgnoreCase);');
    }
    lines.push('            return false;');
    lines.push('        }');
    if (isLabApi) {
      lines.push('        private static bool IsSameVanillaFaction(Player a, Player v) => a.Team == v.Team || (a.Faction == v.Faction && a.Faction != Faction.Unclassified);');
    }
  }

  // ==================== UNIFIED HURTING HANDLER (FF + FIREARM DAMAGE) ====================
  if (usesUnifiedHurting && ffEv) {
    const ffArgs = ffEv.args || 'object';
    if (isLabApi) {
      lines.push(`        private void OnAutoUnifiedHurting(${ffArgs} ev)`);
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                var v = ev.Player; var a = ev.Attacker;');
      lines.push('                if (v == null || a == null || v == a) return;');
      if (usesFfRules) {
        lines.push('                var match = _ffRules.LastOrDefault(r => MatchesFfTarget(a, r.AttackerScope, r.AttackerValue, r.AttackerPid) && MatchesFfTarget(v, r.VictimScope, r.VictimValue, r.VictimPid));');
        lines.push('                if (match == null)');
        lines.push('                {');
        lines.push('                    if (_forcedFriendlyFire && !_origFriendlyFire && IsSameVanillaFaction(a, v))');
        lines.push('                    {');
        lines.push('                        ev.IsAllowed = false;');
        lines.push('                        if (ev.DamageHandler is StandardDamageHandler sdh0) sdh0.Damage = 0f;');
        lines.push('                        return;');
        lines.push('                    }');
        lines.push('                }');
        lines.push('                else if (match.Mode == "deny")');
        lines.push('                {');
        lines.push('                    ev.IsAllowed = false;');
        lines.push('                    if (ev.DamageHandler is StandardDamageHandler sdh1) sdh1.Damage = 0f;');
        lines.push('                    return;');
        lines.push('                }');
        lines.push('                else if (match.Mode == "allow") { ev.IsAllowed = true; }');
        lines.push('                else if (match.Mode == "multiplier")');
        lines.push('                {');
        lines.push('                    ev.IsAllowed = true;');
        lines.push('                    if (ev.DamageHandler is StandardDamageHandler sdh2) sdh2.Damage = Math.Max(0f, sdh2.Damage * match.DamageMult);');
        lines.push('                }');
      }
      if (usesFirearmDamage) {
        lines.push('                if (!ev.IsAllowed) return;');
        lines.push('                if (a.CurrentItem != null && ev.DamageHandler is FirearmDamageHandler fdh && fdh.WeaponType == a.CurrentItem.Type)');
        lines.push('                {');
        lines.push('                    if (_firearmDamageMult.TryGetValue(a.CurrentItem.Serial, out float m)) fdh.Damage = Math.Max(0f, fdh.Damage * m);');
        lines.push('                }');
      }
      lines.push('            } catch (Exception ex) { LogInfo("Hurting handler: " + ex.Message); }');
      lines.push('        }');
    } else {
      lines.push(`        private void OnAutoUnifiedHurting(${ffArgs} ev)`);
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                var v = ev.Player; var a = ev.Attacker;');
      lines.push('                if (v == null || a == null || v == a) return;');
      if (usesFfRules) {
        lines.push('                var match = _ffRules.LastOrDefault(r => MatchesFfTarget(a, r.AttackerScope, r.AttackerValue, r.AttackerPid) && MatchesFfTarget(v, r.VictimScope, r.VictimValue, r.VictimPid));');
        lines.push('                if (match != null)');
        lines.push('                {');
        lines.push('                    if (match.Mode == "deny") { ev.IsAllowed = false; ev.Amount = 0f; return; }');
        lines.push('                    else if (match.Mode == "allow") { ev.IsAllowed = true; }');
        lines.push('                    else if (match.Mode == "multiplier") { ev.IsAllowed = true; ev.Amount = Math.Max(0f, ev.Amount * match.DamageMult); }');
        lines.push('                }');
      }
      if (usesFirearmDamage) {
        lines.push('                if (!ev.IsAllowed) return;');
        lines.push('                if (a.CurrentItem != null && ev.DamageHandler?.Type == Exiled.API.Enums.DamageType.Firearm)');
        lines.push('                {');
        lines.push('                    if (_firearmDamageMult.TryGetValue(a.CurrentItem.Serial, out float m)) ev.Amount = Math.Max(0f, ev.Amount * m);');
        lines.push('                }');
      }
      lines.push('            } catch (Exception ex) { LogInfo("Hurting handler: " + ex.Message); }');
      lines.push('        }');
    }
  }

  // ==================== KICK / BAN / DUMMY ====================
  if (usesKickBan) {
    lines.push(`        private static void TryKickOrBan(${profile.playerType} p, string action, int minutes, string reason) { try { if (action == "kick") p.Kick(reason); else p.Ban(reason, minutes * 60L); } catch { } }`);
  }

  if (usesDummy) {
    if (isLabApi) {
      lines.push('        private static void SpawnDummySafe(Player refPlayer, string name, RoleTypeId role, string dest, float x, float y, float z, int count)');
      lines.push('        {');
      lines.push('            int total = Math.Max(1, Math.Min(10, count));');
      lines.push('            for (int i = 0; i < total; i++)');
      lines.push('            {');
      lines.push('                try');
      lines.push('                {');
      lines.push('                    string dName = total > 1 ? $"{name} {i + 1}" : name;');
      lines.push('                    Dummy dp = Dummy.Spawn(dName);');
      lines.push('                    if (dp == null) continue;');
      lines.push('                    Timing.CallDelayed(0.15f, () =>');
      lines.push('                    {');
      lines.push('                        try');
      lines.push('                        {');
      lines.push('                            if (dp == null) return;');
      lines.push('                            dp.SetRole(role);');
      lines.push('                            if (dest == "eventPlayer" && refPlayer != null) dp.Position = refPlayer.Position + UnityEngine.Vector3.right * 1.5f;');
      lines.push('                            else if (dest != "keep") TryTeleportPlayer(dp, dest, x, y, z);');
      lines.push('                        } catch (Exception ex) { LogInfo("SpawnDummy setup: " + ex.Message); }');
      lines.push('                    });');
      lines.push('                } catch (Exception ex) { LogInfo("SpawnDummy error: " + ex.Message); }');
      lines.push('            }');
      lines.push('        }');
    }
  }

  // ==================== RESPAWN WAVES & WAVE INFO ====================
  if (isLabApi && usesWaveFilter) {
    lines.push('        private static bool WaveMatchesFilter(RespawnWave wave, string filter)');
    lines.push('        {');
    lines.push('            if (wave == null) return false;');
    lines.push('            string f = (filter ?? "any").ToLowerInvariant();');
    lines.push('            if (f == "any") return true;');
    lines.push('            bool isMini = wave is MiniRespawnWave;');
    lines.push('            bool isChaos = ReferenceEquals(wave, RespawnWaves.PrimaryChaosWave) || ReferenceEquals(wave, RespawnWaves.MiniChaosWave) || wave.GetType().Name.IndexOf("Chaos", StringComparison.OrdinalIgnoreCase) >= 0;');
    lines.push('            bool isFoundation = ReferenceEquals(wave, RespawnWaves.PrimaryMtfWave) || ReferenceEquals(wave, RespawnWaves.MiniMtfWave) || wave.GetType().Name.IndexOf("Ntf", StringComparison.OrdinalIgnoreCase) >= 0 || wave.GetType().Name.IndexOf("Mtf", StringComparison.OrdinalIgnoreCase) >= 0;');
    lines.push('            return f switch');
    lines.push('            {');
    lines.push('                "foundation" => isFoundation && !isMini,');
    lines.push('                "foundationmini" => isFoundation && isMini,');
    lines.push('                "anyfoundation" => isFoundation,');
    lines.push('                "chaos" => isChaos && !isMini,');
    lines.push('                "chaosmini" => isChaos && isMini,');
    lines.push('                "anychaos" => isChaos,');
    lines.push('                _ => true,');
    lines.push('            };');
    lines.push('        }');
  }
  if (isLabApi && (usesWave || usesWaveInfo)) {
    lines.push('        private static RespawnWave GetWaveByKey(string key)');
    lines.push('        {');
    lines.push('            string k = (key ?? "").ToLowerInvariant();');
    lines.push('            if (k.Contains("chaos")) return k.Contains("mini") ? (RespawnWave)RespawnWaves.MiniChaosWave : RespawnWaves.PrimaryChaosWave;');
    lines.push('            return k.Contains("mini") ? (RespawnWave)RespawnWaves.MiniMtfWave : RespawnWaves.PrimaryMtfWave;');
    lines.push('        }');
  }
  if (usesWave) {
    if (isLabApi) {
      lines.push('        private static void TrySpawnWave(string key, bool isMini, bool forceInstant, bool animationOnly)');
      lines.push('        {');
      lines.push('            _ = isMini;');
      lines.push('            try');
      lines.push('            {');
      lines.push('                var w = GetWaveByKey(key);');
      lines.push('                if (w == null) { LogInfo("TrySpawnWave: wave not initialized (" + key + ")."); return; }');
      lines.push('                if (animationOnly)');
      lines.push('                {');
      lines.push('                    w.PlayRespawnEffect();');
      lines.push('                    try { w.PlayAnnouncement(); } catch (Exception aex) { LogInfo("PlayAnnouncement: " + aex.Message); }');
      lines.push('                    return;');
      lines.push('                }');
      lines.push('                if (w is MiniRespawnWave mini) mini.Unlock();');
      lines.push('                if (w is ILimitedWave limited && limited.RespawnTokens <= 0) limited.RespawnTokens = 1;');
      lines.push('                if (forceInstant)');
      lines.push('                {');
      lines.push('                    int specs = Player.ReadyList.Count(p => p != null && p.Role == RoleTypeId.Spectator);');
      lines.push('                    if (specs == 0) LogInfo("TrySpawnWave (instant): 0 spectators available to spawn for " + key + ".");');
      lines.push('                    w.InstantRespawn();');
      lines.push('                }');
      lines.push('                else w.InitiateRespawn();');
      lines.push('            } catch (Exception ex) { LogInfo("TrySpawnWave: " + ex.Message); }');
      lines.push('        }');
    }
  }
  if (usesWaveInfo) {
    if (isLabApi) {
      lines.push('        private static int GetWaveTokens(string key) { var w = GetWaveByKey(key); if (w is ILimitedWave lw) return lw.RespawnTokens; LogInfo("GetWaveTokens: " + key + " is a primary wave (use Influence instead of Tokens)."); return 0; }');
      lines.push('        private static void ModifyWaveTokens(string key, string op, int amt) { try { var w = GetWaveByKey(key); if (w is not ILimitedWave lw) { LogInfo("ModifyWaveTokens: " + key + " is not a mini/limited wave (use Influence instead)."); return; } int c = lw.RespawnTokens; lw.RespawnTokens = op == "set" ? amt : op == "add" ? c + amt : Math.Max(0, c - amt); } catch (Exception ex) { LogInfo("ModifyWaveTokens: " + ex.Message); } }');
      lines.push('        private static float GetWaveInfluence(string key) => GetWaveByKey(key)?.Influence ?? 0f;');
      lines.push('        private static void ModifyWaveInfluence(string key, string op, float amt) { try { var w = GetWaveByKey(key); if (w == null) return; float c = w.Influence; w.Influence = op == "set" ? amt : op == "add" ? c + amt : Math.Max(0f, c - amt); } catch (Exception ex) { LogInfo("ModifyWaveInfluence: " + ex.Message); } }');
      lines.push('        private static float GetWaveTimer(string key) => GetWaveByKey(key)?.TimeLeft ?? 0f;');
      lines.push('        private static void ModifyWaveTimer(string key, string op, float amt) { try { var w = GetWaveByKey(key); if (w == null) return; float c = w.TimeLeft; w.TimeLeft = op == "set" ? Math.Max(0f, amt) : op == "add" ? Math.Max(0f, c + amt) : Math.Max(0f, c - amt); } catch (Exception ex) { LogInfo("ModifyWaveTimer: " + ex.Message); } }');
    }
  }

  // ==================== FACILITY (WARHEAD, DECON, CLEANUP, CASSIE, LIGHTS, DOORS) ====================
  if (usesWarhead) {
    lines.push('        private static void TryWarhead(string action, float seconds) { try { if (action == "start") Warhead.Start(); else if (action == "stop") Warhead.Stop(); else if (action == "detonate") Warhead.Detonate(); else if (action == "lock") Warhead.IsLocked = true; else if (action == "unlock") Warhead.IsLocked = false; else if (action == "setTime") Warhead.DetonationTime = seconds; } catch (Exception ex) { LogInfo("Warhead: " + ex.Message); } }');
  }
  if (usesDecon) {
    if (isLabApi) {
      lines.push('        private static void TryDecontamination(string action)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                if (action == "disable") Decontamination.Status = DecontaminationStatus.Disabled;');
      lines.push('                else if (action == "start") Decontamination.Status = (DecontaminationStatus)2;');
      lines.push('                else Decontamination.Status = DecontaminationStatus.None;');
      lines.push('            } catch (Exception ex) { LogInfo("Decon: " + ex.Message); }');
      lines.push('        }');
    } else {
      lines.push('        private static void TryDecontamination(string action) { try { if (action == "start") Map.StartDecontamination(); else Map.IsDecontaminationEnabled = action != "disable"; } catch { } }');
    }
  }
  if (usesCleanup) {
    const lowTierArr = (settings.lowTierItems || []).map((id) => `${profile.itemEnum}.${id}`).join(', ');
    lines.push(`        private static readonly HashSet<${profile.itemEnum}> _lowTierItems = new HashSet<${profile.itemEnum}> { ${lowTierArr} };`);
    if (isLabApi) {
      lines.push('        private static Type[] _cachedDecalTypes;');
      lines.push('        private static void TryCleanup(string kind, int maxCount)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                bool doRagdolls = kind == "all" || kind == "ragdolls";');
      lines.push('                bool doPickups = kind == "all" || kind == "items" || kind == "pickups";');
      lines.push('                bool doLowTier = kind == "lowTier";');
      lines.push('                bool doGunDecals = kind == "all" || kind == "decals" || kind == "gunDecals" || kind == "gun";');
      lines.push('                bool doBloodDecals = kind == "all" || kind == "decals" || kind == "bloodDecals" || kind == "blood";');
      lines.push('                int cap = maxCount <= 0 ? int.MaxValue : maxCount;');
      lines.push('                if (doRagdolls)');
      lines.push('                {');
      lines.push('                    int n = 0; foreach (var r in Ragdoll.List.ToList()) { if (n >= cap) break; if (r != null && !r.IsDestroyed) { r.Destroy(); n++; } }');
      lines.push('                }');
      lines.push('                if (doPickups || doLowTier)');
      lines.push('                {');
      lines.push('                    int n = 0; foreach (var pk in Pickup.List.ToList()) { if (n >= cap) break; if (pk == null || pk.IsDestroyed) continue; if (doLowTier && !_lowTierItems.Contains(pk.Type)) continue; pk.Destroy(); n++; }');
      lines.push('                }');
      lines.push('                if (doGunDecals || doBloodDecals)');
      lines.push('                {');
      lines.push('                    int n = 0;');
      lines.push('                    if (_cachedDecalTypes == null) _cachedDecalTypes = AppDomain.CurrentDomain.GetAssemblies().SelectMany(a => { try { return a.GetTypes(); } catch { return Type.EmptyTypes; } }).Where(t => t.Name.IndexOf("Decal", StringComparison.OrdinalIgnoreCase) >= 0 && typeof(UnityEngine.Component).IsAssignableFrom(t)).ToArray();');
      lines.push('                    foreach (var dt in _cachedDecalTypes)');
      lines.push('                    {');
      lines.push('                        bool isBlood = dt.Name.IndexOf("Blood", StringComparison.OrdinalIgnoreCase) >= 0;');
      lines.push('                        if ((isBlood && !doBloodDecals) || (!isBlood && !doGunDecals)) continue;');
      lines.push('                        foreach (var obj in UnityEngine.Object.FindObjectsByType(dt, UnityEngine.FindObjectsSortMode.None)) { if (n >= cap) break; if (obj is UnityEngine.Component c && c != null && c.gameObject != null && c.gameObject.scene.IsValid() && Mirror.NetworkServer.active) { try { Mirror.NetworkServer.Destroy(c.gameObject); n++; } catch { } } }');
      lines.push('                    }');
      lines.push('                }');
      lines.push('            } catch (Exception ex) { LogInfo("Cleanup error: " + ex.Message); }');
      lines.push('        }');
    } else {
      lines.push('        private static void TryCleanup(string kind, int maxCount) { try { int cap = maxCount <= 0 ? int.MaxValue : maxCount; if (kind == "all" || kind == "ragdolls") { int n = 0; foreach (var r in Exiled.API.Features.Ragdoll.List.ToList()) { if (n >= cap) break; r.Destroy(); n++; } } if (kind == "all" || kind == "items" || kind == "lowTier") { int n = 0; foreach (var p in Exiled.API.Features.Pickups.Pickup.List.ToList()) { if (n >= cap) break; if (kind == "lowTier" && !_lowTierItems.Contains(p.Type)) continue; p.Destroy(); n++; } } } catch { } }');
    }
  }
  if (usesCassie) {
    lines.push('        private static string CleanCassieSubtitle(string msg) => System.Text.RegularExpressions.Regex.Replace(System.Text.RegularExpressions.Regex.Replace(msg ?? "", @"(?<!\\S)(yield_[\\d.]+|pitch_[\\d.]+|\\.g\\d+|jam_\\d+_\\d+)(?!\\S)", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase), @"\\s{2,}", " ").Replace(" . ", ". ").Trim();');
    if (isLabApi) {
      lines.push('        private static void TrySendCassie(string msg, bool noisy, bool subs, string customSubtitle = null) { try { string sub = !subs ? "" : (customSubtitle != null ? customSubtitle : CleanCassieSubtitle(msg)); Announcer.Message(msg, sub, noisy); } catch (Exception ex) { LogInfo("Announcer error: " + ex.Message); } }');
      lines.push('        private static void TryClearCassie() { try { Announcer.Clear(); } catch { } }');
    } else {
      lines.push('        private static void TrySendCassie(string msg, bool noisy, bool subs, string customSubtitle = null) { try { string sub = !subs ? "" : (customSubtitle != null ? customSubtitle : CleanCassieSubtitle(msg)); Cassie.MessageTranslated(msg, sub, isNoisy: noisy); } catch { } }');
      lines.push('        private static void TryClearCassie() { try { Cassie.Clear(); } catch { } }');
    }
  }
  if (usesLights) {
    if (isLabApi) {
      lines.push('        private static void TryLights(string action, string zone, string hex, float dur)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                bool allZones = string.Equals(zone, "All", StringComparison.OrdinalIgnoreCase);');
      lines.push('                Enum.TryParse(zone, true, out FacilityZone fz);');
      lines.push('                if (action == "off" || action == "blackout" || action == "flicker")');
      lines.push('                {');
      lines.push('                    float secs = Math.Max(0.5f, dur);');
      lines.push('                    if (allZones) Map.TurnOffLights(secs); else Map.TurnOffLights(secs, fz);');
      lines.push('                }');
      lines.push('                else if (action == "color")');
      lines.push('                {');
      lines.push('                    if (!UnityEngine.ColorUtility.TryParseHtmlString(hex, out UnityEngine.Color col)) col = UnityEngine.Color.white;');
      lines.push('                    if (allZones) Map.SetColorOfLights(col); else Map.SetColorOfLights(col, fz);');
      lines.push('                }');
      lines.push('                else');
      lines.push('                {');
      lines.push('                    if (allZones) Map.ResetColorOfLights(); else Map.ResetColorOfLights(fz);');
      lines.push('                }');
      lines.push('            } catch (Exception ex) { LogInfo("Lights error: " + ex.Message); }');
      lines.push('        }');
    } else {
      lines.push('        private static void TryLights(string action, string zone, string hex, float dur) { try { if (action == "off") Map.TurnOffAllLights(Math.Max(0.5f, dur)); else if (action == "color" && UnityEngine.ColorUtility.TryParseHtmlString(hex, out var col)) foreach (var r in Room.List) r.Color = col; else foreach (var r in Room.List) r.ResetColor(); } catch { } }');
    }
  }
  if (usesDoors) {
    if (isLabApi) {
      lines.push('        private static void TryDoors(string action, string zone)');
      lines.push('        {');
      lines.push('            try');
      lines.push('            {');
      lines.push('                bool allZones = string.Equals(zone, "All", StringComparison.OrdinalIgnoreCase);');
      lines.push('                Enum.TryParse(zone, true, out FacilityZone fz);');
      lines.push('                foreach (var d in Door.List.ToList())');
      lines.push('                {');
      lines.push('                    if (d == null || d.IsDestroyed) continue;');
      lines.push('                    if (!allZones && d.Zone != fz) continue;');
      lines.push('                    if (action == "openAll" || action == "open") d.IsOpened = true;');
      lines.push('                    else if (action == "closeAll" || action == "close") d.IsOpened = false;');
      lines.push('                    else if (action == "lockAll" || action == "lock") d.Lock(DoorLockReason.AdminCommand, true);');
      lines.push('                    else if (action == "unlockAll" || action == "unlock") { if (d.LockReason != DoorLockReason.None) d.Lock(d.LockReason, false); d.IsLocked = false; }');
      lines.push('                    else if (action == "destroyAll" || action == "destroy") { if (d is BreakableDoor bd) bd.TryBreak(); else if (d is CheckpointDoor cd) cd.TryBreak(); }');
      lines.push('                }');
      lines.push('            } catch (Exception ex) { LogInfo("Doors error: " + ex.Message); }');
      lines.push('        }');
    } else {
      lines.push('        private static void TryDoors(string action, string zone) { try { foreach (var d in Exiled.API.Features.Doors.Door.List.ToList()) { if (zone != "All" && !d.Zone.ToString().Contains(zone)) continue; if (action.StartsWith("open")) d.IsOpen = true; else if (action.StartsWith("close")) d.IsOpen = false; else if (action.StartsWith("lock")) d.ChangeLock(Exiled.API.Enums.DoorLockType.AdminCommand); else if (action.StartsWith("unlock")) d.Unlock(); else if (d is Exiled.API.Features.Doors.BreakableDoor bd) bd.Break(); } } catch { } }');
    }
  }

  if (usesWebhook) {
    lines.push('        private static readonly HttpClient _webhookClient = new HttpClient();');
    lines.push('        private static string EscJson(string s) { var sb = new StringBuilder(); foreach (char ch in (s ?? "")) { if (ch == \'\\\\\') sb.Append("\\\\\\\\"); else if (ch == \'\\"\') sb.Append("\\\\\\""); else if (ch == \'\\n\') sb.Append("\\\\n"); else if (ch == \'\\t\') sb.Append("\\\\t"); else if (ch == \'\\r\') continue; else if (ch >= 0x20) sb.Append(ch); } return sb.ToString(); }');
    lines.push('        private static int ParseEmbedColor(string hex) { try { string clean = (hex ?? "").Trim().TrimStart(\'#\'); return clean.Length == 6 ? Convert.ToInt32(clean, 16) : 12744707; } catch { return 12744707; } }');
    lines.push('        private static void SendWebhookAsync(string url, string title, string msg, string color, string username) { if (string.IsNullOrEmpty(url) || !url.StartsWith("http")) return; int dec = ParseEmbedColor(color); Task.Run(async () => { try { string json = $"{{\\"username\\":\\"{EscJson(username)}\\",\\"embeds\\":[{{\\"title\\":\\"{EscJson(title)}\\",\\"description\\":\\"{EscJson(msg)}\\",\\"color\\":{dec}}}]}}"; using var content = new StringContent(json, Encoding.UTF8, "application/json"); await _webhookClient.PostAsync(url, content); } catch (Exception ex) { LogInfo("Webhook: " + ex.Message); } }); }');
  }
  if (usesWriteLog) {
    lines.push('        private static readonly object _logFileLock = new object();');
    lines.push('        private static void WriteLogFileSafe(string file, string msg) { try { string safeName = Path.GetFileName((file ?? "").Trim()); if (string.IsNullOrEmpty(safeName)) safeName = "plugin-events.log"; string fullPath = Path.Combine(Directory.GetCurrentDirectory(), safeName); lock (_logFileLock) { File.AppendAllText(fullPath, $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {msg}\\n"); } } catch (Exception ex) { LogInfo("LogFile: " + ex.Message); } }');
  }

  lines.push('    }');
  if (commandClasses.length > 0) {
    lines.push('');
    lines.push(...commandClasses);
  }
  lines.push('}');

  return { code: lines.join('\n'), className, diagnostics };
}
