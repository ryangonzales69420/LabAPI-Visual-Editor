import type {
  ApiTarget,
  BlockNode,
  BlockType,
  CompareOp,
  ConditionBranch,
  DisplayKitAlign,
  DisplayKitCanvasConfig,
  DisplayKitElement,
  DisplayKitFont,
  DisplayKitJustify,
  DisplayKitTextAnchor,
  OperandSource,
  PaletteItemDef,
  ProjectState,
  SavedEditorTemplate,
  StringSegment,
} from '../types/blocks';

export type ItemKind = 'firearm' | 'jailbird' | 'charge' | 'customKeycard' | 'standard';

export interface ItemCatalogEntry {
  id: string;
  label: string;
  kind: ItemKind;
  group: string;
  defaultAmmo?: number;
  defaultCharge?: number;
}

export const ITEM_CATALOG: ItemCatalogEntry[] = [
  { id: 'Medkit', label: 'Medkit', kind: 'standard', group: 'Medical & Utility' },
  { id: 'Adrenaline', label: 'Adrenaline', kind: 'standard', group: 'Medical & Utility' },
  { id: 'Painkillers', label: 'Painkillers', kind: 'standard', group: 'Medical & Utility' },
  { id: 'Radio', label: 'Radio', kind: 'charge', group: 'Medical & Utility', defaultCharge: 100 },
  { id: 'Flashlight', label: 'Flashlight', kind: 'standard', group: 'Medical & Utility' },
  { id: 'Coin', label: 'Coin', kind: 'standard', group: 'Medical & Utility' },
  { id: 'ArmorLight', label: 'Light Armor', kind: 'standard', group: 'Medical & Utility' },
  { id: 'ArmorCombat', label: 'Combat Armor', kind: 'standard', group: 'Medical & Utility' },
  { id: 'ArmorHeavy', label: 'Heavy Armor', kind: 'standard', group: 'Medical & Utility' },
  { id: 'KeycardJanitor', label: 'Keycard (Janitor)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardScientist', label: 'Keycard (Scientist)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardResearchCoordinator', label: 'Keycard (Research Coordinator)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardZoneManager', label: 'Keycard (Zone Manager)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardGuard', label: 'Keycard (Guard)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardMTFPrivate', label: 'Keycard (MTF Private)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardContainmentEngineer', label: 'Keycard (Containment Engineer)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardMTFOperative', label: 'Keycard (MTF Operative)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardMTFCaptain', label: 'Keycard (MTF Captain)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardFacilityManager', label: 'Keycard (Facility Manager)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardChaosInsurgency', label: 'Keycard (Chaos Insurgency)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardO5', label: 'Keycard (O5)', kind: 'standard', group: 'Keycards' },
  { id: 'KeycardCustomTaskForce', label: 'Custom Keycard (Task Force)', kind: 'customKeycard', group: 'Custom Keycards' },
  { id: 'KeycardCustomSite02', label: 'Custom Keycard (Site-02)', kind: 'customKeycard', group: 'Custom Keycards' },
  { id: 'KeycardCustomManagement', label: 'Custom Keycard (Management)', kind: 'customKeycard', group: 'Custom Keycards' },
  { id: 'KeycardCustomMetalCase', label: 'Custom Keycard (Metal Case)', kind: 'customKeycard', group: 'Custom Keycards' },
  { id: 'GunCOM15', label: 'COM-15', kind: 'firearm', group: 'Firearms', defaultAmmo: 12 },
  { id: 'GunCOM18', label: 'COM-18', kind: 'firearm', group: 'Firearms', defaultAmmo: 15 },
  { id: 'GunCom45', label: 'COM-45', kind: 'firearm', group: 'Firearms', defaultAmmo: 12 },
  { id: 'GunFSP9', label: 'FSP-9', kind: 'firearm', group: 'Firearms', defaultAmmo: 30 },
  { id: 'GunCrossvec', label: 'Crossvec', kind: 'firearm', group: 'Firearms', defaultAmmo: 40 },
  { id: 'GunE11SR', label: 'MTF-E11-SR', kind: 'firearm', group: 'Firearms', defaultAmmo: 40 },
  { id: 'GunFRMG0', label: 'FR-MG-0', kind: 'firearm', group: 'Firearms', defaultAmmo: 100 },
  { id: 'GunAK', label: 'AK', kind: 'firearm', group: 'Firearms', defaultAmmo: 30 },
  { id: 'GunLogicer', label: 'Logicer', kind: 'firearm', group: 'Firearms', defaultAmmo: 100 },
  { id: 'GunShotgun', label: 'Shotgun', kind: 'firearm', group: 'Firearms', defaultAmmo: 14 },
  { id: 'GunRevolver', label: 'Revolver', kind: 'firearm', group: 'Firearms', defaultAmmo: 6 },
  { id: 'GunA7', label: 'A7', kind: 'firearm', group: 'Firearms', defaultAmmo: 30 },
  { id: 'Jailbird', label: 'Jailbird', kind: 'jailbird', group: 'Special Items', defaultCharge: 100 },
  { id: 'MicroHID', label: 'Micro H.I.D.', kind: 'charge', group: 'Special Items', defaultCharge: 100 },
  { id: 'ParticleDisruptor', label: '3-X Particle Disruptor', kind: 'charge', group: 'Special Items', defaultCharge: 100 },
  { id: 'GunSCP127', label: 'SCP-127', kind: 'firearm', group: 'Special Items', defaultAmmo: 30 },
  { id: 'GrenadeHE', label: 'High-Explosive Grenade', kind: 'standard', group: 'Explosives' },
  { id: 'GrenadeFlash', label: 'Flashbang Grenade', kind: 'standard', group: 'Explosives' },
  { id: 'SCP500', label: 'SCP-500', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP207', label: 'SCP-207', kind: 'standard', group: 'SCP Items' },
  { id: 'AntiSCP207', label: 'Anti-SCP-207', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP268', label: 'SCP-268', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP018', label: 'SCP-018', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP244a', label: 'SCP-244-A', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP244b', label: 'SCP-244-B', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP330', label: 'SCP-330', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP1576', label: 'SCP-1576', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP1853', label: 'SCP-1853', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP2176', label: 'SCP-2176', kind: 'standard', group: 'SCP Items' },
  { id: 'SCP1344', label: 'SCP-1344', kind: 'standard', group: 'SCP Items' },
];

export const CUSTOM_KEYCARD_BASES = [
  { id: 'KeycardCustomSite02', label: 'Site-02 Style' },
  { id: 'KeycardCustomTaskForce', label: 'Task Force Style' },
  { id: 'KeycardCustomManagement', label: 'Management Style' },
  { id: 'KeycardCustomMetalCase', label: 'Metal Case Style' },
];

export const AMMO_TYPES = [
  { id: 'Ammo9x19', label: '9x19mm' },
  { id: 'Ammo556x45', label: '5.56x45mm' },
  { id: 'Ammo762x39', label: '7.62x39mm' },
  { id: 'Ammo12gauge', label: '12-Gauge' },
  { id: 'Ammo44cal', label: '.44 Cal' },
];

export const SPECIAL_ITEMS = [
  { id: 'MicroHID', label: 'Micro H.I.D.' },
  { id: 'Jailbird', label: 'Jailbird' },
  { id: 'ParticleDisruptor', label: '3-X Particle Disruptor' },
  { id: 'SCP268', label: 'SCP-268 (Hat)' },
  { id: 'SCP1576', label: 'SCP-1576 (Gramophone)' },
  { id: 'SCP2176', label: 'SCP-2176 (Ghostlight)' },
  { id: 'GunSCP127', label: 'SCP-127' },
];

export const ROLES: { id: string; label: string }[] = [
  { id: 'ClassD', label: 'Class-D Personnel' },
  { id: 'Scientist', label: 'Scientist' },
  { id: 'FacilityGuard', label: 'Facility Guard' },
  { id: 'NtfPrivate', label: 'MTF Private' },
  { id: 'NtfSergeant', label: 'MTF Sergeant' },
  { id: 'NtfSpecialist', label: 'MTF Specialist' },
  { id: 'NtfCaptain', label: 'MTF Captain' },
  { id: 'ChaosConscript', label: 'Chaos Conscript' },
  { id: 'ChaosRifleman', label: 'Chaos Rifleman' },
  { id: 'ChaosRepressor', label: 'Chaos Repressor' },
  { id: 'ChaosMarauder', label: 'Chaos Marauder' },
  { id: 'Scp049', label: 'SCP-049' },
  { id: 'Scp0492', label: 'SCP-049-2 (Zombie)' },
  { id: 'Scp079', label: 'SCP-079' },
  { id: 'Scp096', label: 'SCP-096' },
  { id: 'Scp106', label: 'SCP-106' },
  { id: 'Scp173', label: 'SCP-173' },
  { id: 'Scp939', label: 'SCP-939' },
  { id: 'Scp3114', label: 'SCP-3114' },
  { id: 'Scp953', label: 'SCP-953 (15.0 Beta)' },
  { id: 'Spectator', label: 'Spectator' },
  { id: 'Tutorial', label: 'Tutorial' },
  { id: 'Overwatch', label: 'Overwatch' },
];

export const TARGET_GROUPS = [
  { id: 'eventPlayer', label: 'Event Player' },
  { id: 'attacker', label: 'Attacker / Shooter (Hit Event)' },
  { id: 'wholeServer', label: 'Whole Server' },
  { id: 'scps', label: 'SCPs' },
  { id: 'foundationForces', label: 'Foundation Forces' },
  { id: 'chaosForces', label: 'Chaos Forces' },
  { id: 'humans', label: 'All Humans' },
  { id: 'classD', label: 'Class-D' },
  { id: 'scientists', label: 'Scientists' },
  { id: 'spectators', label: 'Spectators' },
  { id: 'customClass', label: 'Of Custom Class' },
  { id: 'group', label: 'Player Group' },
];

export const EFFECTS = [
  'MovementBoost', 'Scp207', 'AntiScp207', 'Invisible', 'Invigorated',
  'Vitality', 'DamageReduction', 'RainbowTaste', 'Ghostly', 'SpawnProtected',
  'SilentWalk', 'Flashed', 'Concussed', 'Blinded', 'Poisoned', 'Bleeding',
  'Burned', 'Ensnared', 'Disabled', 'Exhausted', 'Deafened', 'AmnesiaItems',
  'AmnesiaVision', 'CardiacArrest', 'Corroding', 'Sinkhole', 'Hypothermia',
  'Stained', 'SeveredHands', 'SoundtrackMute',
];

export type AttachmentSlot = 'sight' | 'barrel' | 'mag' | 'side' | 'stock';
export interface AttachmentOption { id: string; label: string; }

export const ATTACHMENT_SIGHTS: AttachmentOption[] = [
  { id: '', label: 'Default / Iron' },
  { id: 'IronSights', label: 'Iron Sights' },
  { id: 'DotSight', label: 'Dot Sight' },
  { id: 'HoloSight', label: 'Holo Sight' },
  { id: 'NightVisionSight', label: 'Night Vision Sight' },
  { id: 'TelescopicSight', label: 'Telescopic Sight' },
  { id: 'AmmoCounter', label: 'Ammo Counter' },
];
export const ATTACHMENT_BARRELS: AttachmentOption[] = [
  { id: '', label: 'Default Barrel' },
  { id: 'StandardBarrel', label: 'Standard Barrel' },
  { id: 'SoundSuppressor', label: 'Sound Suppressor' },
  { id: 'ExtendedBarrel', label: 'Extended Barrel' },
  { id: 'ShortBarrel', label: 'Short Barrel' },
  { id: 'HeavyBarrel', label: 'Heavy Barrel' },
  { id: 'MuzzleBrake', label: 'Muzzle Brake' },
  { id: 'MuzzleBooster', label: 'Muzzle Booster' },
  { id: 'FlashHider', label: 'Flash Hider' },
];
export const ATTACHMENT_MAGS: AttachmentOption[] = [
  { id: '', label: 'Default Magazine' },
  { id: 'ExtendedMag', label: 'Extended Mag' },
  { id: 'DrumMag', label: 'Drum Mag' },
  { id: 'JHP', label: 'JHP Ammo' },
  { id: 'AP', label: 'AP Ammo' },
  { id: 'LowcapMag', label: 'Low-Capacity Mag' },
];
export const ATTACHMENT_SIDE: AttachmentOption[] = [
  { id: '', label: 'None / Default' },
  { id: 'Flashlight', label: 'Flashlight' },
  { id: 'Laser', label: 'Laser Sight' },
  { id: 'Foregrip', label: 'Foregrip' },
  { id: 'Bipod', label: 'Bipod' },
];
export const ATTACHMENT_STOCKS: AttachmentOption[] = [
  { id: '', label: 'Default Stock' },
  { id: 'LightweightStock', label: 'Lightweight Stock' },
  { id: 'HeavyStock', label: 'Heavy Stock' },
  { id: 'NoStock', label: 'No Stock' },
  { id: 'RecoilReducingStock', label: 'Recoil-Reducing Stock' },
];

export const WEAPON_ATTACHMENTS: Record<string, { sight: string[]; barrel: string[]; mag: string[]; side: string[]; stock: string[]; note?: string }> = {
  GunCOM15: { sight: ['IronSights'], barrel: ['StandardBarrel', 'SoundSuppressor'], mag: ['ExtendedMag'], side: ['Flashlight'], stock: [], note: 'Uses exact AttachmentName enum parsing; unrecognised names are logged.' },
  GunCOM18: { sight: ['IronSights', 'DotSight'], barrel: ['StandardBarrel', 'ExtendedBarrel', 'SoundSuppressor'], mag: ['ExtendedMag'], side: ['Laser', 'Flashlight'], stock: [] },
  GunCom45: { sight: ['IronSights'], barrel: [], mag: [], side: [], stock: [], note: 'COM-45 has no workstation attachments.' },
  GunRevolver: { sight: ['IronSights', 'DotSight', 'TelescopicSight'], barrel: ['StandardBarrel', 'ExtendedBarrel', 'ShortBarrel'], mag: ['ExtendedMag', 'LowcapMag'], side: [], stock: ['NoStock', 'HeavyStock'], note: 'Verify exact AttachmentName values in your server build via dnSpy/ILSpy if a slot logs a warning.' },
  GunFSP9: { sight: ['IronSights', 'DotSight', 'HoloSight'], barrel: ['StandardBarrel', 'ExtendedBarrel', 'SoundSuppressor', 'FlashHider'], mag: [], side: ['Laser', 'Flashlight', 'Foregrip'], stock: ['LightweightStock', 'RecoilReducingStock'] },
  GunCrossvec: { sight: ['IronSights', 'DotSight', 'HoloSight', 'NightVisionSight'], barrel: ['StandardBarrel', 'ExtendedBarrel', 'SoundSuppressor', 'FlashHider'], mag: ['DrumMag', 'JHP', 'AP'], side: ['Laser', 'Flashlight', 'Foregrip'], stock: ['LightweightStock', 'RecoilReducingStock'] },
  GunE11SR: { sight: ['IronSights', 'DotSight', 'HoloSight', 'NightVisionSight', 'TelescopicSight', 'AmmoCounter'], barrel: ['StandardBarrel', 'ExtendedBarrel', 'SoundSuppressor', 'MuzzleBrake', 'MuzzleBooster'], mag: ['ExtendedMag', 'DrumMag', 'JHP', 'AP'], side: ['Laser', 'Flashlight', 'Foregrip'], stock: ['LightweightStock', 'HeavyStock', 'RecoilReducingStock', 'NoStock'] },
  GunAK: { sight: ['IronSights', 'DotSight', 'HoloSight', 'NightVisionSight', 'TelescopicSight'], barrel: ['StandardBarrel', 'ExtendedBarrel', 'SoundSuppressor', 'MuzzleBrake', 'MuzzleBooster'], mag: ['DrumMag', 'JHP', 'AP'], side: ['Laser', 'Flashlight', 'Foregrip'], stock: ['LightweightStock', 'HeavyStock', 'NoStock'] },
  GunFRMG0: { sight: ['IronSights', 'DotSight', 'HoloSight', 'NightVisionSight'], barrel: ['StandardBarrel', 'ExtendedBarrel', 'SoundSuppressor', 'MuzzleBrake'], mag: ['DrumMag', 'JHP', 'AP'], side: ['Laser', 'Flashlight', 'Foregrip'], stock: ['HeavyStock'] },
  GunLogicer: { sight: ['IronSights', 'DotSight', 'NightVisionSight'], barrel: ['StandardBarrel', 'ShortBarrel', 'MuzzleBrake', 'MuzzleBooster'], mag: ['DrumMag'], side: ['Laser', 'Flashlight', 'Foregrip'], stock: [] },
  GunShotgun: { sight: ['IronSights', 'HoloSight'], barrel: ['StandardBarrel', 'ExtendedBarrel', 'ShortBarrel'], mag: ['ExtendedMag'], side: ['Laser', 'Flashlight'], stock: ['NoStock'] },
  GunA7: { sight: [], barrel: [], mag: [], side: [], stock: [], note: 'A7 has no workstation attachments.' },
  GunSCP127: { sight: [], barrel: [], mag: [], side: [], stock: [], note: 'SCP-127 has no workstation attachments.' },
};

const ALL_ATT_BY_SLOT: Record<AttachmentSlot, AttachmentOption[]> = {
  sight: ATTACHMENT_SIGHTS,
  barrel: ATTACHMENT_BARRELS,
  mag: ATTACHMENT_MAGS,
  side: ATTACHMENT_SIDE,
  stock: ATTACHMENT_STOCKS,
};
export const ATT_SLOT_KEY: Record<AttachmentSlot, string> = {
  sight: 'attSight', barrel: 'attBarrel', mag: 'attMag', side: 'attSide', stock: 'attStock',
};

export function getWeaponAttachmentOptions(weaponId: string, slot: AttachmentSlot): AttachmentOption[] {
  const full = ALL_ATT_BY_SLOT[slot];
  if (!weaponId || weaponId === 'any') return full;
  const rules = WEAPON_ATTACHMENTS[weaponId];
  if (!rules) return full;
  if (rules[slot].length === 0) return [full[0]];
  return full.filter((o) => o.id === '' || rules[slot].includes(o.id));
}

export function sanitizeWeaponAttachmentPatch(weaponId: string, values: Record<string, string | number | boolean>): Record<string, string> {
  const patch: Record<string, string> = {};
  const rules = WEAPON_ATTACHMENTS[weaponId];
  if (!rules) return patch;
  (Object.keys(ATT_SLOT_KEY) as AttachmentSlot[]).forEach((slot) => {
    const key = ATT_SLOT_KEY[slot];
    const current = String(values[key] || '');
    if (current && !rules[slot].includes(current)) patch[key] = '';
  });
  return patch;
}

// DisplayKit enums matching https://github.com/northwood-studios/LabAPI/wiki/DisplayKit
export const DISPLAYKIT_FONTS: { id: DisplayKitFont; label: string; weight: number; style: string }[] = [
  { id: 'RobotoRegular', label: 'Roboto Regular', weight: 400, style: 'normal' },
  { id: 'RobotoMedium', label: 'Roboto Medium', weight: 500, style: 'normal' },
  { id: 'RobotoBold', label: 'Roboto Bold', weight: 700, style: 'normal' },
  { id: 'RobotoBoldItalic', label: 'Roboto Bold Italic', weight: 700, style: 'italic' },
  { id: 'RobotoLight', label: 'Roboto Light', weight: 300, style: 'normal' },
  { id: 'RobotoThin', label: 'Roboto Thin', weight: 200, style: 'normal' },
  { id: 'RobotoItalic', label: 'Roboto Italic', weight: 400, style: 'italic' },
  { id: 'RobotoMonoRegular', label: 'Roboto Mono Regular', weight: 400, style: 'normal' },
  { id: 'RobotoMonoBold', label: 'Roboto Mono Bold', weight: 700, style: 'normal' },
];

export const DISPLAYKIT_TEXT_ANCHORS: { id: DisplayKitTextAnchor; label: string }[] = [
  { id: 'UpperLeft', label: 'Upper Left' },
  { id: 'UpperCenter', label: 'Upper Center' },
  { id: 'UpperRight', label: 'Upper Right' },
  { id: 'MiddleLeft', label: 'Middle Left' },
  { id: 'MiddleCenter', label: 'Middle Center' },
  { id: 'MiddleRight', label: 'Middle Right' },
  { id: 'LowerLeft', label: 'Lower Left' },
  { id: 'LowerCenter', label: 'Lower Center' },
  { id: 'LowerRight', label: 'Lower Right' },
];

export const DISPLAYKIT_ALIGNS: { id: DisplayKitAlign; label: string; css: string }[] = [
  { id: 'FlexStart', label: 'Align.FlexStart', css: 'flex-start' },
  { id: 'Center', label: 'Align.Center', css: 'center' },
  { id: 'FlexEnd', label: 'Align.FlexEnd', css: 'flex-end' },
  { id: 'Stretch', label: 'Align.Stretch', css: 'stretch' },
];

export const DISPLAYKIT_JUSTIFY: { id: DisplayKitJustify; label: string; css: string }[] = [
  { id: 'FlexStart', label: 'Justify.FlexStart', css: 'flex-start' },
  { id: 'Center', label: 'Justify.Center', css: 'center' },
  { id: 'FlexEnd', label: 'Justify.FlexEnd', css: 'flex-end' },
  { id: 'SpaceBetween', label: 'Justify.SpaceBetween', css: 'space-between' },
  { id: 'SpaceAround', label: 'Justify.SpaceAround', css: 'space-around' },
];

export const DYNAMIC_PLACEHOLDERS = [
  '[player]', '[role]', '[customClass]', '[hp]', '[maxHp]', '[ahp]',
  '[targetPlayer]', '[targetRole]', '[targetCustomRole]',
  '[time]', '[roundTime]', '[online]', '[SCPsLeft]', '[humansLeft]',
  '[specCount]', '[loopItem]', '[loopIndex]', '[loopValue]', '[loopDuration]',
];

export interface ScpSlHudAnchor {
  id: string;
  label: string;
  /** Exact 1920x1080 DisplayKit absolute Position coordinates at 100% UI scale */
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
  width: number;
  height: number;
  color: string;
  /** Whether to draw in the optional HUD Safe-Zone guide overlay */
  showInGuide: boolean;
}

/**
 * Real SCP:SL 14.x/15.0 HUD positions on a 1920x1080 canvas (100% UI scale).
 * Note: clients with custom UI Scale settings in SCP:SL may see slight drift.
 */
export const SCP_SL_HUD_ANCHORS: ScpSlHudAnchor[] = [
  { id: 'hpBar', label: 'HP Bar (Bottom-Left)', bottom: 52, left: 72, width: 296, height: 24, color: '#ef4444', showInGuide: true },
  { id: 'aboveHp', label: 'Above HP / AHP Shield', bottom: 84, left: 72, width: 296, height: 20, color: '#38bdf8', showInGuide: true },
  { id: 'staminaSlot', label: 'Stamina Bar Slot', bottom: 112, left: 72, width: 210, height: 12, color: '#facc15', showInGuide: true },
  { id: 'ammoSlot', label: 'Ammo / Weapon (Bottom-Right)', bottom: 48, right: 40, width: 220, height: 52, color: '#fb923c', showInGuide: true },
  { id: 'topBroadcast', label: 'Top-Center Broadcast Zone', top: 32, left: 720, width: 480, height: 64, color: '#a78bfa', showInGuide: true },
  { id: 'topLeft', label: 'Top-Left Corner Card', top: 24, left: 24, width: 360, height: 100, color: '#64748b', showInGuide: false },
  { id: 'topRight', label: 'Top-Right Corner Card', top: 24, right: 24, width: 320, height: 90, color: '#64748b', showInGuide: false },
  { id: 'belowCrosshair', label: 'Below Crosshair (Center)', top: 586, left: 760, width: 400, height: 40, color: '#22c55e', showInGuide: true },
];

export const KEYBIND_KEYS: { id: string; label: string }[] = [
  { id: 'K', label: 'K' }, { id: 'F', label: 'F' }, { id: 'G', label: 'G' },
  { id: 'H', label: 'H' }, { id: 'J', label: 'J' }, { id: 'L', label: 'L' },
  { id: 'B', label: 'B' }, { id: 'N', label: 'N' }, { id: 'M', label: 'M' },
  { id: 'P', label: 'P' }, { id: 'U', label: 'U' }, { id: 'X', label: 'X' },
  { id: 'Z', label: 'Z' }, { id: 'Y', label: 'Y' }, { id: 'O', label: 'O' },
  { id: 'V', label: 'V' }, { id: 'C', label: 'C' }, { id: 'I', label: 'I' },
  { id: 'Alpha1', label: '1' }, { id: 'Alpha2', label: '2' }, { id: 'Alpha3', label: '3' },
  { id: 'Alpha4', label: '4' }, { id: 'Alpha5', label: '5' },
  { id: 'F1', label: 'F1' }, { id: 'F2', label: 'F2' }, { id: 'F3', label: 'F3' },
  { id: 'F4', label: 'F4' }, { id: 'F5', label: 'F5' }, { id: 'F6', label: 'F6' },
  { id: 'F7', label: 'F7' }, { id: 'F8', label: 'F8' }, { id: 'F9', label: 'F9' },
  { id: 'None', label: 'None (Player picks key)' },
];

export const PLAYER_EVENTS = [
  { id: 'join', label: 'Joins' },
  { id: 'leave', label: 'Leaves' },
  { id: 'spawn', label: 'Spawns' },
  { id: 'death', label: 'Dies' },
  { id: 'hurt', label: 'Takes Damage' },
  { id: 'escaped', label: 'Escapes' },
  { id: 'spectate', label: 'Spectates / Changes Target' },
  { id: 'customRoleAssigned', label: 'Assigned Custom Role' },
  { id: 'customRoleDeath', label: 'Dies as Custom Role' },
  { id: 'customRoleEscaped', label: 'Escapes as Custom Role' },
];

export const ROUND_EVENTS = [
  { id: 'start', label: 'Starts' },
  { id: 'end', label: 'Ends' },
  { id: 'waiting', label: 'Waiting for Players' },
];

export const FACILITY_EVENTS = [
  { id: 'warheadStarted', label: 'Warhead Starts' },
  { id: 'warheadStopped', label: 'Warhead Stops' },
  { id: 'warheadDetonated', label: 'Warhead Detonates' },
  { id: 'deconStarted', label: 'LCZ Decontamination Starts' },
  { id: 'generatorActivated', label: 'Generator Activates' },
  { id: 'waveRespawning', label: 'Spawn Wave Respawning' },
  { id: 'waveRespawned', label: 'Spawn Wave Respawned' },
];

export const ITEM_EVENTS = [
  { id: 'pickedUp', label: 'Picked Up' },
  { id: 'dropped', label: 'Dropped' },
  { id: 'equipped', label: 'Equipped' },
  { id: 'used', label: 'Used' },
  { id: 'fired', label: 'Fired (Weapon)' },
  { id: 'hit', label: 'Hit Player (Weapon)' },
];

export const SPECIAL_ITEM_EVENTS = [
  { id: 'charged', label: 'Charged' },
  { id: 'fired', label: 'Fired' },
  { id: 'hit', label: 'Hit' },
  { id: 'used', label: 'Used' },
];

export const FOR_EACH_SOURCES = [
  { id: 'playerEffects', label: "Player's active status effects" },
  { id: 'playerItems', label: "Player's inventory items" },
  { id: 'allPlayers', label: 'All online players' },
  { id: 'scpPlayers', label: 'All alive SCPs' },
  { id: 'humanPlayers', label: 'All alive humans' },
  { id: 'foundationPlayers', label: 'All Foundation Forces (MTF / Guard)' },
  { id: 'chaosPlayers', label: 'All Chaos Insurgency' },
  { id: 'classDPlayers', label: 'All Class-D' },
  { id: 'scientistPlayers', label: 'All Scientists' },
  { id: 'spectators', label: 'All spectators' },
  { id: 'customClassPlayers', label: 'Players of custom class' },
  { id: 'playerGroup', label: 'Players in group' },
  { id: 'rooms', label: 'Facility rooms (Room.List)' },
  { id: 'doors', label: 'Facility doors (Door.List)' },
  { id: 'pickups', label: 'Dropped pickups (Pickup.List)' },
];

export const FOR_EACH_TOKEN_DOCS: Record<string, string> = {
  playerEffects: '[loopItem] = Effect name · [loopValue] = Intensity · [loopDuration] = Duration (s)',
  playerItems: '[loopItem] = ItemType · [loopValue] = Serial · [loopDuration] = Custom ID (or empty)',
  allPlayers: '[loopItem] = Nickname · [loopValue] = HP · [loopDuration] = Role',
  scpPlayers: '[loopItem] = Nickname · [loopValue] = HP · [loopDuration] = Role',
  humanPlayers: '[loopItem] = Nickname · [loopValue] = HP · [loopDuration] = Role',
  foundationPlayers: '[loopItem] = Nickname · [loopValue] = HP · [loopDuration] = Role',
  chaosPlayers: '[loopItem] = Nickname · [loopValue] = HP · [loopDuration] = Role',
  classDPlayers: '[loopItem] = Nickname · [loopValue] = HP · [loopDuration] = Role',
  scientistPlayers: '[loopItem] = Nickname · [loopValue] = HP · [loopDuration] = Role',
  spectators: '[loopItem] = Nickname · [loopValue] = PlayerId · [loopDuration] = Role',
  customClassPlayers: '[loopItem] = Nickname · [loopValue] = HP · [loopDuration] = Custom Class ID',
  playerGroup: '[loopItem] = Nickname · [loopValue] = HP · [loopDuration] = Role',
  rooms: '[loopItem] = RoomName · [loopValue] = Zone · [loopDuration] = GameObject name',
  doors: '[loopItem] = Door name · [loopValue] = Zone · [loopDuration] = IsOpened (True/False)',
  pickups: '[loopItem] = ItemType · [loopValue] = Serial · [loopDuration] = Custom ID (or empty)',
};

export const KEYCARD_CIRCLE_OPTIONS = [
  { id: '0', label: '0' }, { id: '1', label: '1' }, { id: '2', label: '2' }, { id: '3', label: '3' },
];
export const KEYCARD_LEVELS = [
  { id: '0', label: '0 (None)' }, { id: '1', label: '1 (Tier 1)' }, { id: '2', label: '2 (Tier 2)' }, { id: '3', label: '3 (Max / O5)' },
];

export const STAT_TYPES = [
  { id: 'health', label: 'Health' },
  { id: 'ahp', label: 'AHP' },
  { id: 'hume', label: 'Hume Shield' },
  { id: 'maxHealth', label: 'Max Health' },
  { id: 'stamina', label: 'Stamina (0-1)' },
];

export const STAT_OPS = [
  { id: 'set', label: 'Set' },
  { id: 'add', label: 'Add' },
  { id: 'remove', label: 'Subtract' },
];

export const PLAYER_FLAGS = [
  { id: 'IsGodModeEnabled', label: 'God Mode' },
  { id: 'IsBypassEnabled', label: 'Bypass Mode' },
  { id: 'IsNoclipEnabled', label: 'Noclip' },
  { id: 'IsMuted', label: 'Voice Muted' },
  { id: 'IsIntercomMuted', label: 'Intercom Muted' },
  { id: 'IsDisarmed', label: 'Disarmed / Cuffed' },
  { id: 'IsSpawnProtected', label: 'Spawn Protected' },
];

export const CONDITION_FLAGS = [
  ...PLAYER_FLAGS,
  { id: 'IsAlive', label: 'Is Alive' },
  { id: 'IsSCP', label: 'Is SCP' },
  { id: 'IsHuman', label: 'Is Human' },
];

export const TELEPORT_DESTINATIONS = [
  // Surface & Spawns
  { id: 'Tower', label: 'Admin Tower (Tutorial Spawn)' },
  { id: 'Surface', label: 'Surface Zone (General)' },
  { id: 'GateAElevator', label: 'Gate A Elevator (Surface)' },
  { id: 'GateBElevator', label: 'Gate B Elevator (Surface)' },
  { id: 'NtfSpawn', label: 'MTF / NTF Spawn (Helipad)' },
  { id: 'ChaosSpawn', label: 'Chaos Insurgency Spawn' },
  { id: 'EscapeArea', label: 'Surface Escape Area' },
  // Light Containment (LCZ)
  { id: 'LCZ', label: 'LCZ — Zone Spawn / General' },
  { id: 'Lcz914', label: 'LCZ — SCP-914' },
  { id: 'LczClassDSpawn', label: 'LCZ — Class-D Cells' },
  { id: 'LczArmory', label: 'LCZ — Armory' },
  { id: 'LczAirlock', label: 'LCZ — Airlock' },
  { id: 'LczTCross', label: 'LCZ — T-Intersection' },
  { id: 'LczPlants', label: 'LCZ — Greenhouse (Plants)' },
  { id: 'LczToilets', label: 'LCZ — Restrooms (WC)' },
  { id: 'LczChkpA', label: 'LCZ — Checkpoint A' },
  { id: 'LczChkpB', label: 'LCZ — Checkpoint B' },
  { id: 'Lcz173', label: 'LCZ — SCP-173 Chamber' },
  // Heavy Containment (HCZ)
  { id: 'HCZ', label: 'HCZ — Zone General' },
  { id: 'Hcz049', label: 'HCZ — SCP-049 / 173 Elevator' },
  { id: 'Hcz079', label: 'HCZ — SCP-079 Containment' },
  { id: 'Hcz096', label: 'HCZ — SCP-096 Chamber' },
  { id: 'Hcz106', label: 'HCZ — SCP-106 Containment' },
  { id: 'Hcz939', label: 'HCZ — SCP-939 Chamber' },
  { id: 'HczArmory', label: 'HCZ — Armory' },
  { id: 'HczMicroHID', label: 'HCZ — MicroHID Armory' },
  { id: 'HczNuke', label: 'HCZ — Alpha Warhead Silo' },
  { id: 'HczServers', label: 'HCZ — Server Room' },
  { id: 'HczTesla', label: 'HCZ — Tesla Gate' },
  { id: 'HczChkpA', label: 'HCZ — Checkpoint A (EZ)' },
  { id: 'HczChkpB', label: 'HCZ — Checkpoint B (EZ)' },
  // Entrance Zone (EZ)
  { id: 'EZ', label: 'EZ — Zone General' },
  { id: 'EzGateA', label: 'EZ — Gate A' },
  { id: 'EzGateB', label: 'EZ — Gate B' },
  { id: 'EzIntercom', label: 'EZ — Intercom' },
  { id: 'EzRedroom', label: 'EZ — Collapsed Tunnel / Redroom' },
  { id: 'EzShelter', label: 'EZ — Evacuation Shelter' },
  // Special
  { id: 'Pocket', label: 'Pocket Dimension' },
  { id: 'Coords', label: 'Exact X, Y, Z Coordinates' },
];

export const FACILITY_ZONES = [
  { id: 'All', label: 'Entire Facility' },
  { id: 'LightContainment', label: 'Light Containment (LCZ)' },
  { id: 'HeavyContainment', label: 'Heavy Containment (HCZ)' },
  { id: 'Entrance', label: 'Entrance Zone (EZ)' },
  { id: 'Surface', label: 'Surface Zone' },
];

export const WARHEAD_ACTIONS = [
  { id: 'start', label: 'Start Countdown' },
  { id: 'stop', label: 'Cancel / Stop' },
  { id: 'detonate', label: 'Instant Detonate' },
  { id: 'lock', label: 'Lock Lever / Button' },
  { id: 'unlock', label: 'Unlock Lever / Button' },
  { id: 'setTime', label: 'Set Time Remaining (s)' },
];

export const LIGHT_ACTIONS = [
  { id: 'off', label: 'Blackout / Turn Off' },
  { id: 'color', label: 'Set Custom Color' },
  { id: 'reset', label: 'Reset to Normal' },
];

export const DOOR_ACTIONS = [
  { id: 'openAll', label: 'Open All Doors' },
  { id: 'closeAll', label: 'Close All Doors' },
  { id: 'lockAll', label: 'Lock All Doors' },
  { id: 'unlockAll', label: 'Unlock All Doors' },
  { id: 'destroyAll', label: 'Destroy Breakable Doors' },
];

export const DECON_ACTIONS = [
  { id: 'start', label: 'Force Start Now' },
  { id: 'disable', label: 'Disable Decontamination' },
  { id: 'enable', label: 'Enable Decontamination' },
];

export const CLEANUP_TYPES = [
  { id: 'all', label: 'Everything (Corpses + Items + Decals)' },
  { id: 'lowTier', label: 'Low-Tier Items (from Settings)' },
  { id: 'items', label: 'All Dropped Items' },
  { id: 'ragdolls', label: 'Corpses / Ragdolls' },
  { id: 'gunDecals', label: 'Gun Decals (Bullet Holes)' },
  { id: 'bloodDecals', label: 'Blood Decals' },
  { id: 'decals', label: 'All Decals (Gun + Blood)' },
];

export const COMMAND_PERMISSIONS = [
  { id: '', label: 'None (Anyone)' },
  { id: 'RoundEvents', label: 'RoundEvents' },
  { id: 'ForceclassSelf', label: 'ForceclassSelf' },
  { id: 'ForceclassToSpectator', label: 'ForceclassToSpectator' },
  { id: 'ForceclassWithoutRestrictions', label: 'ForceclassWithoutRestrictions' },
  { id: 'GivingItems', label: 'GivingItems' },
  { id: 'PlayersManagement', label: 'PlayersManagement' },
  { id: 'FacilityManagement', label: 'FacilityManagement' },
  { id: 'ServerConsoleCommands', label: 'ServerConsoleCommands' },
  { id: 'KickingAndShortTermBanning', label: 'KickingAndShortTermBanning' },
  { id: 'BanningUpToDay', label: 'BanningUpToDay' },
  { id: 'LongTermBanning', label: 'LongTermBanning' },
  { id: 'AdminChat', label: 'AdminChat' },
  { id: 'Effects', label: 'Effects' },
  { id: 'FriendlyFireDetector', label: 'FriendlyFireDetector' },
  { id: 'Noclip', label: 'Noclip' },
];

export const WAVE_TYPES = [
  { id: 'foundation', label: 'Foundation (MTF)' },
  { id: 'foundationMini', label: 'Foundation Mini' },
  { id: 'chaos', label: 'Chaos Insurgency' },
  { id: 'chaosMini', label: 'Chaos Mini' },
];

export const WAVE_MODES = [
  { id: 'animation', label: 'With Animation & Spawn' },
  { id: 'animationOnly', label: 'Animation Only (No Spawn)' },
  { id: 'instant', label: 'Instant Spawn' },
];

export const WAVE_FILTERS = [
  { id: 'any', label: 'Any wave' },
  { id: 'anyFoundation', label: 'Any MTF wave (Primary or Mini)' },
  { id: 'foundation', label: 'MTF Primary wave only' },
  { id: 'foundationMini', label: 'MTF Mini wave only' },
  { id: 'anyChaos', label: 'Any Chaos wave (Primary or Mini)' },
  { id: 'chaos', label: 'Chaos Primary wave only' },
  { id: 'chaosMini', label: 'Chaos Mini wave only' },
];

export const FF_SCOPES = [
  { id: 'any', label: 'Anyone' },
  { id: 'team', label: 'Team' },
  { id: 'role', label: 'Role / Class' },
  { id: 'customClass', label: 'Custom Role' },
  { id: 'player', label: 'Event Player' },
];

export const FF_TEAMS = [
  { id: 'FoundationForces', label: 'Foundation Forces (MTF/Guard)' },
  { id: 'ChaosInsurgency', label: 'Chaos Insurgency' },
  { id: 'Scientists', label: 'Scientists' },
  { id: 'ClassD', label: 'Class-D' },
  { id: 'SCPs', label: 'SCPs' },
  { id: 'Tutorial', label: 'Tutorial / Other Alive' },
];

export const FF_MODES = [
  { id: 'deny', label: "can't shoot" },
  { id: 'allow', label: 'can shoot' },
  { id: 'multiplier', label: 'can shoot at × dmg' },
];

export const TAG_FIELDS = [
  { id: 'CustomInfo', label: 'CustomInfo (above head)' },
  { id: 'DisplayNickname', label: 'Display Nickname' },
  { id: 'RankName', label: 'Server Badge / Rank Text' },
  { id: 'RankColor', label: 'Server Badge Color' },
];

export const COMPARE_OPS: CompareOp[] = ['>', '==', '<', '!=', '>=', '<='];

export const OPERAND_SOURCES: { id: OperandSource; label: string }[] = [
  { id: 'literal', label: 'Number' },
  { id: 'variable', label: 'Variable' },
  { id: 'scpsLeft', label: 'SCPs Left' },
  { id: 'humansLeft', label: 'Humans Left' },
  { id: 'onlinePlayers', label: 'Online Players' },
  { id: 'spectatorsCount', label: 'Spectators' },
  { id: 'roundMinutes', label: 'Round Minutes' },
  { id: 'waveTokensMtf', label: 'MTF Mini Wave Tokens' },
  { id: 'waveTokensChaos', label: 'Chaos Mini Wave Tokens' },
  { id: 'waveInfluenceMtf', label: 'MTF Wave Influence' },
  { id: 'waveInfluenceChaos', label: 'Chaos Wave Influence' },
  { id: 'waveTimerMtf', label: 'MTF Spawn Timer (s)' },
  { id: 'waveTimerChaos', label: 'Chaos Spawn Timer (s)' },
  { id: 'playerGroupCount', label: 'Player Group Size' },
  { id: 'playerHealth', label: 'Player Health' },
  { id: 'playerAhp', label: 'Player AHP' },
  { id: 'playerHume', label: 'Player Hume' },
  { id: 'playerMaxHealth', label: 'Player Max HP' },
  { id: 'playerStamina', label: 'Player Stamina (0-1)' },
  { id: 'random100', label: 'Random (0-100)' },
];

export function getItemKind(itemId: string): ItemKind {
  return ITEM_CATALOG.find((i) => i.id === itemId)?.kind ?? 'standard';
}

let idCounter = 1;
export function nextId(prefix = 'blk'): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

const defaultFirearmValues = () => ({
  ammo: 15,
  maxMagAmmo: 0,
  reserveAmmo: 30,
  damageMult: 1,
  infiniteAmmo: false,
  attMode: 'keep',
  attCode: '',
  attSight: '',
  attBarrel: '',
  attMag: '',
  attSide: '',
  attStock: '',
});

const defaultKeycardValues = () => ({
  cardName: 'Site-02 Access',
  overlayLabel: 'SITE-02',
  holderName: 'PERSONNEL',
  serialNumber: '0420',
  cardColor: '#3b82f6',
  labelColor: '#f8fafc',
  permColor: '#fde047',
  circleIndex: '1',
  containment: '2',
  armory: '2',
  admin: '1',
});

const defaultJailbirdValues = () => ({
  disableCharge: false,
  infiniteDurability: false,
  chargesUsed: 0,
});

export function defaultDisplayKitCanvas(): DisplayKitCanvasConfig {
  return {
    bgColor: '#000000',
    bgOpacity: 80,
    alignItems: 'Center',
    justifyContent: 'Center',
    sortOrder: 0,
  };
}

export function createDisplayKitElement(text = 'Welcome to the Server!', parentId = ''): DisplayKitElement {
  return {
    id: nextId('dkt'),
    name: 'Text Element',
    kind: 'text',
    enabled: true,
    parentId,
    text,
    font: 'RobotoBold',
    fontSize: 48,
    color: '#ffffff',
    align: 'MiddleCenter',
    textWrap: true,
    textOutlineWidth: 0,
    textOutlineColor: '#000000',
    bgColor: '#000000',
    bgOpacity: 0,
    borderColor: '#38bdf8',
    borderWidth: 0,
    borderRadius: 0,
    width: 0,
    height: 0,
    padding: 0,
    rotation: 0,
    positionMode: 'flow',
    marginTop: 0,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
  };
}

export function createDisplayKitFrame(name = 'Frame', parentId = ''): DisplayKitElement {
  return {
    id: nextId('dkf'),
    name,
    kind: 'frame',
    enabled: true,
    parentId,
    flexDirection: 'Column',
    text: '',
    font: 'RobotoRegular',
    fontSize: 24,
    color: '#ffffff',
    align: 'MiddleCenter',
    textWrap: true,
    textOutlineWidth: 0,
    textOutlineColor: '#000000',
    bgColor: '#0f172a',
    bgOpacity: 85,
    borderColor: '#38bdf8',
    borderWidth: 2,
    borderRadius: 6,
    width: 420,
    height: 140,
    padding: 16,
    rotation: 0,
    positionMode: 'flow',
    marginTop: 8,
    marginBottom: 8,
    marginLeft: 0,
    marginRight: 0,
  };
}

export const PALETTE_ITEMS: PaletteItemDef[] = [
  // START (6)
  {
    type: 'evPlayerLifecycle',
    category: 'start',
    title: 'Player Event',
    summary: 'Joins, leaves, spawns, dies, hurt, escapes, spectates, or custom role events',
    isHat: true,
    defaults: () => ({ event: 'join', customRoleId: '' }),
  },
  {
    type: 'evRoundLifecycle',
    category: 'start',
    title: 'Round Event',
    summary: 'Waiting for players, round start, or round end',
    isHat: true,
    defaults: () => ({ event: 'start' }),
  },
  {
    type: 'evFacilityEvent',
    category: 'start',
    title: 'Facility & Wave Event',
    summary: 'Warhead start/stop/detonate, decontamination, generator activated, or spawn wave respawning/respawned',
    isHat: true,
    defaults: () => ({ event: 'warheadStarted', waveFilter: 'any', cancelWave: false }),
  },
  {
    type: 'evItemClass',
    category: 'start',
    title: 'Item Event',
    summary: 'Item or custom item ID picked up, dropped, equipped, used, fired, or hit player',
    isHat: true,
    defaults: () => ({ matchMode: 'item', item: 'Medkit', customId: '', action: 'used' }),
  },
  {
    type: 'evCustomFirearmHit',
    category: 'start',
    title: 'When Shot by Custom Firearm',
    summary: 'Intercept a player being shot by a custom firearm before damage applies (cancel, multiply, or set damage, plus apply effects)',
    isHat: true,
    defaults: () => ({ customId: 'poison_e11', damageMode: 'keep', damageValue: 1 }),
  },
  {
    type: 'evSpecialItem',
    category: 'start',
    title: 'Special Item Event',
    summary: 'MicroHID, Jailbird, SCP-127, etc. charged, fired, hit, or used',
    isHat: true,
    defaults: () => ({ item: 'MicroHID', action: 'fired' }),
  },
  {
    type: 'evCommand',
    category: 'start',
    title: 'Command Trigger',
    summary: 'Run blocks when a player or admin executes a console or RA command',
    isHat: true,
    defaults: () => ({
      commandName: 'testkit',
      reply: 'Command ran!',
      allowRemoteAdmin: true,
      allowClientConsole: true,
      allowServerConsole: true,
      permission: '',
    }),
  },
  {
    type: 'evKeybind',
    category: 'start',
    title: 'Key Press Trigger',
    summary: '⚠ SCP:SL 15.0 caveat: Server-Specific keybind UI is greyed out, so players cannot bind keys in-game',
    isHat: true,
    defaults: () => ({
      settingId: 101,
      label: 'Plugin Action',
      keyCode: 'K',
      preventInGui: true,
      allowSpectators: false,
      hint: '',
    }),
  },

  // UI / DISPLAYKIT (2)
  {
    type: 'actBroadcast',
    category: 'ui',
    title: 'Broadcast',
    summary: 'Send top broadcast, bottom hint, or client console message (with inline Advanced IF/ELSE editor)',
    defaults: () => ({
      style: 'big',
      message: 'Welcome, [player]!',
      duration: 5,
      target: 'eventPlayer',
    }),
  },
  {
    type: 'actDisplayKit',
    category: 'ui',
    title: 'DisplayKit',
    summary: 'Real LabAPI DisplayKit canvas (DisplayCanvas.Create, AddText, Align, Spawn/Edit/Hide)',
    hasDisplayKit: true,
    defaults: () => ({
      canvasName: 'welcome_canvas',
      action: 'show',
      target: 'wholeServer',
      duration: 0,
    }),
  },

  // ITEMS (5)
  {
    type: 'actGiveItem',
    category: 'items',
    title: 'Give Item',
    summary: 'Give weapons, armor, meds, Jailbird, or keycards with full firearm/charge options',
    defaults: () => ({
      target: 'eventPlayer',
      item: 'GunCOM18',
      ...defaultFirearmValues(),
      charge: 100,
      ...defaultKeycardValues(),
      ...defaultJailbirdValues(),
    }),
  },
  {
    type: 'actClearInventory',
    category: 'items',
    title: 'Clear Inventory',
    summary: 'Remove all items (and optionally reserve ammo) from target',
    defaults: () => ({ target: 'eventPlayer', clearAmmo: true }),
  },
  {
    type: 'actRemoveItem',
    category: 'items',
    title: 'Remove Item Type',
    summary: 'Remove matching ItemType(s) from the target inventory',
    defaults: () => ({ target: 'eventPlayer', item: 'Coin', removeAll: false }),
  },
  {
    type: 'actDetain',
    category: 'items',
    title: 'Detain',
    summary: 'Detain (cuff) or undetain (uncuff) target players',
    defaults: () => ({ target: 'eventPlayer', mode: 'detain' }),
  },
  {
    type: 'actAmmo',
    category: 'items',
    title: 'Ammo',
    summary: 'Set, add, or remove reserve ammo (9mm, 5.56, 7.62, 12ga, .44)',
    defaults: () => ({ target: 'eventPlayer', mode: 'add', ammoType: 'Ammo9x19', amount: 60 }),
  },

  // CUSTOM ITEMS (2)
  {
    type: 'actGiveCustomItem',
    category: 'customItems',
    title: 'Give Custom Item',
    summary: 'Give a tracked custom item ID or native custom keycard (ckeycard) with optional glow',
    defaults: () => ({
      target: 'eventPlayer',
      mode: 'item',
      customId: 'custom_item',
      item: 'GunCOM18',
      baseItem: 'KeycardCustomSite02',
      ...defaultFirearmValues(),
      charge: 100,
      ...defaultKeycardValues(),
      ...defaultJailbirdValues(),
      glowEnabled: true,
      glowColor: '#38bdf8',
      glowIntensity: 3,
      glowMode: 'event',
      glowRefreshRate: 3,
    }),
  },
  {
    type: 'actSetItemGlow',
    category: 'customItems',
    title: 'Set Custom Item Glow',
    summary: 'Toggle or style the dropped pickup outline glow for a custom item ID (applies only when needed or on per-pickup interval)',
    defaults: () => ({
      customId: 'custom_item',
      enabled: true,
      glowColor: '#38bdf8',
      glowIntensity: 2.5,
      glowMode: 'event',
      glowRefreshRate: 3,
    }),
  },

  // CUSTOM ROLES (2)
  {
    type: 'actAssignCustomClass',
    category: 'customRoles',
    title: 'Assign Custom Role',
    summary: 'Assign a tracked custom role with base role, spawn destination, loadout, and auto-clear rules',
    defaults: () => ({
      target: 'eventPlayer',
      classId: 'o5_agent',
      displayName: 'O5 Agent',
      role: 'FacilityGuard',
      dontRespawn: false,
      spawnDest: 'keep',
      clearInventory: true,
      clearAmmo: true,
      invTemplate: 'o5Agent',
      clearOnDeath: true,
      clearOnRoleChange: true,
    }),
  },
  {
    type: 'actClearCustomClass',
    category: 'customRoles',
    title: 'Remove Custom Role',
    summary: 'Clear custom role tracking and optional CustomInfo from target',
    defaults: () => ({ target: 'eventPlayer', clearInfo: true }),
  },

  // PLAYERS (11)
  {
    type: 'actChangeRole',
    category: 'players',
    title: 'Change Class',
    summary: 'Force target player into any human, SCP, or spectator role',
    defaults: () => ({ target: 'eventPlayer', role: 'NtfCaptain' }),
  },
  {
    type: 'actModifyStat',
    category: 'players',
    title: 'Modify Stat',
    summary: 'Set, add, or subtract Health, AHP, Hume, Max HP, or Stamina (Health add/subtract uses Heal/Damage)',
    defaults: () => ({
      op: 'set',
      stat: 'health',
      amount: 100,
      reason: 'Damaged by plugin',
      target: 'eventPlayer',
    }),
  },
  {
    type: 'actKill',
    category: 'players',
    title: 'Kill',
    summary: 'Kill target players with a custom death reason',
    defaults: () => ({ target: 'eventPlayer', reason: 'Eliminated by server event' }),
  },
  {
    type: 'actModifyEffect',
    category: 'players',
    title: 'Modify Status Effect',
    summary: 'Add, remove, or clear CustomPlayerEffects status effects on target players',
    defaults: () => ({
      action: 'add',
      effect: 'MovementBoost',
      intensity: 20,
      duration: 10,
      target: 'eventPlayer',
    }),
  },
  {
    type: 'actPlayerFlag',
    category: 'players',
    title: 'Player Flag',
    summary: 'Toggle God Mode, Bypass, Noclip, Mute, Disarm, or Spawn Protection',
    defaults: () => ({ flag: 'IsGodModeEnabled', state: 'enable', target: 'eventPlayer' }),
  },
  {
    type: 'actTeleport',
    category: 'players',
    title: 'Teleport Player',
    summary: 'Send players to Admin Tower, Surface, Pocket, Zone, or XYZ coordinates',
    defaults: () => ({ dest: 'Tower', x: 0, y: 1000, z: 0, target: 'eventPlayer' }),
  },
  {
    type: 'actSetScale',
    category: 'players',
    title: 'Set Player Scale',
    summary: 'Resize player model along X, Y, Z axes',
    defaults: () => ({ x: 1, y: 1, z: 1, target: 'eventPlayer' }),
  },
  {
    type: 'actSetTag',
    category: 'players',
    title: 'Set Tag / Badge',
    summary: 'Set CustomInfo, DisplayNickname, or Server Rank badge text/color',
    defaults: () => ({ field: 'CustomInfo', text: 'VIP Tester', badgeColor: 'gold', target: 'eventPlayer' }),
  },
  {
    type: 'actFriendlyFireRule',
    category: 'players',
    title: 'Friendly Fire Rule',
    summary: 'Set who can, cannot, or deals scaled damage against a team, role, custom role, or player',
    defaults: () => ({
      attackerScope: 'team',
      attackerValue: 'FoundationForces',
      mode: 'deny',
      damageMult: 0.5,
      victimScope: 'team',
      victimValue: 'FoundationForces',
    }),
  },
  {
    type: 'actMute',
    category: 'players',
    title: 'Mute / Unmute',
    summary: 'Mute or unmute voice chat, intercom, or both for target players',
    defaults: () => ({ mode: 'mute', scope: 'voice', target: 'eventPlayer' }),
  },
  {
    type: 'actKickBan',
    category: 'players',
    title: 'Kick / Ban',
    summary: 'Kick or temporarily ban target players with a reason',
    defaults: () => ({ action: 'kick', minutes: 10, reason: 'Removed by plugin', target: 'eventPlayer' }),
  },
  {
    type: 'actSpawnDummy',
    category: 'players',
    title: 'Spawn Dummy',
    summary: 'Spawn one or more NPC dummy players at a target player, zone, or XYZ coordinates',
    defaults: () => ({
      dummyName: 'Dummy',
      role: 'ClassD',
      dest: 'eventPlayer',
      x: 0,
      y: 1000,
      z: 0,
      count: 1,
    }),
  },

  // WORLD (9)
  {
    type: 'actSpawnWave',
    category: 'world',
    title: 'Spawn Wave',
    summary: 'Spawn Foundation or Chaos full/mini wave, or play wave animation only',
    defaults: () => ({ waveType: 'foundation', mode: 'animation' }),
  },
  {
    type: 'actWaveInfo',
    category: 'world',
    title: 'Spawn Wave Information',
    summary: 'Read or modify mini-wave tokens, primary wave influence, or wave countdown timer',
    defaults: () => ({ faction: 'foundation', metric: 'influence', op: 'read', amount: 1, targetVar: 'waveInfo' }),
  },
  {
    type: 'actWarhead',
    category: 'world',
    title: 'Alpha Warhead',
    summary: 'Start, stop, detonate, lock/unlock, or set countdown seconds',
    defaults: () => ({ action: 'start', seconds: 90 }),
  },
  {
    type: 'actDecontamination',
    category: 'world',
    title: 'Decontamination',
    summary: 'Force start, disable, or enable LCZ decontamination',
    defaults: () => ({ action: 'disable' }),
  },
  {
    type: 'actCleanup',
    category: 'world',
    title: 'Cleanup Ground',
    summary: 'Delete low-tier items (Settings), corpses, items, gun decals, or blood decals with optional max amount',
    defaults: () => ({ cleanupType: 'all', amount: 0 }),
  },
  {
    type: 'actCassie',
    category: 'world',
    title: 'CASSIE',
    summary: 'Play voice announcement with pitch, yield pause, stutter/glitch tags, and custom subtitles',
    defaults: () => ({
      message: 'ATTENTION ALL PERSONNEL . [SCPsLeft] SCP SUBJECTS REMAIN',
      noisy: true,
      subtitles: true,
      subtitleMode: 'auto',
      customSubtitle: '',
      pitch: 1,
      yieldSeconds: 0,
    }),
  },
  {
    type: 'actClearCassie',
    category: 'world',
    title: 'Clear CASSIE',
    summary: 'Immediately stop and clear any queued CASSIE announcements',
    defaults: () => ({}),
  },
  {
    type: 'actLights',
    category: 'world',
    title: 'Lights',
    summary: 'Blackout, custom hex color, or reset facility lights by zone',
    defaults: () => ({ action: 'color', zone: 'All', color: '#3b82f6', duration: 10 }),
  },
  {
    type: 'actDoors',
    category: 'world',
    title: 'Door Control',
    summary: 'Open, close, lock, unlock, or destroy doors in a zone',
    defaults: () => ({ action: 'openAll', zone: 'All' }),
  },

  // LOGIC (unified If / Else If / Else + Random Chance + Loops + Wait; legacy If variants kept hidden for backwards compatibility)
  {
    type: 'ctlIf',
    category: 'logic',
    title: 'If / Else If / Else',
    summary: 'Unified condition block with NOT, AND/OR compound checks, unlimited Else If branches & optional Else',
    hasElseIfs: true,
    hasElse: true,
    defaults: () => ({
      condMode: 'compare',
      negate: false,
      leftType: 'scpsLeft',
      leftValue: 'score',
      op: '>',
      rightType: 'literal',
      rightValue: '0',
      role: 'ClassD',
      team: 'FoundationForces',
      customClassId: 'o5_agent',
      item: 'KeycardO5',
      customItemId: 'custom_item',
      flag: 'IsHuman',
      effect: 'MovementBoost',
      groupName: 'temp1',
      secondJoin: 'none',
      secondCondMode: 'compare',
      secondNegate: false,
      secondLeftType: 'humansLeft',
      secondLeftValue: 'score',
      secondOp: '>',
      secondRightType: 'literal',
      secondRightValue: '0',
      secondRole: 'Scientist',
      secondTeam: 'Scientists',
      secondCustomClassId: 'o5_agent',
      secondItem: 'Medkit',
      secondCustomItemId: 'custom_item',
      secondFlag: 'IsAlive',
      secondEffect: 'MovementBoost',
      secondGroupName: 'temp1',
      useElse: false,
    }),
  },
  {
    type: 'ctlIfElseChain',
    category: 'logic',
    title: 'If / Else If / Else (Legacy)',
    summary: 'Legacy chain migrated automatically into the unified If block',
    hasElseIfs: true,
    hasElse: true,
    hidden: true,
    defaults: () => ({
      leftType: 'variable',
      leftValue: 'score',
      op: '>',
      rightType: 'literal',
      rightValue: '10',
      useElse: true,
    }),
  },
  {
    type: 'ctlIfRole',
    category: 'logic',
    title: 'If Player Role (Legacy)',
    summary: 'Legacy block migrated automatically into the unified If block',
    requiresPlayer: true,
    hasElse: true,
    hidden: true,
    defaults: () => ({ role: 'ClassD', useElse: false }),
  },
  {
    type: 'ctlIfFlag',
    category: 'logic',
    title: 'If Player Flag / State (Legacy)',
    summary: 'Legacy block migrated automatically into the unified If block',
    requiresPlayer: true,
    hasElse: true,
    hidden: true,
    defaults: () => ({ flag: 'IsHuman', useElse: false }),
  },
  {
    type: 'ctlIfItemHeld',
    category: 'logic',
    title: 'If Holding Item (Legacy)',
    summary: 'Legacy block migrated automatically into the unified If block',
    requiresPlayer: true,
    hasElse: true,
    hidden: true,
    defaults: () => ({ matchMode: 'item', item: 'KeycardO5', customId: '', useElse: false }),
  },
  {
    type: 'ctlIfEffectActive',
    category: 'logic',
    title: 'If Effect Active (Legacy)',
    summary: 'Legacy block migrated automatically into the unified If block',
    requiresPlayer: true,
    hasElse: true,
    hidden: true,
    defaults: () => ({ effect: 'MovementBoost', useElse: false }),
  },
  {
    type: 'ctlRandomChance',
    category: 'logic',
    title: 'Random Chance %',
    summary: 'Run nested blocks when roll lands in min% – max% range',
    hasElse: true,
    defaults: () => ({ minPct: 0, maxPct: 25, useElse: true }),
  },
  {
    type: 'ctlRandomSplit',
    category: 'logic',
    title: 'Random Choice (Even Split)',
    summary: 'Pick one outcome at random with equal odds (1/N each). Add as many outcomes as you want',
    hasElseIfs: true,
    defaults: () => ({ firstLabel: 'Outcome 1' }),
  },
  {
    type: 'ctlForEach',
    category: 'logic',
    title: 'For Each Loop',
    summary: 'Loop through effects, items, player teams/groups, rooms, doors, or pickups with filter, limit & order',
    defaults: () => ({
      source: 'playerEffects',
      target: 'eventPlayer',
      groupName: 'temp1',
      customClassId: '',
      filterText: '',
      excludeSelf: false,
      limit: 0,
      order: 'default',
    }),
  },
  {
    type: 'ctlLoop',
    category: 'logic',
    title: 'Repeat Loop',
    summary: 'Repeat actions with start, step, fixed count or variable count (hard 500-iteration safeguard)',
    defaults: () => ({ count: 3, countSource: 'literal', countVar: 'count', start: 0, step: 1, varName: 'i' }),
  },
  {
    type: 'ctlWait',
    category: 'logic',
    title: 'Wait (Delayed)',
    summary: 'Non-blocking main-thread delay (0.05s – 300s)',
    defaults: () => ({ seconds: 0.35 }),
  },

  // Variables (4)
  {
    type: 'varSet',
    category: 'variables',
    title: 'Set Number Variable',
    summary: 'Assign a number to a plugin variable',
    defaults: () => ({ name: 'score', value: 0 }),
  },
  {
    type: 'varChange',
    category: 'variables',
    title: 'Change Number Variable',
    summary: 'Add or subtract from a plugin variable',
    defaults: () => ({ name: 'score', delta: 1 }),
  },
  {
    type: 'varSetString',
    category: 'variables',
    title: 'Set / Append Text Variable',
    summary: 'Assign or append text (supports inline IF/ELSE segments & newline lists)',
    defaults: () => ({ name: 'announcement', mode: 'set', separator: '\\n', value: 'Hello [player]!' }),
  },
  {
    type: 'varPlayerGroup',
    category: 'variables',
    title: 'Player Group',
    summary: 'Add/remove players in a named group (e.g. temp1) or clear it to target them after role changes',
    defaults: () => ({ action: 'add', target: 'spectators', targetGroup: '', targetCustomClass: '', groupName: 'temp1' }),
  },

  // ADVANCED (6)
  {
    type: 'actDebugLog',
    category: 'advanced',
    title: 'Print to Console',
    summary: 'Print a message to LocalAdmin console',
    defaults: () => ({ message: 'Debug checkpoint reached!' }),
  },
  {
    type: 'ctlComment',
    category: 'advanced',
    title: 'Comment',
    summary: 'Leave a note in your visual script (emits // comment)',
    defaults: () => ({ text: 'Note: explain what the blocks below do' }),
  },
  {
    type: 'actRunCommand',
    category: 'advanced',
    title: 'Execute Raw Command',
    summary: 'Run any server console / Remote Admin command directly',
    defaults: () => ({ command: 'bc 5 Server command executed!' }),
  },
  {
    type: 'actWebhook',
    category: 'advanced',
    title: 'Send Webhook',
    summary: 'Send an async Discord / HTTP JSON POST webhook',
    defaults: () => ({
      url: 'https://discord.com/api/webhooks/...',
      title: 'Server Event',
      message: '[player] triggered an event at [time] ([SCPsLeft] SCPs left)',
      color: '#c27803',
      username: 'SCP:SL Server',
    }),
  },
  {
    type: 'actWriteLogFile',
    category: 'advanced',
    title: 'Write Log File',
    summary: 'Append a timestamped entry to a local .log file',
    defaults: () => ({ fileName: 'plugin-events.log', message: '[time] [player] ([role]) triggered log' }),
  },
  {
    type: 'actRawHint',
    category: 'advanced',
    title: 'Send Raw TMP Hint',
    summary: 'Send exact TextMeshPro markup to players',
    defaults: () => ({
      target: 'eventPlayer',
      duration: 5,
      markup: '<align=center><voffset=-8em><size=18><color=#f59e0b>[player]</color></size></voffset></align>',
    }),
  },
];

export const PALETTE_MAP: Record<BlockType, PaletteItemDef> = PALETTE_ITEMS.reduce(
  (acc, item) => {
    acc[item.type] = item;
    return acc;
  },
  {} as Record<BlockType, PaletteItemDef>,
);

export function createTextSegment(text = ''): StringSegment {
  return { id: nextId('seg'), kind: 'text', text };
}

export function createIfElseSegment(): StringSegment {
  return {
    id: nextId('seg'),
    kind: 'ifElse',
    leftType: 'scpsLeft',
    leftValue: 'score',
    op: '>',
    rightType: 'literal',
    rightValue: '0',
    thenText: 'there are [SCPsLeft] SCPs left',
    elseText: 'no SCPs left',
  };
}

export function createBlock(type: BlockType): BlockNode {
  const def = PALETTE_MAP[type];
  const node: BlockNode = {
    id: nextId(def.isHat ? 'ev' : 'blk'),
    type,
    values: def.defaults(),
    body: [],
  };
  if (def.hasElseIfs) {
    node.elseIfs =
      type === 'ctlRandomSplit'
        ? [{ ...createElseIfBranch(), label: 'Outcome 2', body: [] }]
        : [];
  }
  if (def.hasElse) node.elseBody = [];
  if (def.hasDisplayKit) {
    node.displayCanvas = defaultDisplayKitCanvas();
    node.displayElements = [createDisplayKitElement('Welcome to the Server!')];
  }
  return node;
}

export function createElseIfBranch(): ConditionBranch {
  return {
    id: nextId('elif'),
    condMode: 'compare',
    leftType: 'variable',
    leftValue: 'score',
    op: '==',
    rightType: 'literal',
    rightValue: '5',
    role: 'ClassD',
    customClassId: 'o5_agent',
    flag: 'IsHuman',
    item: 'KeycardO5',
    customItemId: 'custom_item',
    effect: 'MovementBoost',
    groupName: 'temp1',
    body: [],
  };
}

export function cloneBlockDeep(node: BlockNode): BlockNode {
  return {
    ...node,
    id: nextId(PALETTE_MAP[node.type]?.isHat ? 'ev' : 'blk'),
    values: { ...node.values },
    body: node.body.map(cloneBlockDeep),
    elseIfs: node.elseIfs?.map((b) => ({ ...b, id: nextId('elif'), body: b.body.map(cloneBlockDeep) })),
    elseBody: node.elseBody?.map(cloneBlockDeep),
    segments: node.segments?.map((s) => ({ ...s, id: nextId('seg') })),
    displayCanvas: node.displayCanvas ? { ...node.displayCanvas } : undefined,
    displayElements: node.displayElements?.map((d) => ({ ...d, id: nextId('dkt') })),
  };
}

// ---------- Starter Templates ----------

export interface ProjectTemplate {
  id: string;
  name: string;
  summary: string;
  build: (target: ApiTarget) => ProjectState;
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'goc-faction-spawn',
    name: 'GOC Faction Spawn (Replaces MTF Wave)',
    summary: 'Automatically replaces normal MTF waves with Global Occult Coalition operatives at Gate A Elevator. Allied with Foundation & Scientists; hostile to Chaos, Class-D, SCPs, and Serpent\'s Hand.',
    build: (target): ProjectState => ({
      name: 'GocFactionSpawn',
      author: 'Developer',
      version: '1.0.0',
      description: 'Automatically intercepts MTF spawn waves and deploys spectators as Global Occult Coalition operatives at Gate A Elevator with complete bidirectional friendly fire rules.',
      target,
      scripts: [
        {
          id: 'ev_goc_round_ff',
          type: 'evRoundLifecycle',
          values: { event: 'start' },
          body: [
            {
              id: 'goc_ff_self',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'goc_operative', mode: 'deny', damageMult: 0, victimScope: 'customClass', victimValue: 'goc_operative' },
              body: [],
            },
            {
              id: 'goc_ff_mtf',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'goc_operative', mode: 'deny', damageMult: 0, victimScope: 'team', victimValue: 'FoundationForces' },
              body: [],
            },
            {
              id: 'goc_ff_mtf_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'FoundationForces', mode: 'deny', damageMult: 0, victimScope: 'customClass', victimValue: 'goc_operative' },
              body: [],
            },
            {
              id: 'goc_ff_sci',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'goc_operative', mode: 'deny', damageMult: 0, victimScope: 'team', victimValue: 'Scientists' },
              body: [],
            },
            {
              id: 'goc_ff_sci_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'Scientists', mode: 'deny', damageMult: 0, victimScope: 'customClass', victimValue: 'goc_operative' },
              body: [],
            },
            {
              id: 'goc_ff_chaos',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'goc_operative', mode: 'allow', damageMult: 1, victimScope: 'team', victimValue: 'ChaosInsurgency' },
              body: [],
            },
            {
              id: 'goc_ff_chaos_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'ChaosInsurgency', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'goc_operative' },
              body: [],
            },
            {
              id: 'goc_ff_classd',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'goc_operative', mode: 'allow', damageMult: 1, victimScope: 'team', victimValue: 'ClassD' },
              body: [],
            },
            {
              id: 'goc_ff_classd_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'ClassD', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'goc_operative' },
              body: [],
            },
            {
              id: 'goc_ff_scp',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'goc_operative', mode: 'allow', damageMult: 1, victimScope: 'team', victimValue: 'SCPs' },
              body: [],
            },
            {
              id: 'goc_ff_scp_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'SCPs', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'goc_operative' },
              body: [],
            },
            {
              id: 'goc_ff_sh',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'goc_operative', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'serpents_hand' },
              body: [],
            },
            {
              id: 'goc_ff_sh_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'serpents_hand', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'goc_operative' },
              body: [],
            },
          ],
        },
        {
          id: 'ev_goc_wave',
          type: 'evFacilityEvent',
          values: { event: 'waveRespawning', waveFilter: 'anyFoundation', cancelWave: true },
          body: [
            {
              id: 'goc_spec_check',
              type: 'ctlIf',
              values: {
                condMode: 'compare',
                leftType: 'spectatorsCount',
                leftValue: '0',
                op: '>',
                rightType: 'literal',
                rightValue: '0',
                useElse: false,
              },
              body: [
                {
                  id: 'goc_grp',
                  type: 'varPlayerGroup',
                  values: { action: 'replace', groupName: 'goc_wave', target: 'spectators', targetGroup: '', targetCustomClass: '' },
                  body: [],
                },
                {
                  id: 'goc_anim',
                  type: 'actSpawnWave',
                  values: { waveType: 'foundation', mode: 'animationOnly' },
                  body: [],
                },
                {
                  id: 'goc_cassie',
                  type: 'actCassie',
                  values: {
                    message: 'GLOBAL OCCULT COALITION ENTERED GATE A',
                    noisy: true,
                    subtitles: true,
                    subtitleMode: 'auto',
                    customSubtitle: '',
                    pitch: 1,
                    yieldSeconds: 0,
                  },
                  advancedText: true,
                  body: [],
                  segments: [
                    { id: 'gs1', kind: 'text', text: 'ATTENTION ALL FOUNDATION PERSONNEL . GLOBAL OCCULT COALITION STRIKE TEAM HAS ENTERED GATE A . ' },
                    {
                      id: 'gs2',
                      kind: 'ifElse',
                      leftType: 'scpsLeft',
                      leftValue: '0',
                      op: '>',
                      rightType: 'literal',
                      rightValue: '0',
                      thenText: 'PRIMARY DIRECTIVE . TERMINATE [SCPsLeft] SCP SUBJECTS',
                      elseText: 'NO SCP SUBJECTS REMAINING',
                    },
                  ],
                },
                {
                  id: 'goc_assign',
                  type: 'actAssignCustomClass',
                  values: {
                    target: 'group',
                    targetGroup: 'goc_wave',
                    targetCustomClass: '',
                    classId: 'goc_operative',
                    displayName: 'GOC Operative',
                    role: 'Tutorial',
                    dontRespawn: true,
                    spawnDest: 'GateAElevator',
                    clearInventory: true,
                    clearAmmo: true,
                    invTemplate: 'mtfSergeant',
                    clearOnDeath: true,
                    clearOnRoleChange: true,
                  },
                  body: [],
                },
                {
                  id: 'goc_tag',
                  type: 'actSetTag',
                  values: {
                    field: 'CustomInfo',
                    text: 'GOC Operative · Allied w/ Foundation',
                    badgeColor: 'cyan',
                    target: 'group',
                    targetGroup: 'goc_wave',
                    targetCustomClass: '',
                  },
                  body: [],
                },
                {
                  id: 'goc_hud',
                  type: 'actDisplayKit',
                  values: { canvasName: 'goc_deploy_hud', action: 'show', target: 'wholeServer', duration: 7 },
                  body: [],
                  displayCanvas: { bgColor: '#000000', bgOpacity: 0, alignItems: 'Center', justifyContent: 'FlexStart' },
                  displayElements: [
                    {
                      id: 'goc_f1',
                      name: 'Alert Frame',
                      kind: 'frame',
                      flexDirection: 'Column',
                      enabled: true,
                      text: '',
                      font: 'RobotoBold',
                      fontSize: 18,
                      color: '#ffffff',
                      align: 'MiddleCenter',
                      bgColor: '#09111f',
                      bgOpacity: 92,
                      borderColor: '#38bdf8',
                      borderWidth: 2,
                      borderRadius: 8,
                      width: 500,
                      height: 112,
                      padding: 12,
                      rotation: 0,
                      positionMode: 'flow',
                      marginTop: 28,
                      marginBottom: 0,
                      marginLeft: 0,
                      marginRight: 0,
                    },
                    {
                      id: 'goc_t1',
                      name: 'Deploy Title',
                      kind: 'text',
                      enabled: true,
                      parentId: 'goc_f1',
                      text: 'GOC STRIKE TEAM DEPLOYED — [roundTime]',
                      font: 'RobotoBold',
                      fontSize: 22,
                      color: '#7dd3fc',
                      align: 'MiddleCenter',
                      textWrap: true,
                      textOutlineWidth: 1,
                      textOutlineColor: '#000000',
                      positionMode: 'flow',
                      marginTop: 0,
                      marginBottom: 4,
                      marginLeft: 0,
                      marginRight: 0,
                    },
                    {
                      id: 'goc_t2',
                      name: 'Mission Line',
                      kind: 'text',
                      enabled: true,
                      parentId: 'goc_f1',
                      text: 'Replaced MTF Wave · Allied with Foundation · [SCPsLeft] SCPs Active',
                      font: 'RobotoRegular',
                      fontSize: 15,
                      color: '#e2e8f0',
                      align: 'MiddleCenter',
                      textWrap: true,
                      positionMode: 'flow',
                      marginTop: 0,
                      marginBottom: 0,
                      marginLeft: 0,
                      marginRight: 0,
                    },
                  ],
                },
                {
                  id: 'goc_bc',
                  type: 'actBroadcast',
                  values: {
                    style: 'big',
                    message: 'You are a <b>GOC Operative</b>! Allied with Foundation. Objective: <b>Terminate all SCPs</b>.',
                    duration: 8,
                    target: 'group',
                    targetGroup: 'goc_wave',
                    targetCustomClass: '',
                  },
                  body: [],
                },
              ],
            },
          ],
        },
      ],
    }),
  },
  {
    id: 'serpents-hand-spawn',
    name: "Serpent's Hand Spawn (Replaces Chaos Wave)",
    summary: "Automatically replaces normal Chaos waves with Serpent's Hand operatives at Gate B Elevator. Allied with SCPs; hostile to Foundation, Scientists, Class-D, and GOC.",
    build: (target): ProjectState => ({
      name: 'SerpentsHandSpawn',
      author: 'Developer',
      version: '1.0.0',
      description: "Automatically intercepts Chaos spawn waves and deploys spectators as Serpent's Hand operatives at Gate B Elevator with complete bidirectional friendly fire rules.",
      target,
      scripts: [
        {
          id: 'ev_sh_round_ff',
          type: 'evRoundLifecycle',
          values: { event: 'start' },
          body: [
            {
              id: 'sh_ff_self',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'serpents_hand', mode: 'deny', damageMult: 0, victimScope: 'customClass', victimValue: 'serpents_hand' },
              body: [],
            },
            {
              id: 'sh_ff_scp',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'serpents_hand', mode: 'deny', damageMult: 0, victimScope: 'team', victimValue: 'SCPs' },
              body: [],
            },
            {
              id: 'sh_ff_scp_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'SCPs', mode: 'deny', damageMult: 0, victimScope: 'customClass', victimValue: 'serpents_hand' },
              body: [],
            },
            {
              id: 'sh_ff_mtf',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'serpents_hand', mode: 'allow', damageMult: 1, victimScope: 'team', victimValue: 'FoundationForces' },
              body: [],
            },
            {
              id: 'sh_ff_mtf_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'FoundationForces', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'serpents_hand' },
              body: [],
            },
            {
              id: 'sh_ff_sci',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'serpents_hand', mode: 'allow', damageMult: 1, victimScope: 'team', victimValue: 'Scientists' },
              body: [],
            },
            {
              id: 'sh_ff_sci_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'Scientists', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'serpents_hand' },
              body: [],
            },
            {
              id: 'sh_ff_classd',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'serpents_hand', mode: 'allow', damageMult: 1, victimScope: 'team', victimValue: 'ClassD' },
              body: [],
            },
            {
              id: 'sh_ff_classd_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'ClassD', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'serpents_hand' },
              body: [],
            },
            {
              id: 'sh_ff_goc',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'serpents_hand', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'goc_operative' },
              body: [],
            },
            {
              id: 'sh_ff_goc_rev',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'customClass', attackerValue: 'goc_operative', mode: 'allow', damageMult: 1, victimScope: 'customClass', victimValue: 'serpents_hand' },
              body: [],
            },
          ],
        },
        {
          id: 'ev_sh_wave',
          type: 'evFacilityEvent',
          values: { event: 'waveRespawning', waveFilter: 'anyChaos', cancelWave: true },
          body: [
            {
              id: 'sh_spec_check',
              type: 'ctlIf',
              values: {
                condMode: 'compare',
                leftType: 'spectatorsCount',
                leftValue: '0',
                op: '>',
                rightType: 'literal',
                rightValue: '0',
                useElse: false,
              },
              body: [
                {
                  id: 'sh_grp',
                  type: 'varPlayerGroup',
                  values: { action: 'replace', groupName: 'sh_wave', target: 'spectators', targetGroup: '', targetCustomClass: '' },
                  body: [],
                },
                {
                  id: 'sh_anim',
                  type: 'actSpawnWave',
                  values: { waveType: 'chaos', mode: 'animationOnly' },
                  body: [],
                },
                {
                  id: 'sh_cassie',
                  type: 'actCassie',
                  values: {
                    message: 'SERPENTS HAND HAS ENTERED GATE B',
                    noisy: true,
                    subtitles: true,
                    subtitleMode: 'auto',
                    customSubtitle: '',
                    pitch: 1,
                    yieldSeconds: 0,
                  },
                  advancedText: true,
                  body: [],
                  segments: [
                    { id: 'shs1', kind: 'text', text: 'WARNING . UNAUTHORIZED SERPENTS HAND OPERATIVES HAVE BREACHED GATE B . ' },
                    {
                      id: 'shs2',
                      kind: 'ifElse',
                      leftType: 'humansLeft',
                      leftValue: '0',
                      op: '>',
                      rightType: 'literal',
                      rightValue: '0',
                      thenText: 'ALERT . [humansLeft] HUMAN PERSONNEL REMAIN',
                      elseText: 'NO FOUNDATION PERSONNEL REMAINING',
                    },
                  ],
                },
                {
                  id: 'sh_assign',
                  type: 'actAssignCustomClass',
                  values: {
                    target: 'group',
                    targetGroup: 'sh_wave',
                    targetCustomClass: '',
                    classId: 'serpents_hand',
                    displayName: "Serpent's Hand",
                    role: 'Tutorial',
                    dontRespawn: true,
                    spawnDest: 'GateBElevator',
                    clearInventory: true,
                    clearAmmo: true,
                    invTemplate: 'chaosRifleman',
                    clearOnDeath: true,
                    clearOnRoleChange: true,
                  },
                  body: [],
                },
                {
                  id: 'sh_tag',
                  type: 'actSetTag',
                  values: {
                    field: 'CustomInfo',
                    text: "Serpent's Hand · Allied w/ SCPs",
                    badgeColor: 'pink',
                    target: 'group',
                    targetGroup: 'sh_wave',
                    targetCustomClass: '',
                  },
                  body: [],
                },
                {
                  id: 'sh_hud',
                  type: 'actDisplayKit',
                  values: { canvasName: 'sh_deploy_hud', action: 'show', target: 'wholeServer', duration: 7 },
                  body: [],
                  displayCanvas: { bgColor: '#000000', bgOpacity: 0, alignItems: 'Center', justifyContent: 'FlexStart' },
                  displayElements: [
                    {
                      id: 'sh_f1',
                      name: 'Alert Frame',
                      kind: 'frame',
                      flexDirection: 'Column',
                      enabled: true,
                      text: '',
                      font: 'RobotoBold',
                      fontSize: 18,
                      color: '#ffffff',
                      align: 'MiddleCenter',
                      bgColor: '#1f0b18',
                      bgOpacity: 92,
                      borderColor: '#f43f5e',
                      borderWidth: 2,
                      borderRadius: 8,
                      width: 500,
                      height: 112,
                      padding: 12,
                      rotation: 0,
                      positionMode: 'flow',
                      marginTop: 28,
                      marginBottom: 0,
                      marginLeft: 0,
                      marginRight: 0,
                    },
                    {
                      id: 'sh_t1',
                      name: 'Deploy Title',
                      kind: 'text',
                      enabled: true,
                      parentId: 'sh_f1',
                      text: "SERPENT'S HAND DEPLOYED — [roundTime]",
                      font: 'RobotoBold',
                      fontSize: 22,
                      color: '#fda4af',
                      align: 'MiddleCenter',
                      textWrap: true,
                      textOutlineWidth: 1,
                      textOutlineColor: '#000000',
                      positionMode: 'flow',
                      marginTop: 0,
                      marginBottom: 4,
                      marginLeft: 0,
                      marginRight: 0,
                    },
                    {
                      id: 'sh_t2',
                      name: 'Mission Line',
                      kind: 'text',
                      enabled: true,
                      parentId: 'sh_f1',
                      text: 'Replaced Chaos Wave · Allied with SCPs · [humansLeft] Humans Left',
                      font: 'RobotoRegular',
                      fontSize: 15,
                      color: '#ffe4e6',
                      align: 'MiddleCenter',
                      textWrap: true,
                      positionMode: 'flow',
                      marginTop: 0,
                      marginBottom: 0,
                      marginLeft: 0,
                      marginRight: 0,
                    },
                  ],
                },
                {
                  id: 'sh_bc',
                  type: 'actBroadcast',
                  values: {
                    style: 'big',
                    message: "You are <b>Serpent's Hand</b>! Allied with SCPs. Objective: <b>Help SCPs escape &amp; eliminate humans</b>.",
                    duration: 8,
                    target: 'group',
                    targetGroup: 'sh_wave',
                    targetCustomClass: '',
                  },
                  body: [],
                },
              ],
            },
          ],
        },
      ],
    }),
  },
  {
    id: 'status-effects-keybind',
    name: 'Show Status Effects (Keybind)',
    summary: 'Press KeyCode.K to display every active status effect with intensity and remaining duration in a DisplayKit card. Includes /givefx for instant testing.',
    build: (target): ProjectState => ({
      name: 'StatusEffectsHud',
      author: 'Developer',
      version: '1.0.0',
      description: 'Server-Specific Settings keybind (K) that lists active status effects, intensity, and remaining duration inside a DisplayKit card.',
      target,
      scripts: [
        {
          id: 'ev_fx_key',
          type: 'evKeybind',
          values: {
            settingId: 201,
            label: 'Show Status Effects',
            keyCode: 'K',
            preventInGui: true,
            allowSpectators: false,
            hint: 'Shows your active status effects, intensity, and remaining duration',
          },
          body: [
            {
              id: 'fx_count_reset',
              type: 'varSet',
              values: { name: 'fxCount', value: 0 },
              body: [],
            },
            {
              id: 'fx_clear',
              type: 'varSetString',
              values: { mode: 'set', name: 'fxList', separator: '\\n', value: '' },
              body: [],
            },
            {
              id: 'fx_loop',
              type: 'ctlForEach',
              values: { source: 'playerEffects' },
              body: [
                {
                  id: 'fx_count_inc',
                  type: 'varChange',
                  values: { name: 'fxCount', delta: 1 },
                  body: [],
                },
                {
                  id: 'fx_append',
                  type: 'varSetString',
                  values: {
                    mode: 'append',
                    name: 'fxList',
                    separator: '\\n',
                    value: '• [loopItem]  x[loopValue]  —  [loopDuration]',
                  },
                  body: [],
                },
              ],
            },
            {
              id: 'fx_empty_check',
              type: 'ctlIf',
              values: {
                condMode: 'compare',
                leftType: 'variable',
                leftValue: 'fxCount',
                op: '==',
                rightType: 'literal',
                rightValue: '0',
                useElse: false,
              },
              body: [
                {
                  id: 'fx_empty_msg',
                  type: 'varSetString',
                  values: { mode: 'set', name: 'fxList', separator: '\\n', value: 'No active status effects.' },
                  body: [],
                },
              ],
            },
            {
              id: 'fx_hud',
              type: 'actDisplayKit',
              values: { canvasName: 'fx_status_card', action: 'show', target: 'eventPlayer', duration: 6 },
              body: [],
              displayCanvas: { bgColor: '#000000', bgOpacity: 0, alignItems: 'FlexStart', justifyContent: 'FlexStart' },
              displayElements: [
                {
                  id: 'fx_f1',
                  name: 'Status Card',
                  kind: 'frame',
                  flexDirection: 'Column',
                  enabled: true,
                  text: '',
                  font: 'RobotoBold',
                  fontSize: 18,
                  color: '#ffffff',
                  align: 'MiddleLeft',
                  bgColor: '#0f172a',
                  bgOpacity: 90,
                  borderColor: '#a78bfa',
                  borderWidth: 2,
                  borderRadius: 6,
                  width: 390,
                  height: 0,
                  padding: 14,
                  rotation: 0,
                  positionMode: 'absolute',
                  marginTop: 28,
                  marginBottom: 0,
                  marginLeft: 28,
                  marginRight: 0,
                },
                {
                  id: 'fx_t1',
                  name: 'Card Title',
                  kind: 'text',
                  enabled: true,
                  parentId: 'fx_f1',
                  text: 'ACTIVE EFFECTS — [player]',
                  font: 'RobotoBold',
                  fontSize: 17,
                  color: '#c4b5fd',
                  align: 'MiddleLeft',
                  textWrap: true,
                  positionMode: 'flow',
                  marginTop: 0,
                  marginBottom: 4,
                  marginLeft: 0,
                  marginRight: 0,
                },
                {
                  id: 'fx_t2',
                  name: 'Effects Body',
                  kind: 'text',
                  enabled: true,
                  parentId: 'fx_f1',
                  text: '[str:fxList]',
                  font: 'RobotoMonoRegular',
                  fontSize: 14,
                  color: '#f1f5f9',
                  align: 'UpperLeft',
                  textWrap: true,
                  positionMode: 'flow',
                  marginTop: 0,
                  marginBottom: 0,
                  marginLeft: 0,
                  marginRight: 0,
                },
              ],
            },
          ],
        },
        {
          id: 'ev_fx_test_cmd',
          type: 'evCommand',
          values: {
            commandName: 'givefx',
            reply: 'Applied Poisoned, MovementBoost, Invigorated, and Burned. Press K to view them!',
            permission: '',
            allowRemoteAdmin: true,
            allowClientConsole: true,
            allowServerConsole: false,
          },
          body: [
            { id: 'gfx_1', type: 'actModifyEffect', values: { action: 'add', effect: 'Poisoned', intensity: 1, duration: 15, target: 'eventPlayer' }, body: [] },
            { id: 'gfx_2', type: 'actModifyEffect', values: { action: 'add', effect: 'MovementBoost', intensity: 20, duration: 25, target: 'eventPlayer' }, body: [] },
            { id: 'gfx_3', type: 'actModifyEffect', values: { action: 'add', effect: 'Invigorated', intensity: 1, duration: 20, target: 'eventPlayer' }, body: [] },
            { id: 'gfx_4', type: 'actModifyEffect', values: { action: 'add', effect: 'Burned', intensity: 1, duration: 10, target: 'eventPlayer' }, body: [] },
            { id: 'gfx_hint', type: 'actBroadcast', values: { style: 'small', message: 'Test effects applied! Press <b>K</b> to view active effects.', duration: 5, target: 'eventPlayer' }, body: [] },
          ],
        },
      ],
    }),
  },
  {
    id: 'effect-guns',
    name: 'Effect Guns Pack (Poison E-11, Cryo, Fire, Stun)',
    summary: '4 custom glowing firearms using maxMagAmmo caps (6 to 45), synced damage multipliers, and the dedicated "When Shot by Custom Firearm" block (including a zero-damage Stun Dart). Use /effectguns to claim all 4.',
    build: (target): ProjectState => ({
      name: 'EffectGunsPack',
      author: 'Developer',
      version: '1.0.0',
      description: 'Custom status-effect firearms: Poison E-11-SR (20 cap), Cryo Crossvec (40 cap), Incendiary AK (45 cap), and zero-damage Stun COM-18 (6 cap).',
      target,
      scripts: [
        {
          id: 'ev_eg_cmd',
          type: 'evCommand',
          values: {
            commandName: 'effectguns',
            reply: 'Equipped Poison E-11-SR (20 cap), Cryo Crossvec (40 cap), Incendiary AK (45 cap), and Stun Dart COM-18 (6 cap)!',
            permission: 'GivingItems',
            allowRemoteAdmin: true,
            allowClientConsole: true,
            allowServerConsole: false,
          },
          body: [
            {
              id: 'eg_give_poison',
              type: 'actGiveCustomItem',
              values: {
                target: 'eventPlayer',
                mode: 'item',
                customId: 'poison_e11',
                item: 'GunE11SR',
                baseItem: 'KeycardCustomSite02',
                ammo: 20,
                maxMagAmmo: 20,
                reserveAmmo: 80,
                damageMult: 0.9,
                infiniteAmmo: false,
                attMode: 'keep',
                glowEnabled: true,
                glowColor: '#22c55e',
                glowIntensity: 4,
              },
              body: [],
            },
            {
              id: 'eg_give_cryo',
              type: 'actGiveCustomItem',
              values: {
                target: 'eventPlayer',
                mode: 'item',
                customId: 'cryo_crossvec',
                item: 'GunCrossvec',
                baseItem: 'KeycardCustomSite02',
                ammo: 40,
                maxMagAmmo: 40,
                reserveAmmo: 160,
                damageMult: 1,
                infiniteAmmo: false,
                attMode: 'keep',
                glowEnabled: true,
                glowColor: '#38bdf8',
                glowIntensity: 4,
              },
              body: [],
            },
            {
              id: 'eg_give_fire',
              type: 'actGiveCustomItem',
              values: {
                target: 'eventPlayer',
                mode: 'item',
                customId: 'fire_ak',
                item: 'GunAK',
                baseItem: 'KeycardCustomSite02',
                ammo: 45,
                maxMagAmmo: 45,
                reserveAmmo: 120,
                damageMult: 1,
                infiniteAmmo: false,
                attMode: 'keep',
                glowEnabled: true,
                glowColor: '#f97316',
                glowIntensity: 4,
              },
              body: [],
            },
            {
              id: 'eg_give_stun',
              type: 'actGiveCustomItem',
              values: {
                target: 'eventPlayer',
                mode: 'item',
                customId: 'stun_pistol',
                item: 'GunCOM18',
                baseItem: 'KeycardCustomSite02',
                ammo: 6,
                maxMagAmmo: 6,
                reserveAmmo: 36,
                damageMult: 1,
                infiniteAmmo: false,
                attMode: 'keep',
                glowEnabled: true,
                glowColor: '#facc15',
                glowIntensity: 4,
              },
              body: [],
            },
            {
              id: 'eg_hud',
              type: 'actBroadcast',
              values: {
                style: 'small',
                message: '<b>Effect Guns:</b> <color=#4ade80>Poison E-11 (20)</color> · <color=#38bdf8>Cryo Crossvec (40)</color> · <color=#fb923c>Fire AK (45)</color> · <color=#fde047>Stun Dart COM-18 (6, 0 dmg)</color>',
                duration: 6,
                target: 'eventPlayer',
              },
              body: [],
            },
          ],
        },
        {
          id: 'ev_hit_poison',
          type: 'evCustomFirearmHit',
          values: { customId: 'poison_e11', damageMode: 'keep', damageValue: 1 },
          body: [
            { id: 'hp_fx1', type: 'actModifyEffect', values: { action: 'add', effect: 'Poisoned', intensity: 1, duration: 8, target: 'eventPlayer' }, body: [] },
            { id: 'hp_hint', type: 'actBroadcast', values: { style: 'small', message: '<color=#4ade80>Poisoned [player] for 8s!</color>', duration: 2, target: 'attacker' }, body: [] },
          ],
        },
        {
          id: 'ev_hit_cryo',
          type: 'evCustomFirearmHit',
          values: { customId: 'cryo_crossvec', damageMode: 'multiply', damageValue: 0.75 },
          body: [
            { id: 'hc_fx1', type: 'actModifyEffect', values: { action: 'add', effect: 'Exhausted', intensity: 1, duration: 4, target: 'eventPlayer' }, body: [] },
            { id: 'hc_fx2', type: 'actModifyEffect', values: { action: 'add', effect: 'Disabled', intensity: 1, duration: 3, target: 'eventPlayer' }, body: [] },
            { id: 'hc_fx3', type: 'actModifyEffect', values: { action: 'add', effect: 'Sinkhole', intensity: 1, duration: 3, target: 'eventPlayer' }, body: [] },
            { id: 'hc_hint', type: 'actBroadcast', values: { style: 'small', message: '<color=#7dd3fc>Chilled [player]!</color>', duration: 2, target: 'attacker' }, body: [] },
          ],
        },
        {
          id: 'ev_hit_fire',
          type: 'evCustomFirearmHit',
          values: { customId: 'fire_ak', damageMode: 'multiply', damageValue: 1.15 },
          body: [
            { id: 'hf_fx1', type: 'actModifyEffect', values: { action: 'add', effect: 'Burned', intensity: 1, duration: 6, target: 'eventPlayer' }, body: [] },
            { id: 'hf_fx2', type: 'actModifyEffect', values: { action: 'add', effect: 'Concussed', intensity: 1, duration: 3, target: 'eventPlayer' }, body: [] },
            { id: 'hf_hint', type: 'actBroadcast', values: { style: 'small', message: '<color=#fb923c>Ignited [player]!</color>', duration: 2, target: 'attacker' }, body: [] },
          ],
        },
        {
          id: 'ev_hit_stun',
          type: 'evCustomFirearmHit',
          values: { customId: 'stun_pistol', damageMode: 'cancel', damageValue: 0 },
          body: [
            { id: 'hs_fx1', type: 'actModifyEffect', values: { action: 'add', effect: 'Flashed', intensity: 1, duration: 2.5, target: 'eventPlayer' }, body: [] },
            { id: 'hs_fx2', type: 'actModifyEffect', values: { action: 'add', effect: 'Concussed', intensity: 1, duration: 4, target: 'eventPlayer' }, body: [] },
            { id: 'hs_hint', type: 'actBroadcast', values: { style: 'small', message: '<color=#fde047>Stunned [player] (0 bullet dmg)!</color>', duration: 2, target: 'attacker' }, body: [] },
          ],
        },
      ],
    }),
  },
  {
    id: 'breach-lockdown',
    name: 'Containment Breach Lockdown',
    summary: 'Disables decontamination with a DisplayKit alert HUD, KeyCode.L HCZ lockdown trigger, warhead red lights, and /cleanup command.',
    build: (target): ProjectState => ({
      name: 'BreachLockdown',
      author: 'Developer',
      version: '1.0.0',
      description: 'Facility lockdown toolkit with DisplayKit alert HUD, KeyCode.L blackout/lock trigger, warhead automation, and ground cleanup.',
      target,
      scripts: [
        {
          id: 'ev_bl_round',
          type: 'evRoundLifecycle',
          values: { event: 'start' },
          body: [
            { id: 'bl_decon', type: 'actDecontamination', values: { action: 'disable' }, body: [] },
            { id: 'bl_tokens', type: 'actWaveInfo', values: { faction: 'foundation', metric: 'tokens', op: 'read', amount: 1, targetVar: 'mtfTokens' }, body: [] },
            {
              id: 'bl_hud',
              type: 'actDisplayKit',
              values: { canvasName: 'containment_hud', action: 'show', target: 'wholeServer', duration: 7 },
              body: [],
              displayCanvas: { bgColor: '#000000', bgOpacity: 0, alignItems: 'Center', justifyContent: 'FlexEnd' },
              displayElements: [
                {
                  id: 'bl_f1',
                  name: 'Integrity Box',
                  kind: 'frame',
                  flexDirection: 'Column',
                  enabled: true,
                  text: '',
                  font: 'RobotoBold',
                  fontSize: 18,
                  color: '#ffffff',
                  align: 'MiddleCenter',
                  bgColor: '#0f172a',
                  bgOpacity: 90,
                  borderColor: '#ef4444',
                  borderWidth: 2,
                  borderRadius: 8,
                  width: 440,
                  height: 100,
                  padding: 12,
                  rotation: 0,
                  positionMode: 'flow',
                  marginTop: 0,
                  marginBottom: 36,
                  marginLeft: 0,
                  marginRight: 0,
                },
                {
                  id: 'bl_t1',
                  name: 'Header',
                  kind: 'text',
                  enabled: true,
                  parentId: 'bl_f1',
                  text: 'SITE BREACH LOCKDOWN — [SCPsLeft] SCPs ACTIVE',
                  font: 'RobotoBold',
                  fontSize: 18,
                  color: '#fca5a5',
                  align: 'MiddleCenter',
                  textWrap: true,
                  marginTop: 0,
                  marginBottom: 4,
                  marginLeft: 0,
                  marginRight: 0,
                },
              ],
            },
          ],
        },
        {
          id: 'ev_bl_key',
          type: 'evKeybind',
          values: {
            settingId: 301,
            label: 'Trigger HCZ Lockdown',
            keyCode: 'L',
            preventInGui: true,
            allowSpectators: false,
            hint: 'Blacks out and locks Heavy Containment doors for 12s',
          },
          body: [
            { id: 'bl_lights', type: 'actLights', values: { action: 'color', zone: 'HeavyContainment', color: '#dc2626', duration: 12 }, body: [] },
            { id: 'bl_doors', type: 'actDoors', values: { action: 'lockAll', zone: 'HeavyContainment' }, body: [] },
            { id: 'bl_cassie', type: 'actCassie', values: { message: 'HEAVY CONTAINMENT LOCKDOWN INITIATED . [SCPsLeft] SCP SUBJECTS DETECTED', noisy: true, subtitles: true }, body: [] },
          ],
        },
        {
          id: 'ev_bl_wh',
          type: 'evFacilityEvent',
          values: { event: 'warheadStarted' },
          body: [
            { id: 'bl_wh_lights', type: 'actLights', values: { action: 'color', zone: 'All', color: '#ef4444', duration: 30 }, body: [] },
            { id: 'bl_wh_doors', type: 'actDoors', values: { action: 'openAll', zone: 'All' }, body: [] },
          ],
        },
        {
          id: 'ev_bl_cleanup',
          type: 'evCommand',
          values: {
            commandName: 'cleanup',
            reply: 'Cleaned low-tier floor items and blood decals.',
            permission: 'RoundEvents',
            allowRemoteAdmin: true,
            allowClientConsole: false,
            allowServerConsole: true,
          },
          body: [
            { id: 'bl_cl_items', type: 'actCleanup', values: { cleanupType: 'lowTier', amount: 25 }, body: [] },
            { id: 'bl_cl_decals', type: 'actCleanup', values: { cleanupType: 'bloodDecals', amount: 50 }, body: [] },
          ],
        },
      ],
    }),
  },
  {
    id: 'facility-teleporter-kit',
    name: 'Facility Teleporter & Supply Drop Kit',
    summary: 'Admin teleporters (/tp914, /tphcz, /tpsurface), /supplydrop with glowing Task Force keycard, infinite no-charge Jailbird, MicroHID, Dummy, and live KeyCode.G Facility Status DisplayKit HUD.',
    build: (target): ProjectState => ({
      name: 'FacilityTeleporterKit',
      author: 'Developer',
      version: '1.0.0',
      description: 'Facility teleport commands (/tp914, /tphcz, /tpsurface), /supplydrop custom gear, and KeyCode.G status HUD.',
      target,
      scripts: [
        {
          id: 'ev_tp_914',
          type: 'evCommand',
          values: {
            commandName: 'tp914',
            reply: 'Teleported to SCP-914 (LCZ).',
            permission: 'PlayersManagement',
            allowRemoteAdmin: true,
            allowClientConsole: true,
            allowServerConsole: false,
          },
          body: [
            { id: 'tp_914_act', type: 'actTeleport', values: { target: 'eventPlayer', dest: 'Lcz914', x: 0, y: 0, z: 0 }, body: [] },
          ],
        },
        {
          id: 'ev_tp_hcz',
          type: 'evCommand',
          values: {
            commandName: 'tphcz',
            reply: 'Teleported to HCZ MicroHID Armory.',
            permission: 'PlayersManagement',
            allowRemoteAdmin: true,
            allowClientConsole: true,
            allowServerConsole: false,
          },
          body: [
            { id: 'tp_hcz_act', type: 'actTeleport', values: { target: 'eventPlayer', dest: 'HczMicroHID', x: 0, y: 0, z: 0 }, body: [] },
          ],
        },
        {
          id: 'ev_tp_surface',
          type: 'evCommand',
          values: {
            commandName: 'tpsurface',
            reply: 'Teleported to MTF Helipad (Surface).',
            permission: 'PlayersManagement',
            allowRemoteAdmin: true,
            allowClientConsole: true,
            allowServerConsole: false,
          },
          body: [
            { id: 'tp_surf_act', type: 'actTeleport', values: { target: 'eventPlayer', dest: 'NtfSpawn', x: 0, y: 0, z: 0 }, body: [] },
          ],
        },
        {
          id: 'ev_sd_cmd',
          type: 'evCommand',
          values: {
            commandName: 'supplydrop',
            reply: 'Supply drop delivered: Task Force Keycard, Infinite Jailbird, MicroHID, and Dummy.',
            permission: 'GivingItems',
            allowRemoteAdmin: true,
            allowClientConsole: true,
            allowServerConsole: false,
          },
          body: [
            {
              id: 'sd_card',
              type: 'actGiveCustomItem',
              values: {
                target: 'eventPlayer',
                mode: 'keycard',
                customId: 'tf_keycard',
                baseItem: 'KeycardCustomTaskForce',
                cardName: 'O5 Strike Card',
                overlayLabel: 'STRIKE TEAM',
                holderName: 'COMMAND',
                serialNumber: '0042',
                cardColor: '#38bdf8',
                labelColor: '#ffffff',
                permColor: '#fde047',
                containment: 3,
                armory: 3,
                admin: 3,
                circleIndex: 1,
                glowEnabled: true,
                glowColor: '#38bdf8',
                glowIntensity: 3.5,
              },
              body: [],
            },
            {
              id: 'sd_jb',
              type: 'actGiveCustomItem',
              values: {
                target: 'eventPlayer',
                mode: 'item',
                customId: 'storm_jailbird',
                item: 'Jailbird',
                baseItem: 'KeycardCustomSite02',
                disableCharge: true,
                infiniteDurability: true,
                glowEnabled: true,
                glowColor: '#a855f7',
                glowIntensity: 4.5,
              },
              body: [],
            },
            {
              id: 'sd_micro',
              type: 'actGiveCustomItem',
              values: {
                target: 'eventPlayer',
                mode: 'item',
                customId: 'charged_micro',
                item: 'MicroHID',
                baseItem: 'KeycardCustomSite02',
                charge: 100,
                glowEnabled: true,
                glowColor: '#facc15',
                glowIntensity: 4,
              },
              body: [],
            },
            {
              id: 'sd_dummy',
              type: 'actSpawnDummy',
              values: {
                dummyName: 'Range Dummy',
                role: 'ClassD',
                dest: 'eventPlayer',
                x: 0,
                y: 1000,
                z: 0,
                count: 1,
              },
              body: [],
            },
            {
              id: 'sd_hud',
              type: 'actDisplayKit',
              values: { canvasName: 'supply_toast', action: 'show', target: 'eventPlayer', duration: 4 },
              body: [],
              displayCanvas: { bgColor: '#000000', bgOpacity: 0, alignItems: 'Center', justifyContent: 'FlexStart' },
              displayElements: [
                {
                  id: 'sd_f1',
                  name: 'Toast Frame',
                  kind: 'frame',
                  flexDirection: 'Column',
                  enabled: true,
                  text: '',
                  font: 'RobotoBold',
                  fontSize: 18,
                  color: '#ffffff',
                  align: 'MiddleCenter',
                  bgColor: '#0f172a',
                  bgOpacity: 92,
                  borderColor: '#facc15',
                  borderWidth: 2,
                  borderRadius: 6,
                  width: 380,
                  height: 76,
                  padding: 10,
                  marginTop: 24,
                  marginBottom: 0,
                  marginLeft: 0,
                  marginRight: 0,
                },
                {
                  id: 'sd_t1',
                  name: 'Toast Text',
                  kind: 'text',
                  enabled: true,
                  parentId: 'sd_f1',
                  text: 'SUPPLY DROP DELIVERED',
                  font: 'RobotoBold',
                  fontSize: 20,
                  color: '#fde047',
                  align: 'MiddleCenter',
                  textWrap: true,
                  marginTop: 0,
                  marginBottom: 2,
                  marginLeft: 0,
                  marginRight: 0,
                },
                {
                  id: 'sd_t2',
                  name: 'Toast Sub',
                  kind: 'text',
                  enabled: true,
                  parentId: 'sd_f1',
                  text: 'Drop items on the ground to test auto-refreshing glow outlines!',
                  font: 'RobotoRegular',
                  fontSize: 13,
                  color: '#e2e8f0',
                  align: 'MiddleCenter',
                  textWrap: true,
                  marginTop: 0,
                  marginBottom: 0,
                  marginLeft: 0,
                  marginRight: 0,
                },
              ],
            },
          ],
        },
        {
          id: 'ev_sd_key',
          type: 'evKeybind',
          values: {
            settingId: 401,
            label: 'Facility Status HUD',
            keyCode: 'G',
            preventInGui: true,
            allowSpectators: true,
            hint: 'Shows live round time, SCPs left, humans left, and player count',
          },
          body: [
            {
              id: 'sd_status_hud',
              type: 'actDisplayKit',
              values: { canvasName: 'sd_round_status', action: 'show', target: 'eventPlayer', duration: 5 },
              body: [],
              displayCanvas: { bgColor: '#000000', bgOpacity: 0, alignItems: 'Center', justifyContent: 'FlexStart' },
              displayElements: [
                {
                  id: 'sd_sf',
                  name: 'Status Row',
                  kind: 'frame',
                  flexDirection: 'Row',
                  enabled: true,
                  text: '',
                  font: 'RobotoBold',
                  fontSize: 15,
                  color: '#ffffff',
                  align: 'MiddleCenter',
                  bgColor: '#0f172a',
                  bgOpacity: 92,
                  borderColor: '#38bdf8',
                  borderWidth: 2,
                  borderRadius: 6,
                  width: 560,
                  height: 52,
                  padding: 10,
                  marginTop: 24,
                  marginBottom: 0,
                  marginLeft: 0,
                  marginRight: 0,
                },
                {
                  id: 'sd_st1',
                  name: 'Round Time',
                  kind: 'text',
                  enabled: true,
                  parentId: 'sd_sf',
                  text: 'TIME: [roundTime]',
                  font: 'RobotoBold',
                  fontSize: 15,
                  color: '#7dd3fc',
                  align: 'MiddleCenter',
                  textWrap: false,
                  marginTop: 0,
                  marginBottom: 0,
                  marginLeft: 10,
                  marginRight: 10,
                },
                {
                  id: 'sd_st2',
                  name: 'SCPs',
                  kind: 'text',
                  enabled: true,
                  parentId: 'sd_sf',
                  text: 'SCPs: [SCPsLeft]',
                  font: 'RobotoBold',
                  fontSize: 15,
                  color: '#f87171',
                  align: 'MiddleCenter',
                  textWrap: false,
                  marginTop: 0,
                  marginBottom: 0,
                  marginLeft: 10,
                  marginRight: 10,
                },
                {
                  id: 'sd_st3',
                  name: 'Humans',
                  kind: 'text',
                  enabled: true,
                  parentId: 'sd_sf',
                  text: 'HUMANS: [humansLeft]',
                  font: 'RobotoBold',
                  fontSize: 15,
                  color: '#4ade80',
                  align: 'MiddleCenter',
                  textWrap: false,
                  marginTop: 0,
                  marginBottom: 0,
                  marginLeft: 10,
                  marginRight: 10,
                },
                {
                  id: 'sd_st4',
                  name: 'Online',
                  kind: 'text',
                  enabled: true,
                  parentId: 'sd_sf',
                  text: 'ONLINE: [online]',
                  font: 'RobotoBold',
                  fontSize: 15,
                  color: '#fde047',
                  align: 'MiddleCenter',
                  textWrap: false,
                  marginTop: 0,
                  marginBottom: 0,
                  marginLeft: 10,
                  marginRight: 10,
                },
              ],
            },
          ],
        },
      ],
    }),
  },
  {
    id: 'ff-arena',
    name: 'Friendly Fire Test Arena',
    summary: 'Tests team & Tutorial friendly fire rules (MTF→Sci 0.5x, Chaos→Chaos blocked, Tutorial→MTF allowed), Row-layout DisplayKit summary via /ffstatus, and /ffdummy.',
    build: (target): ProjectState => ({
      name: 'FriendlyFireArena',
      author: 'Developer',
      version: '1.0.0',
      description: 'Test rig for friendly fire overrides including Tutorial team matching, Row-layout DisplayKit HUD, and dummy spawning.',
      target,
      debugLogs: true,
      scripts: [
        {
          id: 'ev_ffa_round',
          type: 'evRoundLifecycle',
          values: { event: 'start' },
          body: [
            {
              id: 'ffa_mtf_sci',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'FoundationForces', mode: 'multiplier', damageMult: 0.5, victimScope: 'team', victimValue: 'Scientists' },
              body: [],
            },
            {
              id: 'ffa_chaos_deny',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'ChaosInsurgency', mode: 'deny', damageMult: 0, victimScope: 'team', victimValue: 'ChaosInsurgency' },
              body: [],
            },
            {
              id: 'ffa_tut_mtf',
              type: 'actFriendlyFireRule',
              values: { attackerScope: 'team', attackerValue: 'Tutorial', mode: 'allow', damageMult: 1, victimScope: 'team', victimValue: 'FoundationForces' },
              body: [],
            },
          ],
        },
        {
          id: 'ev_ffa_status',
          type: 'evCommand',
          values: {
            commandName: 'ffstatus',
            reply: 'FF Rules: MTF→Sci 0.5x | Chaos→Chaos Deny | Tutorial→MTF Allow',
            permission: '',
            allowRemoteAdmin: true,
            allowClientConsole: true,
            allowServerConsole: true,
          },
          body: [
            {
              id: 'ffa_hud',
              type: 'actDisplayKit',
              values: { canvasName: 'ff_status_row', action: 'show', target: 'eventPlayer', duration: 6 },
              body: [],
              displayCanvas: { bgColor: '#000000', bgOpacity: 0, alignItems: 'Center', justifyContent: 'FlexStart' },
              displayElements: [
                {
                  id: 'ffa_row',
                  name: 'Rules Row',
                  kind: 'frame',
                  flexDirection: 'Row',
                  enabled: true,
                  text: '',
                  font: 'RobotoBold',
                  fontSize: 16,
                  color: '#ffffff',
                  align: 'MiddleCenter',
                  bgColor: '#0f172a',
                  bgOpacity: 92,
                  borderColor: '#38bdf8',
                  borderWidth: 2,
                  borderRadius: 6,
                  width: 680,
                  height: 60,
                  padding: 10,
                  marginTop: 24,
                  marginBottom: 0,
                  marginLeft: 0,
                  marginRight: 0,
                },
                {
                  id: 'ffa_c1',
                  name: 'Rule 1',
                  kind: 'text',
                  enabled: true,
                  parentId: 'ffa_row',
                  text: 'MTF→Sci: 0.5x',
                  font: 'RobotoBold',
                  fontSize: 16,
                  color: '#fde047',
                  align: 'MiddleCenter',
                  textWrap: false,
                  marginTop: 0,
                  marginBottom: 0,
                  marginLeft: 12,
                  marginRight: 12,
                },
                {
                  id: 'ffa_c2',
                  name: 'Rule 2',
                  kind: 'text',
                  enabled: true,
                  parentId: 'ffa_row',
                  text: 'Chaos→Chaos: DENY',
                  font: 'RobotoBold',
                  fontSize: 16,
                  color: '#f87171',
                  align: 'MiddleCenter',
                  textWrap: false,
                  marginTop: 0,
                  marginBottom: 0,
                  marginLeft: 12,
                  marginRight: 12,
                },
                {
                  id: 'ffa_c3',
                  name: 'Rule 3',
                  kind: 'text',
                  enabled: true,
                  parentId: 'ffa_row',
                  text: 'Tutorial→MTF: ALLOW',
                  font: 'RobotoBold',
                  fontSize: 16,
                  color: '#4ade80',
                  align: 'MiddleCenter',
                  textWrap: false,
                  marginTop: 0,
                  marginBottom: 0,
                  marginLeft: 12,
                  marginRight: 12,
                },
              ],
            },
          ],
        },
        {
          id: 'ev_ffa_dummy',
          type: 'evCommand',
          values: {
            commandName: 'ffdummy',
            reply: 'Spawned 1 Scientist dummy and 1 MTF Private dummy for FF rule testing.',
            permission: 'PlayersManagement',
            allowRemoteAdmin: true,
            allowClientConsole: false,
            allowServerConsole: false,
          },
          body: [
            {
              id: 'ffa_spawn_sci',
              type: 'actSpawnDummy',
              values: { dummyName: 'Sci FF Dummy', role: 'Scientist', dest: 'eventPlayer', x: 0, y: 1000, z: 0, count: 1 },
              body: [],
            },
            {
              id: 'ffa_spawn_mtf',
              type: 'actSpawnDummy',
              values: { dummyName: 'MTF FF Dummy', role: 'NtfPrivate', dest: 'eventPlayer', x: 0, y: 1000, z: 0, count: 1 },
              body: [],
            },
          ],
        },
      ],
    }),
  },
  {
    id: 'empty',
    name: 'Blank Plugin',
    summary: 'Start from scratch with a single empty Player Event.',
    build: (target): ProjectState => ({
      name: 'MyPlugin',
      author: 'Developer',
      version: '1.0.0',
      description: 'Built with SCP:SL Editor.',
      target,
      scripts: [{ id: 'ev_blank', type: 'evPlayerLifecycle', values: { event: 'join', customRoleId: '' }, body: [] }],
    }),
  },
];

/**
 * Maximum achievable vanilla magazine capacity (including largest mag attachment
 * plus chambered round where applicable). Raising FirearmItem.MaxAmmo above these
 * values is impossible in LabAPI 15.0 because MaxAmmo is read-only.
 */
export const VANILLA_FIREARM_MAX_MAG: Record<string, number> = {
  GunCOM15: 13,
  GunCOM18: 22,
  GunCOM45: 13,
  GunFSP9: 31,
  GunCrossvec: 41,
  GunE11SR: 61,
  GunFRMG0: 101,
  GunAK: 56,
  GunLogicer: 100,
  GunShotgun: 16,
  GunRevolver: 8,
  GunA7: 31,
  GunSCP127: 61,
};

export function getDefaultEditorTemplates(): SavedEditorTemplate[] {
  return PROJECT_TEMPLATES.map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    summary: tpl.summary,
    project: JSON.parse(JSON.stringify(tpl.build('labapi'))) as ProjectState,
    builtIn: true,
  }));
}

