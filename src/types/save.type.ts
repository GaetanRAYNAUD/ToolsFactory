export interface Save {
  header: SaveHeader;
  body: SaveBody;
}

export interface SaveHeader {
  headerVersion: number;
  saveVersion: number;
  buildVersion: number;
  saveName?: string;
  mapName: string;
  mapOptions: Record<string, string>;
  sessionName: string;
  playTime: number;
  date: Date;
  visibility?: number;
  editorObjectVersion?: number;
  modMetadata?: string;
  modFlags?: number;
  saveId?: string;
  partitioned?: boolean;
  checksum?: {
    valid: boolean;
    hash: number[];
  };
  creativeMode?: boolean;
}

export interface SaveBody {
  uncompressedSize: number;
  grids: Record<string, SaveGrid>;
  levels: SaveLevel[];
}

export interface SaveGrid {
  name: string;
  size: number;
  count: number;
  levels?: Record<string, number>;
}

export interface SaveLevel {
  name: string;
  extraLevelNames?: string[];
  objects: (Partial<SaveActor> | Partial<SaveComponent>)[];
  collectables?: ObjectReference[];
  saveVersion?: number;
  destroyedActorsMap?: Record<string, ObjectReference[]>;
  secondExtraLevelNames?: string[];
  secondCollectables?: ObjectReference[];
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec4 extends Vec3 {
  w: number;
}

export interface Transform {
  rotation: Vec4;
  translation: Vec3;
  scale: Vec3;
}

export interface SaveEntity {
  type: string;
  rootObject: string;
  instanceName: string;
  flags?: number;
  saveVersion: number;
}

export interface SaveActor extends Transform, SaveEntity {
  needTransform: boolean;
  wasPlacedInLevel: boolean;
  parent: ObjectReference;
  components: ObjectReference[];
  properties: PropertiesMap;
}

export interface SaveComponent extends SaveEntity {
  parentActorName: string;
  properties: PropertiesMap;
}

export type PropertiesMap = Record<string, Property>;

export interface ObjectReference {
  levelName: string;
  pathName: string;
}

export interface SoftObjectReference {
  instanceName: string;
  pathName: string;
  unknown: string;
}

export const PropertyType = {
  Array: 'ArrayProperty',
  Bool: 'BoolProperty',
  Byte: 'ByteProperty',
  Enum: 'EnumProperty',
  Double: 'DoubleProperty',
  Float: 'FloatProperty',
  Int: 'IntProperty',
  Int64: 'Int64Property',
  Int8: 'Int8Property',
  Map: 'MapProperty',
  Name: 'NameProperty',
  Object: 'ObjectProperty',
  SoftObject: 'SoftObjectProperty',
  Str: 'StrProperty',
  Struct: 'StructProperty',
  Text: 'TextProperty',
  Uint32: 'Uint32Property',
  Uint64: 'Uint64Property',
  Uint8: 'Uint8Property',
} as const;

export interface Property {
  type: typeof PropertyType[keyof typeof PropertyType];
}

export interface ArrayProperty extends Property {
  type: typeof PropertyType.Array;
  arrayType: string;
  value: (number | string | ObjectReference | SoftObjectReference | StructProperty)[];
}

export interface BoolProperty extends Property {
  type: typeof PropertyType.Bool;
  value: boolean;
}

export interface ByteProperty extends Property {
  type: typeof PropertyType.Byte;
  value: string | number;
}

export interface EnumProperty extends Property {
  type: typeof PropertyType.Enum;
  value: string;
  name: string;
}

export interface DoubleProperty extends Property {
  type: typeof PropertyType.Double;
  value: number;
}

export interface FloatProperty extends Property {
  type: typeof PropertyType.Float;
  value: number;
}

export interface IntProperty extends Property {
  type: typeof PropertyType.Int;
  value: number;
}

export interface Int64Property extends Property {
  type: typeof PropertyType.Int64;
  value: number;
}

export interface Int8Property extends Property {
  type: typeof PropertyType.Int8;
  value: number;
}

export type MapPropertyKeyType =
  Pick<ObjectProperty, 'value'>
  | Pick<IntProperty, 'value'>
  | Pick<StructProperty, 'value'>;
export type MapPropertyValueType = ByteProperty | IntProperty | Int64Property | StructProperty;

export interface MapProperty extends Property {
  type: typeof PropertyType.Map;
  keyType: string;
  valueType: string;
  modeType: number;
  modeUnk1: string | undefined;
  modeUnk2: string;
  modeUnk3: string;
  values: [key: MapPropertyKeyType, value: MapPropertyValueType][];
}

export interface NameProperty extends Property {
  type: typeof PropertyType.Name;
  value: string;
}

export interface ObjectProperty extends Property {
  type: typeof PropertyType.Object;
  value: ObjectReference;
}

export interface SoftObjectProperty extends Property {
  type: typeof PropertyType.SoftObject;
  value: SoftObjectReference;
}

export interface StrProperty extends Property {
  type: typeof PropertyType.Str;
  value: string;
}

export interface BasicMultipleStructPropertyValue {
  values: any;
}

export interface BasicStructPropertyValue {
  value: any;
}

export interface BoxStructPropertyValue {
  min: Vec3;
  max: Vec3;
  isValid: boolean;
}

export interface RailroadTrackPositionStructPropertyValue {
  root: string;
  instanceName: string;
  offset: number;
  forward: number;
}

export interface FGDynamicStruct {
  hasValidStruct: boolean;
  structReference?: ObjectReference;
  properties?: PropertiesMap;
}

export interface InventoryItemStructPropertyValue {
  itemReference: ObjectReference;
  itemState?: FGDynamicStruct;
  legacyItemStateActor?: ObjectReference;
}

export interface FICFrameRangeStructPropertyValue {
  begin: string;
  end: string;
}

export interface Color {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface ClientIdentityInfo {
  offlineId: string;
  accountIds: Record<number, number[]>;
}

export interface DynamicStructPropertyValue {
  type: string;
  properties: PropertiesMap;
}

export type StructPropertyValueType =
  BasicMultipleStructPropertyValue
  | BasicStructPropertyValue
  | BoxStructPropertyValue
  | RailroadTrackPositionStructPropertyValue
  | InventoryItemStructPropertyValue
  | FICFrameRangeStructPropertyValue
  | ClientIdentityInfo
  | DynamicStructPropertyValue
  | Color
  | Vec3
  | Vec4
  | PropertiesMap
  | string;

export interface StructProperty extends Property {
  type: typeof PropertyType.Struct;
  subtype: string;
  value: StructPropertyValueType;
}

export interface TextProperty extends Property {
  type: typeof PropertyType.Text;
  flags: number;
  historyType: number;

  // flag 0
  namespace?: string;
  key?: string;
  value?: string;

  // flag 1 | 3
  sourceFmt?: TextProperty;
  arguments?: TextPropertyArgument[];

  // flag 10
  sourceText?: TextProperty;
  transformType?: number;

  // flag 255, reusing value
  hasCultureInvariantString?: boolean;
}

export interface TextPropertyArgument {
  name: string;
  valueType: number;
  argumentValue: TextProperty;
}

export interface Uint32Property extends Property {
  type: typeof PropertyType.Uint32;
  value: number;
}

export interface Uint64Property extends Property {
  type: typeof PropertyType.Uint64;
  value: number;
}

export interface Uint8Property extends Property {
  type: typeof PropertyType.Uint8;
  value: number;
}