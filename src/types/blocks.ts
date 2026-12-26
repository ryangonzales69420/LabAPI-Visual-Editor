export type ApiTarget = 'labapi';

export type BlockCategory =
  | 'start'
  | 'ui'
  | 'items'
  | 'customItems'
  | 'customRoles'
  | 'players'
  | 'world'
  | 'logic'
  | 'variables'
  | 'advanced';

export type BlockType =
  // Start (8)
  | 'evPlayerLifecycle'
  | 'evRoundLifecycle'
  | 'evFacilityEvent'
  | 'evItemClass'
  | 'evCustomFirearmHit'
  | 'evSpecialItem'
  | 'evCommand'
  | 'evKeybind'
  // UI / DisplayKit (2)
  | 'actBroadcast'
  | 'actDisplayKit'
  // Items (5)
  | 'actGiveItem'
  | 'actClearInventory'
  | 'actRemoveItem'
  | 'actDetain'
  | 'actAmmo'
  // Custom Items (2)
  | 'actGiveCustomItem'
  | 'actSetItemGlow'
  // Custom Roles (2)
  | 'actAssignCustomClass'
  | 'actClearCustomClass'
  // Players (11)
  | 'actChangeRole'
  | 'actModifyStat'
  | 'actKill'
  | 'actModifyEffect'
  | 'actPlayerFlag'
  | 'actTeleport'
  | 'actSetScale'
  | 'actSetTag'
  | 'actFriendlyFireRule'
  | 'actMute'
  | 'actKickBan'
  | 'actSpawnDummy'
  // World (9)
  | 'actSpawnWave'
  | 'actWaveInfo'
  | 'actWarhead'
  | 'actDecontamination'
  | 'actCleanup'
  | 'actCassie'
  | 'actClearCassie'
  | 'actLights'
  | 'actDoors'
  // Logic (10)
  | 'ctlIf'
  | 'ctlIfElseChain'
  | 'ctlIfRole'
  | 'ctlIfFlag'
  | 'ctlIfItemHeld'
  | 'ctlIfEffectActive'
  | 'ctlRandomChance'
  | 'ctlRandomSplit'
  | 'ctlLoop'
  | 'ctlForEach'
  | 'ctlWait'
  // Variables (4)
  | 'varSet'
  | 'varChange'
  | 'varSetString'
  | 'varPlayerGroup'
  // Advanced (6)
  | 'actRunCommand'
  | 'actDebugLog'
  | 'ctlComment'
  | 'actWebhook'
  | 'actWriteLogFile'
  | 'actRawHint';

export type OperandSource =
  | 'literal'
  | 'variable'
  | 'playerHealth'
  | 'playerAhp'
  | 'playerHume'
  | 'playerMaxHealth'
  | 'playerStamina'
  | 'onlinePlayers'
  | 'scpsLeft'
  | 'humansLeft'
  | 'spectatorsCount'
  | 'roundMinutes'
  | 'waveTokensMtf'
  | 'waveTokensChaos'
  | 'waveInfluenceMtf'
  | 'waveInfluenceChaos'
  | 'waveTimerMtf'
  | 'waveTimerChaos'
  | 'playerGroupCount'
  | 'random100';

export type CompareOp = '>' | '==' | '<' | '!=' | '>=' | '<=';

export type IfCondMode =
  | 'compare'
  | 'playerRole'
  | 'playerTeam'
  | 'playerCustomRole'
  | 'playerFlag'
  | 'itemHeld'
  | 'customItemHeld'
  | 'effectActive'
  | 'inPlayerGroup'
  | 'roundActive'
  | 'warheadActive'
  | 'deconActive';

export interface ConditionBranch {
  id: string;
  label?: string;
  condMode?: IfCondMode;
  negate?: boolean;
  leftType: OperandSource;
  leftValue: string;
  op: CompareOp;
  rightType: OperandSource;
  rightValue: string;
  role?: string;
  team?: string;
  customClassId?: string;
  flag?: string;
  item?: string;
  customItemId?: string;
  effect?: string;
  groupName?: string;
  secondJoin?: 'none' | 'and' | 'or';
  secondCondMode?: IfCondMode;
  secondNegate?: boolean;
  secondLeftType?: OperandSource;
  secondLeftValue?: string;
  secondOp?: CompareOp;
  secondRightType?: OperandSource;
  secondRightValue?: string;
  secondRole?: string;
  secondTeam?: string;
  secondCustomClassId?: string;
  secondFlag?: string;
  secondItem?: string;
  secondCustomItemId?: string;
  secondEffect?: string;
  secondGroupName?: string;
  body: BlockNode[];
}

export interface StringSegment {
  id: string;
  kind: 'text' | 'ifElse';
  text?: string;
  leftType?: OperandSource;
  leftValue?: string;
  op?: CompareOp;
  rightType?: OperandSource;
  rightValue?: string;
  thenText?: string;
  elseText?: string;
}

/**
 * Matches LabAPI DisplayKit (DisplayKit.Elements + UnityEngine.UIElements)
 * https://github.com/northwood-studios/LabAPI/wiki/DisplayKit
 */
export type DisplayKitFont =
  | 'RobotoRegular'
  | 'RobotoBold'
  | 'RobotoMedium'
  | 'RobotoItalic'
  | 'RobotoBoldItalic'
  | 'RobotoLight'
  | 'RobotoThin'
  | 'RobotoMonoRegular'
  | 'RobotoMonoBold'
  | 'RobotoBlack';

export type DisplayKitTextAnchor =
  | 'UpperLeft'
  | 'UpperCenter'
  | 'UpperRight'
  | 'MiddleLeft'
  | 'MiddleCenter'
  | 'MiddleRight'
  | 'LowerLeft'
  | 'LowerCenter'
  | 'LowerRight';

export type DisplayKitAlign = 'FlexStart' | 'Center' | 'FlexEnd' | 'Stretch';
export type DisplayKitJustify = 'FlexStart' | 'Center' | 'FlexEnd' | 'SpaceBetween' | 'SpaceAround';

export interface DisplayKitCanvasConfig {
  bgColor: string;
  bgOpacity: number; // 0..100
  alignItems: DisplayKitAlign;
  justifyContent: DisplayKitJustify;
  sortOrder?: number; // Layer stacking order (higher renders on top)
}

export interface DisplayKitElement {
  id: string;
  name: string;
  kind: 'text' | 'frame';
  enabled: boolean;
  parentId?: string; // ID of parent frame element, empty = root canvas
  flexDirection?: 'Column' | 'Row'; // frame child layout direction
  alignItems?: DisplayKitAlign; // frame child cross-axis alignment
  justifyContent?: DisplayKitJustify; // frame child main-axis alignment
  text: string;
  font: DisplayKitFont;
  fontSize: number; // e.g. 48
  color: string;
  align: DisplayKitTextAnchor;
  textWrap?: boolean; // true = WhiteSpace.Normal, false = WhiteSpace.NoWrap
  textOutlineWidth?: number; // px (Text.OutlineWidth)
  textOutlineColor?: string; // hex (Text.OutlineColor)
  bgColor?: string;
  bgOpacity?: number; // 0-100
  borderColor?: string;
  borderWidth?: number; // px
  borderRadius?: number; // px
  width?: number; // px (0 = auto)
  height?: number; // px (0 = auto)
  padding?: number; // px
  rotation?: number; // degrees (-360..360)
  positionMode?: 'flow' | 'absolute';
  posX?: 'auto' | 'left' | 'right';
  posY?: 'auto' | 'top' | 'bottom';
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
}

export interface LoadoutAmmoEntry {
  ammoType: string;
  amount: number;
}

export interface LoadoutTemplate {
  id: string;
  label: string;
  items: string[];
  ammo: LoadoutAmmoEntry[];
  builtIn?: boolean;
}

export interface PluginDefaults {
  author: string;
  version: string;
  target: ApiTarget;
  broadcastDuration: number;
  spawnDelay: number;
  defaultKeycardBorder: string;
}

export interface BlockNode {
  id: string;
  type: BlockType;
  values: Record<string, string | number | boolean>;
  body: BlockNode[];
  elseIfs?: ConditionBranch[];
  elseBody?: BlockNode[];
  segments?: StringSegment[];
  advancedText?: boolean;
  displayCanvas?: DisplayKitCanvasConfig;
  displayElements?: DisplayKitElement[];
  collapsed?: boolean;
}

export interface ProjectState {
  name: string;
  author: string;
  version: string;
  description: string;
  target: ApiTarget;
  debugLogs?: boolean;
  scripts: BlockNode[];
}

export type ThemePreset = 'charcoal' | 'oled' | 'slate' | 'light';
export type LayoutOrder = 'palette-canvas-code' | 'code-canvas-palette' | 'palette-code-canvas';
export type UiScale = 'compact' | 'normal' | 'large';
export type BlockSpacing = 'tight' | 'normal' | 'relaxed';
export type CanvasWidthPreset = 'compact' | 'standard' | 'wide' | 'full';

export interface EditorSettings {
  includeInstallBat: boolean;
  batAutoInstall: boolean;
  batInstallDir: string;
  batConfig: 'Release' | 'Debug';
  batOpenFolder: boolean;
  includePs1: boolean;
  includeSh: boolean;
  includeReadme: boolean;
  includeMappingsJson: boolean;
  includeProjectJson: boolean;
  includeCommentsInCs: boolean;
  verboseLogs: boolean;
  openPluginsOnSuccess: boolean;

  layoutOrder: LayoutOrder;
  paletteWidth: number;
  inspectorWidth: number;
  showPalette: boolean;
  showInspector: boolean;
  canvasMaxWidth: CanvasWidthPreset;
  uiScale: UiScale;
  blockSpacing: BlockSpacing;
  paletteRowHeight: number;
  codeFontSize: number;
  categoriesStartExpanded: boolean;

  theme: ThemePreset;
  accentColor: string;

  loadoutTemplates: LoadoutTemplate[];
  editorTemplates: SavedEditorTemplate[];
  lowTierItems: string[];
  pluginDefaults: PluginDefaults;
}

export interface SavedEditorTemplate {
  id: string;
  name: string;
  summary: string;
  project: ProjectState;
  builtIn?: boolean;
}

export interface Diagnostic {
  id: string;
  severity: 'error' | 'warning' | 'info';
  blockId?: string;
  message: string;
  hint?: string;
}

export interface EventMapping {
  handler: string;
  args: string;
  hasPlayer: boolean;
  playerExpr: string;
  itemExpr?: string;
  serialExpr?: string;
  note?: string;
}

export interface MappingProfile {
  target: ApiTarget;
  label: string;
  apiVersionLabel: string;
  pluginBaseClass: string;
  enableMethod: string;
  disableMethod: string;
  pluginsFolderWin: string;
  pluginsFolderLinux: string;
  usings: string[];
  playerType: string;
  readyListExpr: string;
  itemEnum: string;
  roleEnum: string;
  events: Record<string, EventMapping>;
  snippets: {
    broadcastBig: string;
    broadcastSmall: string;
    broadcastConsole: string;
    setRole: string;
    giveItem: string;
    addEffect: string;
    setStatHealth: string;
    setStatAhp: string;
    setStatHume: string;
    setStatMaxHealth: string;
    spawnWaveFoundation: string;
    spawnWaveFoundationMini: string;
    spawnWaveChaos: string;
    spawnWaveChaosMini: string;
  };
}

export interface AllMappings {
  labapi: MappingProfile;
}

export interface PaletteItemDef {
  type: BlockType;
  category: BlockCategory;
  title: string;
  summary: string;
  isHat?: boolean;
  requiresPlayer?: boolean;
  defaults: () => Record<string, string | number | boolean>;
  hasElseIfs?: boolean;
  hasElse?: boolean;
  hasSegments?: boolean;
  hasDisplayKit?: boolean;
  hidden?: boolean;
}
