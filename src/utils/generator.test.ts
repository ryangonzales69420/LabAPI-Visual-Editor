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
  STAT_OPS,
  STAT_TYPES,
  TELEPORT_DESTINATIONS,
} from '../data/catalog';
import { DEFAULT_MAPPINGS } from '../data/mappings';
import type { BlockNode, ProjectState } from '../types/blocks';
import { checkCassieMessage, replaceCassieToken, suggestCassieWords } from './cassieWords';
import { buildKitFiles } from './exportKit';
import { generatePluginCode, getEditorBrandName } from './generator';
import { hasTmpOnlyTags, parseRichTextSegments, wrapSelectionWithTag } from './richText';
import {
  collectProjectVars,
  DEFAULT_SETTINGS,
  findLoopContextForNode,
  mergeSettings,
  normalizeBlockTree,
  resolveDisplayKitAbsEdges,
} from './state';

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

test('GOC and Serpent\'s Hand templates auto-replace MTF/Chaos waves with bidirectional FF rules and clean HUDs', () => {
  const gocTpl = PROJECT_TEMPLATES.find((t) => t.id === 'goc-faction-spawn');
  assert.ok(gocTpl, 'Missing goc-faction-spawn template');
  const gocRes = generatePluginCode(gocTpl.build('labapi'), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(gocRes.code.includes('WaveRespawning'));
  assert.ok(gocRes.code.includes('WaveMatchesFilter(ev.Wave, "anyFoundation")'));
  assert.ok(gocRes.code.includes('ev.IsAllowed = false;'));
  assert.ok(gocRes.code.includes('GateAElevator'));
  assert.ok(gocRes.code.includes('RoleTypeId.Tutorial'));
  assert.ok(gocRes.code.includes('actual.Contains("OtherAlive") || actual.Contains("Tutorial")'));
  assert.ok(gocRes.code.includes('"serpents_hand"'));
  assert.ok(gocRes.code.includes('"goc_operative"'));
  assert.ok(gocRes.code.includes('CustomInfo'));
  assert.ok(gocRes.code.includes('_ffRules.RemoveAll('));
  assert.ok(!gocRes.code.includes('_fill.Size.Width ='));
  assert.ok(!gocRes.diagnostics.some((d) => d.message.includes('per-player placeholder')), 'GOC wholeServer HUD should not use per-player placeholders');

  const shTpl = PROJECT_TEMPLATES.find((t) => t.id === 'serpents-hand-spawn');
  assert.ok(shTpl, 'Missing serpents-hand-spawn template');
  const shRes = generatePluginCode(shTpl.build('labapi'), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(shRes.code.includes('WaveRespawning'));
  assert.ok(shRes.code.includes('WaveMatchesFilter(ev.Wave, "anyChaos")'));
  assert.ok(shRes.code.includes('ev.IsAllowed = false;'));
  assert.ok(shRes.code.includes('GateBElevator'));
  assert.ok(shRes.code.includes('RoleTypeId.Tutorial'));
  assert.ok(shRes.code.includes('"serpents_hand"'));
  assert.ok(shRes.code.includes('"goc_operative"'));
  assert.ok(shRes.code.includes('CustomInfo'));
  assert.ok(!shRes.diagnostics.some((d) => d.message.includes('per-player placeholder')), 'SH wholeServer HUD should not use per-player placeholders');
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
  assert.ok(labRes.code.includes('SetCustomItemGlowConfig("op_gun", true, "#38bdf8", 5.5f, "event", 3f);'));
  assert.ok(labRes.code.includes('ApplyFirearmSettings('));
  assert.ok(labRes.code.includes('ApplyJailbirdSettings(p, given, true, true, 0);'));
  assert.ok(labRes.code.includes('ApplyChargeSettings(given, 0.45f);'));
  assert.ok(labRes.code.includes('GiveCustomKeycardSafe('));
  assert.ok(labRes.code.includes('SetCustomItemGlowConfig("op_card", true, "#38bdf8", 2.5f, "event", 3f);'));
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

test('actAssignCustomClass stays minimal, runs customRoleAssigned inside apply(), and registers auto-clear hooks', () => {
  const cmd = createBlock('evCommand');
  const assign = createBlock('actAssignCustomClass');
  assign.values.classId = 'juggernaut';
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
  assert.ok(!res.code.includes('_customClassResetScale'));
  assert.ok(!res.code.includes('player.MaxHealth = maxHealth;'));
  assert.ok(!res.code.includes('player.ArtificialHealth = ahp;'));
  assert.ok(!res.code.includes('player.HumeShield = hume;'));
  assert.ok(!res.code.includes('TrySetUserTag(player, "RankName"'));
  assert.ok(res.code.includes('_assigningCustomClass.Add(pid);'));
  assert.ok(res.code.includes('PlayerEvents.Death += OnAutoCustomRoleDeath;'));
  assert.ok(res.code.includes('PlayerEvents.ChangedRole += OnAutoCustomRoleChangedRole;'));
});

test('evKeybind emits a warning diagnostic (not error) for SCP:SL 15.0, and glow applies only when needed with coalesced join sync', () => {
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
  assert.ok(res.code.includes('SetCustomItemGlowConfig("ev_item", true, "#38bdf8", 2.5f, "event", 3f);'));
  assert.ok(res.code.includes('SetCustomItemGlowConfig("int_item", true, "#38bdf8", 2.5f, "interval", 5f);'));
  assert.ok(res.code.includes('_glowRefreshSeconds = 3f;') || res.code.includes('_glowRefreshSeconds = 5f;'));
  assert.ok(res.code.includes('_appliedGlowState'));
  assert.ok(res.code.includes('_glowNextRefresh'));
  assert.ok(res.code.includes('_glowJoinSyncPending'));
  assert.ok(res.code.includes('RemoveGlowTracking('));
  assert.ok(!res.code.includes('Timing.CallDelayed(0.15f, () => { try { if (pickup != null'));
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

test('ctlRandomSplit emits uniform switch across evenly likely outcomes and scans nested branches', () => {
  const ev = createBlock('evRoundLifecycle');
  const split = createBlock('ctlRandomSplit');
  assert.equal(split.elseIfs?.length, 1, 'ctlRandomSplit should start with 2 default outcomes (50/50)');

  const log1 = createBlock('actDebugLog');
  log1.values.message = 'OUTCOME_A';
  split.body = [log1];

  const hook = createBlock('actWebhook');
  hook.values.url = 'https://example.com/hook';
  split.elseIfs![0].label = 'Webhook Outcome';
  split.elseIfs![0].body = [hook];

  const br3 = createElseIfBranch();
  br3.label = 'Cleanup Outcome';
  const cln = createBlock('actCleanup');
  br3.body = [cln];
  split.elseIfs!.push(br3);

  const br4 = createElseIfBranch();
  br4.label = 'Log File Outcome';
  const lf = createBlock('actWriteLogFile');
  br4.body = [lf];
  split.elseIfs!.push(br4);

  ev.body = [split];
  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('switch (_rng.Next(0, 4)) // Equal odds: 1/4 (25.0% each)'));
  assert.ok(res.code.includes('case 0: // Outcome 1'));
  assert.ok(res.code.includes('case 1: // Webhook Outcome'));
  assert.ok(res.code.includes('case 2: // Cleanup Outcome'));
  assert.ok(res.code.includes('case 3: // Log File Outcome'));
  // Nested branches must trigger feature flags and hardened helpers
  assert.ok(res.code.includes('private static readonly HttpClient _webhookClient = new HttpClient();'));
  assert.ok(res.code.includes('private static readonly object _logFileLock = new object();'));
  assert.ok(res.code.includes('private static Type[] _cachedDecalTypes;'));
  assert.ok(res.code.includes('Mirror.NetworkServer.active'));

  // 1-outcome degenerate split emits body directly (100% chance)
  const single = createBlock('ctlRandomSplit');
  single.elseIfs = [];
  single.body = [log1];
  ev.body = [single];
  const res1 = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(!res1.code.includes('switch (_rng.Next('));
  assert.ok(res1.code.includes('Random Choice (1/1 = 100%)'));
});

test('ctlRandomChance uses exact 1..100 roll, handles 0..0, and swaps min > max with warning', () => {
  const ev = createBlock('evRoundLifecycle');
  const zero = createBlock('ctlRandomChance');
  zero.values.minPct = 0;
  zero.values.maxPct = 0;
  const swapped = createBlock('ctlRandomChance');
  swapped.values.minPct = 60;
  swapped.values.maxPct = 20;
  ev.body = [zero, swapped];

  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('if (false) // 0% chance'));
  assert.ok(res.code.includes('_rng.Next(1, 101);'));
  assert.ok(res.code.includes('>= 20 && ') && res.code.includes('<= 60)'));
  assert.ok(res.diagnostics.some((d) => d.severity === 'warning' && d.message.includes('greater than max%')));
});

test('CleanCassieSubtitle strips .gN tokens, AssignCustomClassSafe guards races, and FormatDynamicText caches lookups', () => {
  const ev = createBlock('evPlayerLifecycle');
  ev.values.event = 'hurt';

  const assign = createBlock('actAssignCustomClass');
  assign.values.classId = 'O5_Lead';
  assign.values.spawnDest = 'Surface';

  const dk = createBlock('actDisplayKit');
  dk.values.target = 'attacker';
  dk.values.message = 'Welcome [player], you are [customRole]!';
  const mute = createBlock('actMute');
  mute.values.target = 'attacker';
  const kb = createBlock('actKickBan');
  kb.values.target = 'attacker';
  const grp = createBlock('varPlayerGroup');
  grp.values.target = 'attacker';
  grp.values.action = 'add';

  const bc = createBlock('actBroadcast');
  bc.values.message = 'Welcome [player], you are [customRole]!';

  const cassie = createBlock('actCassie');
  cassie.values.message = 'ALERT .g1 yield_1.5 pitch_0.8 jam_050_2';

  const cond = createBlock('ctlIf');
  cond.values.condMode = 'playerTeam';
  cond.values.team = 'FoundationForces';
  const flagCond = createBlock('ctlIf');
  flagCond.values.condMode = 'playerFlag';
  flagCond.values.flag = 'IsSpawnProtected';
  const roleCond = createBlock('ctlIf');
  roleCond.values.condMode = 'playerCustomRole';
  roleCond.values.customClassId = 'o5_lead';

  ev.body = [assign, dk, mute, kb, grp, bc, cassie, cond, flagCond, roleCond];
  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);

  // CleanCassieSubtitle uses whitespace boundary lookaround so .g1 is stripped
  assert.ok(res.code.includes('(?<!\\S)(yield_[\\d.]+|pitch_[\\d.]+|\\.g\\d+|jam_\\d+_\\d+)(?!\\S)'));
  // Custom Class race sequence guard and case-insensitive compare (no redundant resetScale/rank/stats)
  assert.ok(res.code.includes('_customClassAssignSeq[pid] = seq;'));
  assert.ok(res.code.includes('if (!_customClassAssignSeq.TryGetValue(pid, out int activeSeq) || activeSeq != seq) return;'));
  assert.ok(!res.code.includes('_customClassResetScale'));
  assert.ok(res.code.includes('StringComparison.OrdinalIgnoreCase'));
  assert.ok(res.code.includes('AssignCustomClassSafe(p, "O5_Lead"'));
  // FormatDynamicText caches repeated lookups & replaces [customRole]
  assert.ok(res.code.includes('string scpsStr = CountScps().ToString();'));
  assert.ok(res.code.includes('.Replace("[customRole]", pCustom)'));
  // hasAttacker forwarded in DisplayKit, Mute, KickBan, PlayerGroup
  const attackerCalls = res.code.match(/GetTargets\("attacker", player, "", attacker\)/g) || [];
  assert.equal(attackerCalls.length, 4, 'All 4 attacker-targeted blocks must forward hasAttacker');
  // Shared TeamMatches emitted without FriendlyFire rules
  assert.ok(res.code.includes('private static bool TeamMatches(string actual, string wanted)'));
  assert.ok(res.code.includes('TeamMatches(player.Team.ToString(), "FoundationForces")'));
  // CheckPlayerFlag null guard
  assert.ok(res.code.includes('e != null && e.GetType().Name.Contains("SpawnProtected")'));
  // No error diagnostics
  assert.equal(res.diagnostics.filter((d) => d.severity === 'error').length, 0);
});

test('STAT_OPS removes redundant heal/hurt while Health add/remove route to TryHealOrDamage and legacy JSON stays compatible', () => {
  assert.deepEqual(
    STAT_OPS.map((o) => o.id),
    ['set', 'add', 'remove'],
  );

  const ev = createBlock('evRoundLifecycle');
  const hpSet = createBlock('actModifyStat');
  hpSet.values = { op: 'set', stat: 'health', amount: 120, reason: '', target: 'all' };
  const hpAdd = createBlock('actModifyStat');
  hpAdd.values = { op: 'add', stat: 'health', amount: 25, reason: '', target: 'all' };
  const hpSub = createBlock('actModifyStat');
  hpSub.values = { op: 'remove', stat: 'health', amount: 30, reason: 'Acid burn', target: 'all' };
  const legacyHeal = createBlock('actModifyStat');
  legacyHeal.values = { op: 'heal', stat: 'health', amount: 15, reason: '', target: 'all' };
  const legacyHurt = createBlock('actModifyStat');
  legacyHurt.values = { op: 'hurt', stat: 'ahp', amount: 10, reason: 'Old hurt', target: 'all' };
  ev.body = [hpSet, hpAdd, hpSub, legacyHeal, legacyHurt];

  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('p.Health = 120f;'));
  assert.ok(res.code.includes('TryHealOrDamage(p, "heal", 25f, "");'));
  assert.ok(res.code.includes('TryHealOrDamage(p, "hurt", 30f, "Acid burn");'));
  assert.ok(res.code.includes('TryHealOrDamage(p, "heal", 15f, "");'));
  assert.ok(res.code.includes('TryHealOrDamage(p, "hurt", 10f, "Old hurt");'));
  assert.equal(res.diagnostics.filter((d) => d.severity === 'error').length, 0);
});

test('PlayerEvents.Spawned delays give item & custom item actions by 0.2f with role guard, without delaying non-inventory events', () => {
  const spawnWithItem = createBlock('evPlayerLifecycle');
  spawnWithItem.values.event = 'spawn';
  const give = createBlock('actGiveItem');
  give.values.item = 'KeycardScientist';
  const giveCustom = createBlock('actGiveCustomItem');
  giveCustom.values.customId = 'tactical_med';
  spawnWithItem.body = [give, giveCustom];

  const spawnLogOnly = createBlock('evPlayerLifecycle');
  spawnLogOnly.values.event = 'spawn';
  const log = createBlock('actDebugLog');
  log.values.message = 'SPAWN_NO_DELAY';
  spawnLogOnly.body = [log];

  const res = generatePluginCode(makeProject([spawnWithItem, spawnLogOnly]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('var _spawnRole = player.Role;'));
  assert.ok(res.code.includes('SafeCallDelayed(0.2f, () =>'));
  assert.ok(res.code.includes('if (player == null || player.Role != _spawnRole) return;'));
  assert.ok(res.code.includes('private static void SafeCallDelayed(float seconds, Action action)'));
  assert.equal(res.diagnostics.filter((d) => d.severity === 'error').length, 0);
  // Non-inventory handler should still emit synchronously without its own delay wrapper
  const matches = res.code.match(/var _spawnRole = player\.Role;/g) || [];
  assert.equal(matches.length, 1);
});

test('Broadcasts format numeric [var:name], bare [name], text [str:name], and per-player [hp] for wholeServer', () => {
  const ev = createBlock('evRoundLifecycle');
  const setNum = createBlock('varSet');
  setNum.values = { name: 'score', value: 7 };
  const setStr = createBlock('varSetString');
  setStr.values = { mode: 'set', name: 'banner', separator: '\\n', value: 'READY' };
  const bc = createBlock('actBroadcast');
  bc.values = {
    style: 'big',
    duration: 5,
    target: 'wholeServer',
    message: '[banner] Score=[var:score] ([score]) HP=[hp]',
  };
  ev.body = [setNum, setStr, bc];

  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('string _nv_score ='));
  assert.ok(res.code.includes('.Replace("[var:score]", _nv_score)'));
  assert.ok(res.code.includes('.Replace("[score]", _nv_score)'));
  assert.ok(res.code.includes('.Replace("[str:banner]", s_banner ?? "")'));
  assert.ok(res.code.includes('.Replace("[banner]", s_banner ?? "")'));
  // Per-player [hp] with wholeServer must format using recipient `p` inside foreach
  assert.ok(res.code.includes('FormatDynamicText("[banner] Score=[var:score] ([score]) HP=[hp]", p, p)') || res.code.includes('FormatDynamicText("[banner] Score=[var:score] ([score]) HP=[hp]", p)'));
  assert.equal(res.diagnostics.filter((d) => d.severity === 'error').length, 0);
});

test('resolveDisplayKitAbsEdges keeps explicit 0px edges and HP bar anchor matches bottom-left 1080p slot', () => {
  const el = createDisplayKitFrame('PinnedCorner');
  el.positionMode = 'absolute';
  el.posX = 'left';
  el.posY = 'top';
  el.marginLeft = 0;
  el.marginTop = 0;
  el.marginRight = 99;
  el.marginBottom = 88;
  const edges = resolveDisplayKitAbsEdges(el);
  assert.equal(edges.left, 0);
  assert.equal(edges.top, 0);
  assert.equal(edges.right, undefined);
  assert.equal(edges.bottom, undefined);

  const el2 = createDisplayKitFrame('BottomRightEdge');
  el2.positionMode = 'absolute';
  el2.posX = 'right';
  el2.posY = 'bottom';
  el2.marginRight = 0;
  el2.marginBottom = 0;
  const dk = createBlock('actDisplayKit');
  dk.displayElements = [el, el2];
  const ev = createBlock('evRoundLifecycle');
  ev.body = [dk];
  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('.Position.Left = 0f;'));
  assert.ok(res.code.includes('.Position.Top = 0f;'));
  assert.ok(res.code.includes('.Position.Right = 0f;'));
  assert.ok(res.code.includes('.Position.Bottom = 0f;'));

  const hpAnchor = SCP_SL_HUD_ANCHORS.find((a) => a.id === 'hpBar');
  assert.ok(hpAnchor);
  assert.equal(hpAnchor.left, 72);
  assert.equal(hpAnchor.bottom, 52);
  assert.equal(hpAnchor.width, 296);
  assert.equal(hpAnchor.height, 24);
});

test('checkCassieMessage classifies valid, control, placeholder, and unknown words with clickable replacement and warning diagnostic', () => {
  const res = checkCassieMessage('attention .g1 yield_1.5 pitch_0.8 scp 049 scps zzzfoobar [player]');
  assert.equal(res.validCount, 3); // attention, scp, 049
  assert.equal(res.unknownTokens.length, 2); // scps, zzzfoobar
  assert.equal(res.placeholderTokens.length, 1); // [player]
  assert.ok(suggestCassieWords('scps').includes('scp'));
  assert.equal(
    replaceCassieToken('attention scps detected', 'scps', 'scp'),
    'attention scp detected',
  );

  const ev = createBlock('evRoundLifecycle');
  const cassie = createBlock('actCassie');
  cassie.values.message = 'attention scps detected';
  ev.body = [cassie];
  const gen = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.equal(gen.diagnostics.filter((d) => d.severity === 'error').length, 0);
  assert.ok(gen.diagnostics.some((d) => d.severity === 'warning' && d.message.includes('scps')));
});

test('collectProjectVars, findLoopContextForNode, and varSetString defaults work without cassieClean', () => {
  const setStr = createBlock('varSetString');
  assert.equal('cassieClean' in setStr.values, false);

  const ev = createBlock('evPlayerLifecycle');
  const num = createBlock('varSet');
  num.values.name = 'points';
  const loop = createBlock('ctlLoop');
  loop.values = { countSource: 'literal', count: 4, start: 10, step: 5, varName: 'k' };
  const inner = createBlock('actBroadcast');
  loop.body = [inner];
  ev.body = [num, setStr, loop];

  const vars = collectProjectVars([ev]);
  assert.ok(vars.numVars.includes('points'));
  assert.ok(vars.strVars.includes('announcement'));

  const ctx = findLoopContextForNode([ev], inner.id);
  assert.deepEqual(ctx, { kind: 'loop', varName: 'k', start: 10, step: 5, count: 4 });
  assert.equal(findLoopContextForNode([ev], num.id), undefined);
});

test('Friendly fire rule fixes PID scoping, playerless warning, and round reset cleanup', () => {
  const cmd = createBlock('evCommand');
  const ffTeamToPlayer = createBlock('actFriendlyFireRule');
  ffTeamToPlayer.values = {
    attackerScope: 'team',
    attackerValue: 'FoundationForces',
    mode: 'allow',
    damageMult: 1,
    victimScope: 'player',
    victimValue: '',
  };
  cmd.body = [ffTeamToPlayer];

  const roundEv = createBlock('evRoundLifecycle');
  const ffPlayerNoEvt = createBlock('actFriendlyFireRule');
  ffPlayerNoEvt.values = {
    attackerScope: 'player',
    attackerValue: '',
    mode: 'deny',
    damageMult: 0,
    victimScope: 'team',
    victimValue: 'ClassD',
  };
  roundEv.body = [ffPlayerNoEvt];

  const res = generatePluginCode(makeProject([cmd, roundEv]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('AttackerPid = 0'), 'Team-scoped attacker must bind AttackerPid = 0');
  assert.ok(res.code.includes('r.AttackerScope == "player" || r.VictimScope == "player"'), 'Round reset must clear player-scoped FF rules');
  assert.ok(res.diagnostics.some((d) => d.severity === 'warning' && d.blockId === ffPlayerNoEvt.id));
});

test('Redundant defaults removed from SpawnDummy, AssignCustomClass, GiveCustomItem, and SetItemGlow', () => {
  const dummy = createBlock('actSpawnDummy');
  assert.equal('scale' in dummy.values, false);
  assert.equal('customInfo' in dummy.values, false);

  const cc = createBlock('actAssignCustomClass');
  assert.equal('customInfo' in cc.values, false);

  const ci = createBlock('actGiveCustomItem');
  assert.equal('glowRange' in ci.values, false);

  const sg = createBlock('actSetItemGlow');
  assert.equal('glowRange' in sg.values, false);

  const ev = createBlock('evRoundLifecycle');
  ev.body = [dummy];
  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.code.includes('SpawnDummySafe('));
  assert.ok(!res.code.includes('ApplyScale('));
  assert.ok(!res.code.includes('SetPlayerTag('));
});

test('DisplayKit edit action warns on per-player placeholders inside wholeServer canvas', () => {
  const ev = createBlock('evRoundLifecycle');
  const edit = createBlock('actDisplayKit');
  edit.values.action = 'edit';
  edit.values.target = 'wholeServer';
  edit.displayElements = [createDisplayKitElement('HP: [hp]')];
  ev.body = [edit];

  const res = generatePluginCode(makeProject([ev]), DEFAULT_MAPPINGS, DEFAULT_SETTINGS);
  assert.ok(res.diagnostics.some((d) => d.severity === 'warning' && d.blockId === edit.id && d.message.includes('per-player')));
});
