import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createBlock,
  createDisplayKitElement,
  createDisplayKitFrame,
  createElseIfBranch,
  defaultDisplayKitCanvas,
  DYNAMIC_PLACEHOLDERS,
  getDefaultEditorTemplates,
  PALETTE_MAP,
  PROJECT_TEMPLATES,
  SCP_SL_HUD_ANCHORS,
  STAT_TYPES,
  TELEPORT_DESTINATIONS,
} from '../data/catalog';
import { DEFAULT_MAPPINGS } from '../data/mappings';
import type { BlockNode, ProjectState } from '../types/blocks';
import { buildKitFiles } from './exportKit';
import { generatePluginCode, getEditorBrandName } from './generator';
import { hasTmpOnlyTags, parseRichTextSegments, wrapSelectionWithTag } from './richText';
import { DEFAULT_SETTINGS, mergeSettings, normalizeBlockTree } from './state';

function makeProject(scripts: BlockNode[], name = 'TestPlugin'): ProjectState {
  return {
    name,
    author: 'Developer',
    version: '1.0.0',
    description: 'Unit test project',
    target: 'labapi',
    scripts,
  };
}

function findStaticInstanceFieldLeaks(code: string): string[] {
  const lines = code.split('\n');
  const instanceFields = new Set<string>();
  for (const l of lines) {
    const m = l.match(/^\s+private (?!static\b)(?:readonly\s+)?[\w<>,.?\s()]+\s+(_\w+)\s*[=;]/);
    if (m) instanceFields.add(m[1]);
  }
  const leaks: string[] = [];
  let inStatic = false;
  let brace = 0;
  let staticName = '';
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!inStatic) {
      const sm = l.match(/^\s+private static .*\s+(\w+)\s*\(/);
      if (sm) {
        staticName = sm[1];
        for (const f of instanceFields) {
          if (new RegExp(`\\b${f}\\b`).test(l)) leaks.push(`${staticName}@${i + 1}:${f}`);
        }
        const opens = (l.match(/\{/g) || []).length;
        const closes = (l.match(/\}/g) || []).length;
        if (opens > closes) {
          inStatic = true;
          brace = opens - closes;
        }
      }
    } else {
      for (const f of instanceFields) {
        if (new RegExp(`\\b${f}\\b`).test(l)) leaks.push(`${staticName}@${i + 1}:${f}`);
      }
      brace += (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length;
      if (brace <= 0) inStatic = false;
    }
  }
  return leaks;
}

test('LabAPI is the sole target and Reset Appearance block is removed', () => {
  assert.equal(DEFAULT_SETTINGS.pluginDefaults.target, 'labapi');
  assert.equal(getEditorBrandName('labapi'), 'SCP:SL LabAPI Editor');
  assert.ok(!('exiled' in DEFAULT_MAPPINGS), 'EXILED mapping profile must be removed');
  assert.ok(!('actResetAppearance' in PALETTE_MAP), 'actResetAppearance must be removed from palette');
  assert.ok(!getEditorBrandName('labapi').toLowerCase().includes('archived'));
});

test('all project templates compile cleanly for LabAPI with balanced braces, zero errors, and no leaks', () => {
  for (const tpl of PROJECT_TEMPLATES) {
    const res = generatePluginCode(tpl.build('labapi'), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
    assert.deepEqual(
      findStaticInstanceFieldLeaks(res.code),
      [],
      `Template ${tpl.id} has static/instance field leaks`,
    );
    assert.ok(!res.code.includes('FindObjectsOfType('), `Obsolete FindObjectsOfType in ${tpl.id}`);
    assert.ok(!res.code.includes('.TypeCommand('), `Removed TypeCommand in ${tpl.id}`);
    assert.ok(!res.code.includes('TryResetAppearance'), `Removed TryResetAppearance in ${tpl.id}`);
    assert.ok(!res.code.includes('Scp1853'), `${tpl.id} must not reference Scp1853`);
    assert.ok(!res.code.includes('_firearmPenMult'), `${tpl.id} must not reference _firearmPenMult`);
    const opens = (res.code.match(/\{/g) || []).length;
    const closes = (res.code.match(/\}/g) || []).length;
    assert.equal(opens, closes, `Unbalanced braces in ${tpl.id}: ${opens} vs ${closes}`);
    const errors = res.diagnostics.filter((d) => d.severity === 'error');
    assert.equal(errors.length, 0, `${tpl.id} had error diagnostics: ${errors.map((e) => e.message).join('; ')}`);
  }
});

test('GOC Faction Spawn template uses custom radio, Tutorial role, GateAElevator, FF dedupe, and glow refresh loop', () => {
  const tpl = PROJECT_TEMPLATES.find((t) => t.id === 'goc-faction-spawn');
  assert.ok(tpl, 'Missing goc-faction-spawn template');
  const res = generatePluginCode(tpl.build('labapi'), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('GateAElevator'));
  assert.ok(res.code.includes('RoleTypeId.Tutorial'));
  assert.ok(res.code.includes('actual.Contains("OtherAlive") || actual.Contains("Tutorial")'));
  assert.ok(res.code.includes('_activeGlowPickups'));
  assert.ok(res.code.includes('_glowLoopRunning'));
  assert.ok(res.code.includes('StartGlowRefreshLoop('));
  assert.ok(res.code.includes('RefreshTrackedGlowPickups('));
  assert.ok(res.code.includes('_ffRules.RemoveAll('));
  assert.ok(res.code.includes('No spectators available to deploy as GOC'));
  assert.ok(!res.code.includes('_fill.Size.Width ='));
});

test('Show Status Effects template emits Server-Specific keybinds, FormatEffectDuration, and append newline mode', () => {
  const tpl = PROJECT_TEMPLATES.find((t) => t.id === 'status-effects-keybind');
  assert.ok(tpl, 'Missing status-effects-keybind template');

  const labRes = generatePluginCode(tpl.build('labapi'), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(labRes.code.includes('using UserSettings.ServerSpecific;'));
  assert.ok(labRes.code.includes('SSKeybindSetting'));
  assert.ok(labRes.code.includes('CreateKeybindSettingSafe('));
  assert.ok(labRes.code.includes('ServerSpecificSettingsSync.DefinedSettings'));
  assert.ok(labRes.code.includes('ServerSpecificSettingsSync.ServerOnSettingValueReceived'));
  assert.ok(labRes.code.includes('UnregisterKeybindSettings()'));
  assert.ok(labRes.code.includes('FormatEffectDuration('));
  assert.ok(labRes.code.includes('No active status effects.'));
  assert.ok(labRes.code.includes('"\\n"'));
});

test('Effect Guns template drops broken TrySetFirearmMaxAmmo reflection and uses FirearmDamageHandler', () => {
  const tpl = PROJECT_TEMPLATES.find((t) => t.id === 'effect-guns');
  assert.ok(tpl, 'Missing effect-guns template');

  const res = generatePluginCode(tpl.build('labapi'), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(!res.code.includes('TrySetFirearmMaxAmmo('), 'Broken MaxAmmo reflection must be removed');
  assert.ok(!res.code.includes('TryApplyExtraFirearmStats('));
  assert.ok(!res.code.includes('ServerResyncData'));
  assert.ok(!res.code.includes('AmmoStored'));
  assert.ok(res.code.includes('ClampMagAndRefund('));
  assert.ok(res.code.includes('WatchCappedFirearms'));
  assert.ok(res.code.includes('TrySetFirearmStoredAmmo(fi, target);'));
  assert.ok(res.code.includes('PlayerEvents.Hurting +='));
  assert.ok(res.code.includes('if (ev.DamageHandler is not FirearmDamageHandler _cfh) return;'));
  assert.ok(res.code.includes('ev.IsAllowed = false;'));
  assert.ok(res.code.includes('_cfh.Damage = 0f;'));
  assert.ok(res.code.includes('OnAutoFirearmMagCapShot'));
  assert.ok(res.code.includes('OnAutoFirearmMagCapEquipped'));
});

test('red error diagnostics fire for known-broken LabAPI 15.0 configurations', () => {
  // 1. Attacker target outside hit/hurt/death event
  const spawn = createBlock('evPlayerLifecycle');
  const bc = createBlock('actBroadcast');
  bc.values.target = 'attacker';
  spawn.body = [bc];
  assert.ok(
    generatePluginCode(makeProject([spawn]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS)
      .diagnostics.some((d) => d.severity === 'error' && d.message.toLowerCase().includes('attacker')),
  );

  // 2. Empty custom_id on glow & custom firearm hit
  const glow = createBlock('actSetItemGlow');
  glow.values.customId = '   ';
  const cfHit = createBlock('evCustomFirearmHit');
  cfHit.values.customId = '';
  const glowEv = createBlock('evPlayerLifecycle');
  glowEv.body = [glow];
  const glowRes = generatePluginCode(makeProject([glowEv, cfHit]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(glowRes.diagnostics.some((d) => d.severity === 'error' && d.message.includes('custom_id')));
  assert.equal(glowRes.diagnostics.filter((d) => d.severity === 'error').length, 2);

  // 3. Firearm mag cap raised above vanilla max
  const gun = createBlock('actGiveItem');
  gun.values.item = 'GunCOM15';
  gun.values.maxMagAmmo = 150;
  const gunEv = createBlock('evPlayerLifecycle');
  gunEv.body = [gun];
  assert.ok(
    generatePluginCode(makeProject([gunEv]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS)
      .diagnostics.some((d) => d.severity === 'error' && d.message.includes('exceeds GunCOM15')),
  );

  // 4. Invalid webhook URL
  const wh = createBlock('actWebhook');
  wh.values.url = 'not-a-url';
  const whEv = createBlock('evCommand');
  whEv.body = [wh];
  assert.ok(
    generatePluginCode(makeProject([whEv]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS)
      .diagnostics.some((d) => d.severity === 'error' && d.message.toLowerCase().includes('webhook')),
  );

  // 5. Duplicate keybind ID
  const kb1 = createBlock('evKeybind');
  kb1.values.settingId = 222;
  const kb2 = createBlock('evKeybind');
  kb2.values.settingId = 222;
  assert.ok(
    generatePluginCode(makeProject([kb1, kb2]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS)
      .diagnostics.some((d) => d.severity === 'error' && d.message.includes('Duplicate Key Press Trigger ID 222')),
  );

  // 6. DisplayKit empty canvasName or 0 enabled elements
  const dk = createBlock('actDisplayKit');
  dk.values.canvasName = '';
  dk.values.action = 'show';
  dk.displayElements = [];
  const dkEv = createBlock('evRoundLifecycle');
  dkEv.body = [dk];
  const dkRes = generatePluginCode(makeProject([dkEv]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.equal(dkRes.diagnostics.filter((d) => d.severity === 'error').length, 2);

  // 7. Invalid command name
  const badCmd = createBlock('evCommand');
  badCmd.values.commandName = 'bad cmd!';
  assert.ok(
    generatePluginCode(makeProject([badCmd]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS)
      .diagnostics.some((d) => d.severity === 'error' && d.message.toLowerCase().includes('command')),
  );

  // 8. Firearm attMode code with invalid code
  const badAtt = createBlock('actGiveItem');
  badAtt.values.item = 'GunE11SR';
  badAtt.values.attMode = 'code';
  badAtt.values.attCode = 'abc';
  const badAttEv = createBlock('evPlayerLifecycle');
  badAttEv.body = [badAtt];
  assert.ok(
    generatePluginCode(makeProject([badAttEv]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS)
      .diagnostics.some((d) => d.severity === 'error' && d.message.toLowerCase().includes('attachment code')),
  );
});

test('ApplyFirearmSettings is non-static when using damageMult or infiniteAmmo (fixes CS0120)', () => {
  const spawn = createBlock('evPlayerLifecycle');
  spawn.values.event = 'spawn';
  const give = createBlock('actGiveItem');
  give.values.item = 'GunE11SR';
  give.values.damageMult = 2.5;
  give.values.infiniteAmmo = true;
  spawn.body = [give];

  const res = generatePluginCode(makeProject([spawn]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('private void ApplyFirearmSettings('));
  assert.ok(!res.code.includes('private static void ApplyFirearmSettings('));
  assert.deepEqual(findStaticInstanceFieldLeaks(res.code), []);
});

test('actGiveCustomItem handles firearm, jailbird, charge, keycard, and glowIntensity', () => {
  const spawn = createBlock('evPlayerLifecycle');
  spawn.values.event = 'spawn';

  const gun = createBlock('actGiveCustomItem');
  gun.values.customId = 'op_gun';
  gun.values.item = 'GunCOM18';
  gun.values.damageMult = 1.8;
  gun.values.infiniteAmmo = true;
  gun.values.glowEnabled = true;
  gun.values.glowIntensity = 5.5;
  gun.values.glowRange = 6;

  const jb = createBlock('actGiveCustomItem');
  jb.values.customId = 'op_jb';
  jb.values.item = 'Jailbird';
  jb.values.disableCharge = true;
  jb.values.infiniteDurability = true;

  const radio = createBlock('actGiveCustomItem');
  radio.values.customId = 'op_radio';
  radio.values.item = 'Radio';
  radio.values.charge = 45;
  radio.values.glowEnabled = false;

  const kc = createBlock('actGiveCustomItem');
  kc.values.customId = 'op_card';
  kc.values.mode = 'keycard';
  kc.values.baseItem = 'KeycardCustomMetal';
  kc.values.glowEnabled = true;
  kc.values.glowIntensity = 2.5;

  spawn.body = [gun, jb, radio, kc];

  const labRes = generatePluginCode(makeProject([spawn]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(labRes.code.includes('SetCustomItemGlowConfig("op_gun", true, "#38bdf8", 5.5f, 6f, "event", 3f);'));
  assert.ok(labRes.code.includes('ApplyFirearmSettings('));
  assert.ok(labRes.code.includes('ApplyJailbirdSettings(p, given, true, true, 0);'));
  assert.ok(labRes.code.includes('ApplyChargeSettings(given, 0.45f);'));
  assert.ok(labRes.code.includes('GiveCustomKeycardSafe('));
  assert.ok(labRes.code.includes('SetCustomItemGlowConfig("op_card", true, "#38bdf8", 2.5f, 3f, "event", 3f);'));
  assert.deepEqual(findStaticInstanceFieldLeaks(labRes.code), []);
});

test('DisplayKit fixes: keyed per (name, pid), targeted Hide/Edit, placeholder warning, Left cleanup, SortOrder, frame align, enum whitelist', () => {
  const join = createBlock('evPlayerLifecycle');
  join.values.event = 'join';

  const show = createBlock('actDisplayKit');
  show.values.action = 'show';
  show.values.canvasName = 'welcome';
  show.values.target = 'wholeServer';
  const cfg = defaultDisplayKitCanvas();
  cfg.sortOrder = 7;
  show.displayCanvas = cfg;
  const fr = createDisplayKitFrame('Box');
  fr.alignItems = 'FlexStart';
  fr.justifyContent = 'FlexEnd';
  const txt = createDisplayKitElement('Hello [player]!', fr.id);
  (txt as unknown as Record<string, unknown>).align = 'BogusAnchor';
  (txt as unknown as Record<string, unknown>).font = 'BogusFont';
  show.displayElements = [fr, txt];

  const hide = createBlock('actDisplayKit');
  hide.values.action = 'hide';
  hide.values.canvasName = 'welcome';
  hide.values.target = 'eventPlayer';

  const edit = createBlock('actDisplayKit');
  edit.values.action = 'edit';
  edit.values.canvasName = 'welcome';
  edit.values.target = 'eventPlayer';
  edit.values.duration = 5;
  edit.displayElements = [createDisplayKitElement('Updated [player]')];

  join.body = [show, hide, edit];
  const labRes = generatePluginCode(makeProject([join]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);

  assert.ok(labRes.code.includes('Dictionary<string, Dictionary<int, DisplayCanvas>> _dkCanvases'));
  assert.ok(labRes.code.includes('PlayerEvents.Left += OnAutoPlayerLeft;'));
  assert.ok(labRes.code.includes('SortOrder = 7;'));
  assert.ok(labRes.code.includes('Align.AlignItems = Align.FlexStart;'));
  assert.ok(labRes.code.includes('Align.JustifyContent = Justify.FlexEnd;'));
  assert.ok(!labRes.code.includes('TextAnchor.BogusAnchor'));
  assert.ok(!labRes.code.includes('FontType.BogusFont'));
  assert.ok(labRes.diagnostics.some((d) => d.severity === 'warning' && d.message.toLowerCase().includes('placeholder')));
  assert.ok(labRes.code.includes('HideDisplayKitCanvasForPlayer("welcome", GetPid(p));'));
  assert.ok(labRes.code.includes('SafeCallDelayed(5f, () =>'));
});

test('Spawn Wave fixes: Influence, ILimitedWave guard, timer set/add/remove, and waveRespawning/waveRespawned events', () => {
  const ev = createBlock('evFacilityEvent');
  ev.values.event = 'waveRespawning';
  const inf = createBlock('actWaveInfo');
  inf.values.metric = 'influence';
  inf.values.faction = 'foundation';
  inf.values.op = 'set';
  inf.values.amount = 12;
  const tok = createBlock('actWaveInfo');
  tok.values.metric = 'tokens';
  tok.values.faction = 'chaos';
  tok.values.op = 'add';
  tok.values.amount = 2;
  const tmr = createBlock('actWaveInfo');
  tmr.values.metric = 'timer';
  tmr.values.faction = 'foundation';
  tmr.values.op = 'set';
  tmr.values.amount = 30;
  const sp = createBlock('actSpawnWave');
  sp.values.waveType = 'foundation';
  sp.values.mode = 'instant';
  ev.body = [inf, tok, tmr, sp];

  const labRes = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(labRes.code.includes('ServerEvents.WaveRespawning +='));
  assert.ok(labRes.code.includes('.Influence'));
  assert.ok(labRes.code.includes('ILimitedWave'));
  assert.ok(labRes.code.includes('.TimeLeft'));
  assert.ok(labRes.code.includes('PlayAnnouncement()'));
  assert.ok(labRes.code.includes('0 spectators available'));
});

test('Expanded TELEPORT_DESTINATIONS are handled and Jailbird avoids raw Reset/AllowAttack', () => {
  assert.ok(TELEPORT_DESTINATIONS.length >= 35);
  const tpCmd = createBlock('evCommand');
  const tp = createBlock('actTeleport');
  tp.values.dest = 'Lcz914';
  const bc = createBlock('actBroadcast');
  bc.values.message = 'Online: [playersOnline]';
  const jb = createBlock('actGiveCustomItem');
  jb.values.item = 'Jailbird';
  jb.values.disableCharge = true;
  jb.values.infiniteDurability = true;
  tpCmd.body = [tp, bc, jb];

  const labRes = generatePluginCode(makeProject([tpCmd]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  for (const dest of TELEPORT_DESTINATIONS) {
    assert.ok(labRes.code.includes(`"${dest.id}"`), `Missing LabAPI teleport case for ${dest.id}`);
  }
  assert.ok(labRes.code.includes('.Replace("[playersOnline]"'));
  assert.ok(!labRes.code.includes('ev.AllowAttack = false;'));
  assert.ok(!labRes.code.includes('jb.Reset();'));
  assert.ok(labRes.code.includes('jb.Base.TotalChargesPerformed = 0;'));
});

test('Nested loops, random chances, and player groups generate unique local variable names and clean up on leave', () => {
  const ev = createBlock('evCommand');
  const outerLoop = createBlock('ctlForEach');
  outerLoop.values.source = 'humanPlayers';
  const innerLoop = createBlock('ctlForEach');
  innerLoop.values.source = 'playerEffects';
  const outerChance = createBlock('ctlRandomChance');
  const innerChance = createBlock('ctlRandomChance');
  const outerGrp = createBlock('varPlayerGroup');
  outerGrp.values.action = 'replace';
  const innerGrp = createBlock('varPlayerGroup');
  innerGrp.values.action = 'replace';
  const cond = createBlock('ctlIf');
  cond.values.condMode = 'inPlayerGroup';
  cond.values.groupName = 'squad';
  const br = createElseIfBranch();
  br.condMode = 'playerRole';
  br.role = 'ClassD';
  cond.elseIfs = [br];
  outerChance.body = [innerChance, outerGrp, innerGrp, cond];
  innerLoop.body = [outerChance];
  outerLoop.body = [innerLoop];
  ev.body = [outerLoop];

  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  const declaredVars = [...res.code.matchAll(/\b(?:int|var)\s+(_(?:roll|idx|pg|pgr|pga)_[A-Za-z0-9_]+)\s*=/g)].map((m) => m[1]);
  assert.ok(declaredVars.length >= 6);
  assert.equal(new Set(declaredVars).size, declaredVars.length);
  assert.ok(res.code.includes('IsPlayerInGroup('));
  assert.ok(res.code.includes('PlayerEvents.Left += OnAutoPlayerLeft;'));
});

test('normalizeBlockTree migrates legacy If blocks into unified ctlIf', () => {
  const roleIf = createBlock('ctlIfRole');
  roleIf.values.role = 'Scientist';
  const flagIf = createBlock('ctlIfFlag');
  flagIf.values.flag = 'IsHuman';
  const chainIf = createBlock('ctlIfElseChain');
  chainIf.elseIfs = [createElseIfBranch()];

  const normalized = normalizeBlockTree([roleIf, flagIf, chainIf]);
  assert.equal(normalized[0].type, 'ctlIf');
  assert.equal(normalized[0].values.condMode, 'playerRole');
  assert.equal(normalized[1].type, 'ctlIf');
  assert.equal(normalized[1].values.condMode, 'playerFlag');
  assert.equal(normalized[2].type, 'ctlIf');
  assert.equal(normalized[2].elseIfs?.length, 1);
});

test('buildKitFiles emits LabAPI csproj, single build.bat with embedded settings, and omits build-dll-only.bat', () => {
  const proj = makeProject([createBlock('evRoundLifecycle')], 'MyLabPlugin');
  const gen = generatePluginCode(proj, DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  const files = buildKitFiles(proj, gen.code, DEFAULT_MAPPINGS, {
    ...DEFAULT_SETTINGS,
    batAutoInstall: false,
    batInstallDir: 'C:\\Custom\\Plugins',
    batConfig: 'Debug',
    batOpenFolder: true,
  });

  assert.ok(!files.some((f) => f.path.includes('build-dll-only')));
  const csproj = files.find((f) => f.name.endsWith('.csproj'));
  assert.ok(csproj && csproj.content.includes('LabApi') && !csproj.content.includes('EXILED'));
  const bat = files.find((f) => f.name === 'build.bat');
  assert.ok(bat);
  assert.ok(bat.content.includes('AUTO_INSTALL=0'));
  assert.ok(bat.content.includes('INSTALL_DIR=C:\\Custom\\Plugins'));
  assert.ok(bat.content.includes('CONFIGURATION=Debug'));
  assert.ok(bat.content.includes('OPEN_FOLDER=1'));
  assert.ok(bat.content.includes('SL_REFERENCES='));
});

test('editorTemplates default from built-ins and mergeSettings normalizes target to labapi', () => {
  const defaults = getDefaultEditorTemplates();
  assert.ok(defaults.length >= 3);
  assert.ok(defaults.some((t) => t.id === 'effect-guns'));
  assert.ok(defaults.every((t) => t.project.target === 'labapi' && t.builtIn === true));

  const merged = mergeSettings({
    editorTemplates: [
      {
        id: 'custom-one',
        name: 'Custom One',
        summary: 'Test',
        project: {
          name: 'CustomOne',
          author: 'Dev',
          version: '1.0.0',
          description: '',
          target: 'exiled' as unknown as 'labapi',
          scripts: [createBlock('ctlIfRole')],
        },
      },
    ],
  });
  assert.equal(merged.editorTemplates.length, 1);
  assert.equal(merged.editorTemplates[0].project.target, 'labapi');
  assert.equal(merged.editorTemplates[0].project.scripts[0].type, 'ctlIf');
  assert.equal(merged.pluginDefaults.target, 'labapi');
});

test('target placeholders, stamina multiplier errors, divider/progress removal, HUD anchors, and attachment validation', () => {
  assert.ok(DYNAMIC_PLACEHOLDERS.includes('[targetPlayer]'));
  assert.ok(DYNAMIC_PLACEHOLDERS.includes('[targetRole]'));
  assert.ok(DYNAMIC_PLACEHOLDERS.includes('[targetCustomRole]'));

  // STAT_TYPES omits EXILED-only stamina multipliers
  assert.ok(STAT_TYPES.some((s) => s.id === 'stamina'));
  assert.ok(!STAT_TYPES.some((s) => s.id === 'staminaUsage'));
  assert.ok(!STAT_TYPES.some((s) => s.id === 'staminaRegen'));

  // HUD anchors include real HP bar bottom-left slot
  const hpAnchor = SCP_SL_HUD_ANCHORS.find((a) => a.id === 'hpBar');
  assert.ok(hpAnchor && hpAnchor.bottom !== undefined && hpAnchor.left !== undefined);

  // Built-in templates contain zero divider or progress elements
  for (const tpl of PROJECT_TEMPLATES) {
    const json = JSON.stringify(tpl.build('labapi'));
    assert.ok(!json.includes('"kind":"divider"'), `Template ${tpl.id} still has divider`);
    assert.ok(!json.includes('"kind":"progress"'), `Template ${tpl.id} still has progress`);
  }

  // normalizeBlockTree strips legacy divider/progress elements
  const dkLegacy = createBlock('actDisplayKit');
  dkLegacy.displayElements = [
    createDisplayKitElement('Keep Me'),
    { ...createDisplayKitElement('Drop Div'), kind: 'divider' } as unknown as ReturnType<typeof createDisplayKitElement>,
    { ...createDisplayKitElement('Drop Bar'), kind: 'progress' } as unknown as ReturnType<typeof createDisplayKitElement>,
  ];
  const normalized = normalizeBlockTree([dkLegacy]);
  assert.equal(normalized[0].displayElements?.length, 1);
  assert.equal(normalized[0].displayElements?.[0].text, 'Keep Me');

  // Target placeholders format per recipient & staminaUsage/staminaRegen emit red errors
  const ev = createBlock('evPlayerLifecycle');
  const bc = createBlock('actBroadcast');
  bc.values.target = 'wholeServer';
  bc.values.message = '[player] -> [targetPlayer] ([targetRole] / [targetCustomRole])';
  const raw = createBlock('actRawHint');
  raw.values.target = 'wholeServer';
  raw.values.markup = 'For [targetPlayer] from [player]';
  const stDrain = createBlock('actModifyStat');
  stDrain.values.stat = 'staminaUsage';
  const stRegen = createBlock('actModifyStat');
  stRegen.values.stat = 'staminaRegen';
  const gun = createBlock('actGiveItem');
  gun.values.item = 'GunE11SR';
  gun.values.attMode = 'code';
  gun.values.attCode = '12345';
  ev.body = [bc, raw, stDrain, stRegen, gun];

  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('private string FormatDynamicText(string text, Player p, Player target = null)'));
  assert.ok(res.code.includes('FormatDynamicText("[player] -> [targetPlayer] ([targetRole] / [targetCustomRole])", player, p)'));
  assert.ok(res.code.includes('FormatDynamicText("For [targetPlayer] from [player]", player, p)'));
  assert.ok(res.code.includes('fi.AttachmentsCode = fi.Base.ValidateAttachmentsCode(parsedCode);'));
  assert.ok(res.diagnostics.some((d) => d.severity === 'error' && d.message.includes('StaminaUsageMultiplier')));
  assert.ok(res.diagnostics.some((d) => d.severity === 'error' && d.message.includes('StaminaRegenMultiplier')));
});

test('specialHit uses ev.Player (victim) so attacker == player never dead-returns, and markText catches [targetPlayer]-only strings', () => {
  assert.equal(DEFAULT_MAPPINGS.labapi.events.specialHit.playerExpr, 'ev.Player');

  const hit = createBlock('evSpecialItem');
  hit.values.item = 'Jailbird';
  hit.values.action = 'hit';
  const bc = createBlock('actBroadcast');
  bc.values.target = 'attacker';
  bc.values.message = 'You hit [targetPlayer]!';
  hit.body = [bc];

  const res = generatePluginCode(makeProject([hit]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('Player player = ev.Player;'));
  assert.ok(res.code.includes('Player attacker = ev.Attacker;'));
  assert.ok(res.code.includes('private string FormatDynamicText('));
  assert.ok(res.code.includes('FormatDynamicText("You hit [targetPlayer]!"'));
});

test('ctlForEach supports new sources, target, filter, excludeSelf, limit, order, playerless warning, and ctlWait capture', () => {
  const rs = createBlock('evRoundLifecycle');
  const badFx = createBlock('ctlForEach');
  badFx.values.source = 'playerEffects';
  badFx.values.target = 'eventPlayer';
  const roomLoop = createBlock('ctlForEach');
  roomLoop.values.source = 'rooms';
  roomLoop.values.filterText = 'Lcz';
  roomLoop.values.limit = 5;
  roomLoop.values.order = 'reverse';
  const wait = createBlock('ctlWait');
  wait.values.seconds = 1;
  const log = createBlock('actDebugLog');
  log.values.message = 'Room [loopItem]';
  wait.body = [log];
  roomLoop.body = [wait];

  const ev = createBlock('evPlayerLifecycle');
  const itemLoop = createBlock('ctlForEach');
  itemLoop.values.source = 'playerItems';
  itemLoop.values.target = 'wholeServer';
  itemLoop.values.excludeSelf = true;
  itemLoop.values.order = 'random';
  const doorLoop = createBlock('ctlForEach');
  doorLoop.values.source = 'doors';
  const pkLoop = createBlock('ctlForEach');
  pkLoop.values.source = 'pickups';
  ev.body = [itemLoop, doorLoop, pkLoop];
  rs.body = [badFx, roomLoop];

  const res = generatePluginCode(makeProject([rs, ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.diagnostics.some((d) => d.severity === 'warning' && d.message.includes('playerless event')));
  assert.ok(res.code.includes('Room.List'));
  assert.ok(res.code.includes('Door.List'));
  assert.ok(res.code.includes('Pickup.List'));
  assert.ok(res.code.includes('.Reverse();'));
  assert.ok(res.code.includes('OrderBy(_ => _rng.Next())'));
  assert.ok(res.code.includes('if (_idx_'));
  assert.ok(res.code.includes('_loopItem = _wt_'));
  assert.ok(res.code.includes('LabApi.Features.Console.Logger.Info('));
});

test('ctlIf supports NOT, AND/OR compound conditions, playerTeam, roundActive, warheadActive, and deconActive', () => {
  const ev = createBlock('evPlayerLifecycle');
  const cond = createBlock('ctlIf');
  cond.values.condMode = 'playerTeam';
  cond.values.team = 'FoundationForces';
  cond.values.negate = true;
  cond.values.secondJoin = 'and';
  cond.values.secondCondMode = 'warheadActive';
  const br = createElseIfBranch();
  br.condMode = 'roundActive';
  br.secondJoin = 'or';
  br.secondCondMode = 'deconActive';
  cond.elseIfs = [br];
  ev.body = [cond];

  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('(!'));
  assert.ok(res.code.includes('&& Warhead.IsDetonationInProgress'));
  assert.ok(res.code.includes('(Round.IsRoundStarted || ((int)Decontamination.Status >= 2))'));
});

test('ctlLoop supports start, step, and variable count', () => {
  const ev = createBlock('evRoundLifecycle');
  const lp = createBlock('ctlLoop');
  lp.values.countSource = 'variable';
  lp.values.countVar = 'waves';
  lp.values.start = 10;
  lp.values.step = 5;
  ev.body = [lp];

  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('Math.Max(0, Math.Min(500, (int)v_waves))'));
  assert.ok(res.code.includes('10 + ('));
  assert.ok(res.code.includes('* 5)'));
});

test('actCassie emits pitch_, yield_, custom subtitles, subtitle off, and strips yield_ in CleanCassieSubtitle', () => {
  const ev = createBlock('evRoundLifecycle');
  const c1 = createBlock('actCassie');
  c1.values.message = 'ALERT . jam_050_2 .g2';
  c1.values.pitch = 0.8;
  c1.values.yieldSeconds = 1.5;
  c1.values.subtitleMode = 'custom';
  c1.values.customSubtitle = '<b>Facility Alert</b>';
  const c2 = createBlock('actCassie');
  c2.values.message = 'SILENT TEST';
  c2.values.subtitleMode = 'off';
  ev.body = [c1, c2];

  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('"yield_1.5 pitch_0.8 " +'));
  assert.ok(res.code.includes('yield_[\\d.]+'));
  assert.ok(res.code.includes('"<b>Facility Alert</b>"'));
  assert.ok(res.code.includes('TrySendCassie("SILENT TEST", true, false, null);'));
});

test('actAssignCustomClass applies stats/effect, runs customRoleAssigned inside apply(), and registers auto-clear hooks', () => {
  const cmd = createBlock('evCommand');
  const assign = createBlock('actAssignCustomClass');
  assign.values.classId = 'juggernaut';
  assign.values.maxHealth = 250;
  assign.values.ahp = 50;
  assign.values.hume = 30;
  assign.values.scale = 1.15;
  assign.values.effect = 'DamageReduction';
  assign.values.effectIntensity = 40;
  assign.values.effectDuration = 0;
  assign.values.clearOnDeath = true;
  assign.values.clearOnRoleChange = true;
  cmd.body = [assign];

  const onAssigned = createBlock('evPlayerLifecycle');
  onAssigned.values.event = 'customRoleAssigned';
  onAssigned.values.customRoleId = 'juggernaut';
  const log = createBlock('actDebugLog');
  log.values.message = 'ASSIGNED_OK';
  onAssigned.body = [log];

  const res = generatePluginCode(makeProject([cmd, onAssigned]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  const applyIdx = res.code.indexOf('Action apply = () =>');
  const assignedIdx = res.code.indexOf('ASSIGNED_OK');
  const setRoleIdx = res.code.indexOf('player.SetRole(baseRole);');
  assert.ok(applyIdx > 0 && assignedIdx > applyIdx && setRoleIdx > assignedIdx, 'customRoleAssigned must run inside apply() before SetRole dispatch');
  assert.ok(res.code.includes('player.MaxHealth = maxHealth;'));
  assert.ok(res.code.includes('player.ArtificialHealth = ahp;'));
  assert.ok(res.code.includes('player.HumeShield = hume;'));
  assert.ok(res.code.includes('_assigningCustomClass.Add(pid);'));
  assert.ok(res.code.includes('PlayerEvents.Death += OnAutoCustomRoleDeath;'));
  assert.ok(res.code.includes('PlayerEvents.ChangedRole += OnAutoCustomRoleChangedRole;'));
});

test('evKeybind emits a warning diagnostic (not error) for SCP:SL 15.0, and glow supports event vs interval mode', () => {
  const kb = createBlock('evKeybind');
  kb.values.settingId = 321;
  const gEvent = createBlock('actSetItemGlow');
  gEvent.values.customId = 'ev_item';
  gEvent.values.glowMode = 'event';
  const gInt = createBlock('actSetItemGlow');
  gInt.values.customId = 'int_item';
  gInt.values.glowMode = 'interval';
  gInt.values.glowRefreshRate = 5;
  kb.body = [gEvent, gInt];

  const res = generatePluginCode(makeProject([kb]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.equal(res.diagnostics.filter((d) => d.severity === 'error').length, 0);
  assert.ok(res.diagnostics.some((d) => d.severity === 'warning' && d.message.includes('15.0')));
  assert.ok(res.code.includes('PlayerEvents.Joined += OnAutoItemGlowPlayerJoined;'));
  assert.ok(res.code.includes('SetCustomItemGlowConfig("ev_item", true, "#38bdf8", 2.5f, 3.5f, "event", 3f);'));
  assert.ok(res.code.includes('SetCustomItemGlowConfig("int_item", true, "#38bdf8", 2.5f, 3.5f, "interval", 5f);'));
  assert.ok(res.code.includes('_glowRefreshSeconds = 3f;') || res.code.includes('_glowRefreshSeconds = 5f;'));
});

test('richText helper parses formatting tags safely and wraps selection cleanly', () => {
  const segs = parseRichTextSegments('<b><color=#FF4D4D><u>Alert</u></color></b><br><mark=#F59E0B44><s>Old</s></mark>');
  assert.ok(segs.some((s) => s.text === 'Alert' && s.style.bold && s.style.underline && s.style.color === '#ff4d4d'));
  assert.ok(segs.some((s) => s.isBreak));
  assert.ok(segs.some((s) => s.text === 'Old' && s.style.strike && s.style.mark === '#f59e0b44'));
  assert.equal(hasTmpOnlyTags('<align=center>Hi</align>'), true);
  assert.equal(hasTmpOnlyTags('<b>Hi</b>'), false);
  const wrapped = wrapSelectionWithTag('Hello world', 6, 11, '<b>', '</b>');
  assert.equal(wrapped.value, 'Hello <b>world</b>');
  assert.equal(wrapped.selectionStart, 9);
  assert.equal(wrapped.selectionEnd, 14);
});
