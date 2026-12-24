import type { AllMappings } from '../types/blocks';

export interface LabApiReferenceNote {
  area: string;
  status: 'verified' | 'caveat';
  summary: string;
}

/**
 * Verified LabAPI 15.0 reference notes displayed inside the Mappings tab so
 * users can double-check every event, wrapper, and known limitation.
 */
export const LABAPI_API_NOTES: LabApiReferenceNote[] = [
  {
    area: 'Events & Handlers',
    status: 'verified',
    summary: 'PlayerEvents, ServerEvents, and WarheadEvents follow LabAPI conventions (-ing cancellable, -ed post-event), including WaveRespawning and WaveRespawned.',
  },
  {
    area: 'DisplayKit',
    status: 'verified',
    summary: 'Uses DisplayCanvas.Create(), SortOrder, Spawn() / Spawn(hub), Destroy(), AlignItems, and JustifyContent. Per-player placeholders are keyed per viewer ID and cleaned up on PlayerEvents.Left.',
  },
  {
    area: 'Announcements',
    status: 'verified',
    summary: 'Uses LabApi.Features.Wrappers.Announcer (which replaced obsolete Cassie in LabAPI 1.1.5+).',
  },
  {
    area: 'Spawn Waves',
    status: 'verified',
    summary: 'Primary waves expose Influence and writable TimeLeft. RespawnTokens only exists on ILimitedWave (MiniMtfWave / MiniChaosWave).',
  },
  {
    area: 'Firearms',
    status: 'caveat',
    summary: 'Uses FirearmItem.StoredAmmo, MaxAmmo (read-only), AmmoType, AttachmentsCode (validated via ValidateAttachmentsCode), and FirearmDamageHandler.WeaponType. Raising Mag Cap above vanilla is blocked as a red error.',
  },
  {
    area: 'Stamina & Movement',
    status: 'caveat',
    summary: 'Uses Player.StaminaRemaining (0–1). Stamina Drain × (StaminaUsageMultiplier) and Stamina Regen × (StaminaRegenMultiplier) are EXILED-only properties and do not exist on LabAPI Player — use status effects like Invigorated or Exhausted instead.',
  },
  {
    area: 'Player Flags & Roles',
    status: 'verified',
    summary: 'Uses IsGodModeEnabled, IsBypassEnabled, IsNoclipEnabled, IsDisarmed, IsMuted, IsSCP, Mute/Unmute, and IntercomMute/IntercomUnmute. Appearance spoofing (Reset Appearance) was removed as EXILED-only.',
  },
  {
    area: 'Warhead & Decontamination',
    status: 'caveat',
    summary: 'Uses Warhead.Start/Stop/Detonate/IsLocked/DetonationTime and Decontamination.Status. Note: Decontamination "start" casts (DecontaminationStatus)2 directly because exact enum member names vary across minor builds.',
  },
  {
    area: 'Keybinds (Server-Specific)',
    status: 'caveat',
    summary: 'In SCP:SL 15.0 the new UI has the Server-Specific settings tab greyed out, so players cannot bind or change server keybindings in-game. Emits a warning diagnostic (not a blocking error).',
  },
  {
    area: 'Item Outlines',
    status: 'caveat',
    summary: 'Effects.Outlines.OutlineEffect only supports color and thickness (no world distance range). Prefer Event-based sync (PickupCreated, DroppedItem, and PlayerEvents.Joined) over periodic polling.',
  },
  {
    area: 'Custom Classes',
    status: 'verified',
    summary: 'On Custom Class Assigned runs inside the delayed apply() step after loadout, health/AHP/Hume, stamina, scale, effects, and teleport finish. Auto-clear hooks respect the assignment guard so SetRole does not wipe the class immediately.',
  },
  {
    area: 'Console Logging',
    status: 'verified',
    summary: 'Debug Log uses LabApi.Features.Console.Logger.Info(...) rather than raw ServerConsole.AddLog.',
  },
];

/**
 * Single-target editable JSON mapping profile for LabAPI (SCP:SL 15.0 Public Beta).
 * Users can edit these live in the Mappings view to fix any changed event name,
 * args class, or method signature without rebuilding.
 */
export const DEFAULT_MAPPINGS: AllMappings = {
  labapi: {
    target: 'labapi',
    label: 'LabAPI (15.0 Beta)',
    apiVersionLabel: '1.x / SCP:SL 15.0 Public Beta',
    pluginBaseClass: 'Plugin',
    enableMethod: 'Enable',
    disableMethod: 'Disable',
    pluginsFolderWin: '%AppData%\\SCP Secret Laboratory\\LabAPI\\plugins\\global',
    pluginsFolderLinux: '~/.config/SCP Secret Laboratory/LabAPI/plugins/global',
    usings: [
      'System',
      'System.Collections.Generic',
      'System.Linq',
      'System.Reflection',
      'LabApi.Events.Arguments.PlayerEvents',
      'LabApi.Events.Arguments.ServerEvents',
      'LabApi.Events.Handlers',
      'LabApi.Features',
      'LabApi.Features.Wrappers',
      'LabApi.Loader.Features.Plugins',
      'InventorySystem.Items',
      'PlayerRoles',
    ],
    playerType: 'Player',
    readyListExpr: 'Player.ReadyList',
    itemEnum: 'ItemType',
    roleEnum: 'RoleTypeId',
    events: {
      playerJoin: {
        handler: 'PlayerEvents.Joined',
        args: 'PlayerJoinedEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        note: 'Verified LabAPI event. Also cleans up any orphaned per-player DisplayKit canvases on Left.',
      },
      playerLeave: {
        handler: 'PlayerEvents.Left',
        args: 'PlayerLeftEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        note: 'Verified LabAPI event.',
      },
      playerSpawn: {
        handler: 'PlayerEvents.Spawned',
        args: 'PlayerSpawnedEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        note: 'Verified LabAPI post-spawn event.',
      },
      playerDeath: {
        handler: 'PlayerEvents.Death',
        args: 'PlayerDeathEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        note: 'Verified LabAPI event (victim is ev.Player; killer is ev.Attacker).',
      },
      playerHurting: {
        handler: 'PlayerEvents.Hurting',
        args: 'PlayerHurtingEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        note: 'Verified cancellable LabAPI event (-ing).',
      },
      playerHurt: {
        handler: 'PlayerEvents.Hurt',
        args: 'PlayerHurtEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        note: 'Verified post-damage LabAPI event (-ed).',
      },
      playerEscaped: {
        handler: 'PlayerEvents.Escaped',
        args: 'PlayerEscapedEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        note: 'Verified LabAPI event.',
      },
      roundStart: {
        handler: 'ServerEvents.RoundStarted',
        args: '',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified parameterless ServerEvents hook.',
      },
      roundEnd: {
        handler: 'ServerEvents.RoundEnded',
        args: 'RoundEndedEventArgs',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified ServerEvents hook.',
      },
      roundWaiting: {
        handler: 'ServerEvents.WaitingForPlayers',
        args: '',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified parameterless ServerEvents hook. Used to clear round-scoped dictionaries.',
      },
      itemPickedUp: {
        handler: 'PlayerEvents.PickedUpItem',
        args: 'PlayerPickedUpItemEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        itemExpr: 'ev.Item?.Type',
        serialExpr: 'ev.Item?.Serial ?? 0',
        note: 'Verified LabAPI item pickup event.',
      },
      itemDropped: {
        handler: 'PlayerEvents.DroppedItem',
        args: 'PlayerDroppedItemEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        itemExpr: 'ev.Pickup?.Type',
        serialExpr: 'ev.Pickup?.Serial ?? 0',
        note: 'Verified LabAPI item drop event.',
      },
      itemEquipped: {
        handler: 'PlayerEvents.ChangedItem',
        args: 'PlayerChangedItemEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        itemExpr: 'ev.NewItem?.Type',
        serialExpr: 'ev.NewItem?.Serial ?? 0',
        note: 'Verified LabAPI equip event (NewItem may be null when holstering).',
      },
      itemUsed: {
        handler: 'PlayerEvents.UsedItem',
        args: 'PlayerUsedItemEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        itemExpr: 'ev.UsableItem?.Type',
        serialExpr: 'ev.UsableItem?.Serial ?? 0',
        note: 'Verified LabAPI consumable used event.',
      },
      itemHit: {
        handler: 'PlayerEvents.Hurt',
        args: 'PlayerHurtEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        itemExpr: 'ev.Attacker?.CurrentItem?.Type',
        serialExpr: 'ev.Attacker?.CurrentItem?.Serial ?? 0',
        note: 'eventPlayer is the victim (ev.Player); use the Attacker target for the shooter (ev.Attacker).',
      },
      specialCharged: {
        handler: 'PlayerEvents.ProcessingJailbirdMessage',
        args: 'PlayerProcessingJailbirdMessageEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        itemExpr: 'ItemType.Jailbird',
        note: 'Hooks PlayerEvents.ProcessingJailbirdMessage for Jailbird charge (ignores Inspect/Holster) + MicroHIDItem polling.',
      },
      specialFired: {
        handler: 'PlayerEvents.ShotWeapon',
        args: 'PlayerShotWeaponEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        itemExpr: 'ev.FirearmItem?.Type',
        serialExpr: 'ev.FirearmItem?.Serial ?? 0',
        note: 'Verified LabAPI weapon shot event.',
      },
      specialHit: {
        handler: 'PlayerEvents.Hurt',
        args: 'PlayerHurtEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        itemExpr: 'ev.Attacker?.CurrentItem?.Type',
        note: 'eventPlayer is the victim (ev.Player); use the Attacker target for the shooter (ev.Attacker). Triggers when an attacker hurts someone while holding the selected special item.',
      },
      specialUsed: {
        handler: 'PlayerEvents.UsedItem',
        args: 'PlayerUsedItemEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        itemExpr: 'ev.UsableItem?.Type',
        note: 'Verified LabAPI usable item event.',
      },
      commandRun: {
        handler: 'ServerEvents.CommandExecuting',
        args: 'CommandExecutingEventArgs',
        hasPlayer: true,
        playerExpr: 'ResolveSenderPlayer(ev.Sender)',
        note: 'Command Trigger blocks generate real [CommandHandler] ICommand classes for RA, client console (.cmd), and server console.',
      },
      warheadStarted: {
        handler: 'WarheadEvents.Starting',
        args: 'LabApi.Events.Arguments.WarheadEvents.WarheadStartingEventArgs',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified LabAPI WarheadEvents hook.',
      },
      warheadStopped: {
        handler: 'WarheadEvents.Stopping',
        args: 'LabApi.Events.Arguments.WarheadEvents.WarheadStoppingEventArgs',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified LabAPI WarheadEvents hook.',
      },
      warheadDetonated: {
        handler: 'WarheadEvents.Detonated',
        args: 'LabApi.Events.Arguments.WarheadEvents.WarheadDetonatedEventArgs',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified LabAPI WarheadEvents hook.',
      },
      deconStarted: {
        handler: 'ServerEvents.LczDecontaminationStarted',
        args: '',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified parameterless ServerEvents hook.',
      },
      generatorActivated: {
        handler: 'ServerEvents.GeneratorActivated',
        args: 'GeneratorActivatedEventArgs',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified ServerEvents hook.',
      },
      waveRespawning: {
        handler: 'ServerEvents.WaveRespawning',
        args: 'WaveRespawningEventArgs',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified LabAPI ServerEvents hook.',
      },
      waveRespawned: {
        handler: 'ServerEvents.WaveRespawned',
        args: 'WaveRespawnedEventArgs',
        hasPlayer: false,
        playerExpr: '',
        note: 'Verified LabAPI ServerEvents hook.',
      },
      playerChangedRole: {
        handler: 'PlayerEvents.ChangedRole',
        args: 'PlayerChangedRoleEventArgs',
        hasPlayer: true,
        playerExpr: 'ev.Player',
        note: 'Verified LabAPI post-role-change event.',
      },
    },
    snippets: {
      broadcastBig: '{p}.SendBroadcast({msg}, (ushort){secs});',
      broadcastSmall: '{p}.SendHint({msg}, {secs}f);',
      broadcastConsole: '{p}.SendConsoleMessage({msg}, "cyan");',
      setRole: '{p}.SetRole(RoleTypeId.{role});',
      giveItem: '{p}.AddItem(ItemType.{item})',
      addEffect: 'TryEnableEffect({p}, "{effect}", (byte){intensity}, {secs}f);',
      setStatHealth: '{p}.Health = {val};',
      setStatAhp: '{p}.ArtificialHealth = {val};',
      setStatHume: '{p}.HumeShield = {val};',
      setStatMaxHealth: '{p}.MaxHealth = {val};',
      spawnWaveFoundation: 'TrySpawnWave("foundation", isMini: false, forceInstant: {instant}, animationOnly: {animOnly});',
      spawnWaveFoundationMini: 'TrySpawnWave("foundationMini", isMini: true, forceInstant: {instant}, animationOnly: {animOnly});',
      spawnWaveChaos: 'TrySpawnWave("chaos", isMini: false, forceInstant: {instant}, animationOnly: {animOnly});',
      spawnWaveChaosMini: 'TrySpawnWave("chaosMini", isMini: true, forceInstant: {instant}, animationOnly: {animOnly});',
    },
  },
};

export function cloneMappings(m: AllMappings): AllMappings {
  return JSON.parse(JSON.stringify(m));
}
