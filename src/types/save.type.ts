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
  objects: (SaveActor | SaveComponent)[];
  collectables: ObjectReference[];
  saveCustomVersion?: number;
  destroyedActorsMap?: Record<string, ObjectReference[]>;
}

export interface vec3 {
  x: number;
  y: number;
  z: number;
}

export interface vec4 extends vec3 {
  w: number;
}

export interface Transform {
  rotation: vec4;
  translation: vec3;
  scale: vec3;
};

export interface SaveEntity {
  type: string;
  rootObject: string;
  instanceName: string;
  flags?: number;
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
  unknown: number;
};

export interface Property {
  type: string;
}

export interface BoolProperty extends Property {
  type: 'BoolProperty';
  value: boolean;
}

export interface ByteProperty extends Property {
  type: 'ByteProperty';
  value: string | number;
}

export interface EnumProperty extends Property {
  type: 'EnumProperty';
  value: string;
  name: string;
}

export interface DoubleProperty extends Property {
  type: 'DoubleProperty';
  value: number;
}

export interface FloatProperty extends Property {
  type: 'FloatProperty';
  value: number;
}

export interface IntProperty extends Property {
  type: 'Int32Property';
  value: number;
}

export interface Int64Property extends Property {
  type: 'Int64Property';
  value: number;
}

export interface Int8Property extends Property {
  type: 'Int8Property';
  value: number;
}

export type MapPropertyKeyType = Pick<ObjectProperty, 'value'> | Pick<IntProperty, 'value'> | Pick<StructProperty, 'value'>;
export type MapPropertyValueType = ByteProperty | IntProperty | Int64Property | StructProperty;

export interface MapProperty extends Property {
  type: 'MapProperty';
  keyType: string;
  valueType: string;
  modeType: number;
  modeUnk1: string | undefined;
  modeUnk2: string;
  modeUnk3: string;
  values: [key: MapPropertyKeyType, value: MapPropertyValueType][];
}

export interface ObjectProperty extends Property {
  type: 'ObjectProperty';
  value: ObjectReference;
}

export interface SoftObjectProperty extends Property {
  type: 'SoftObjectProperty';
  value: SoftObjectReference;
}

export interface StrProperty extends Property {
  type: 'StrProperty';
  value: string;
}

export interface BasicMultipleStructPropertyValue {
  values: any;
};

export interface BasicStructPropertyValue {
  value: any;
};

export interface BoxStructPropertyValue {
  min: vec3;
  max: vec3;
  isValid: boolean;
};

export interface RailroadTrackPositionStructPropertyValue {
  root: string;
  instanceName: string;
  offset: number;
  forward: number;
};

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

export type StructPropertyValueType = BasicMultipleStructPropertyValue | BasicStructPropertyValue | BoxStructPropertyValue
                                      | RailroadTrackPositionStructPropertyValue |
                                      InventoryItemStructPropertyValue | FICFrameRangeStructPropertyValue | ClientIdentityInfo
                                      | DynamicStructPropertyValue | Color | vec3 | vec4 | string;

export interface StructProperty extends Property {
  type: 'StructProperty';
  subtype: string;
  value: StructPropertyValueType;
  unk1?: number;
  unk2?: number;
  unk3?: number;
  unk4?: number;
}

export interface TextProperty extends Property {
  type: 'TextProperty';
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
  type: 'Uint32Property';
  value: number;
}

export interface Uint64Property extends Property {
  type: 'Uint64Property';
  value: string;
}

export interface Uint8Property extends Property {
  type: 'Uint8Property';
  value: number;
}