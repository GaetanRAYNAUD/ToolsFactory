import Pako from 'pako';
import {
  type ArrayProperty,
  type BoolProperty,
  type ByteProperty,
  type DoubleProperty,
  type EnumProperty,
  type FloatProperty,
  type Int64Property,
  type Int8Property,
  type IntProperty,
  type NameProperty,
  type ObjectProperty,
  type ObjectReference,
  type PropertiesMap,
  type Property,
  PropertyType,
  type Save,
  type SaveActor,
  type SaveBody,
  type SaveComponent,
  type SaveGrid,
  type SaveHeader,
  type SaveLevel,
  type SoftObjectProperty,
  type SoftObjectReference,
  type StrProperty,
  type StructProperty,
  type StructPropertyValueType,
  type Uint32Property,
  type Uint64Property,
  type Vec3,
  type Vec4
} from '~/types/save.type.ts';

export const ParsingStep = {
  PARSING_HEADER: {
    value: 0,
    key: 'PARSING_HEADER'
  },
  UNCOMPRESSING_SAVE: {
    value: 3,
    key: 'UNCOMPRESSING_SAVE'
  },
  READING_SAVE: {
    value: 30,
    key: 'READING_SAVE'
  }
} as const;

export type ParsingStepValue = typeof ParsingStep[keyof typeof ParsingStep];

export class SaveParser {
  private static readonly DOTNET_EPOCH_TICKS = 621355968000000000n;
  private static readonly TICKS_PER_MILLISECOND = 10000n;
  private static readonly UTF8_DECODER = new TextDecoder('utf-8');
  private static readonly UTF16_DECODER = new TextDecoder('utf-16le');
  private static readonly HEADER_V1 = 0x00000000;
  private static readonly HEADER_V2 = 0x22222222;

  private dataView: DataView = new DataView(new ArrayBuffer());
  private position = 0;

  public processFile(file: File, progressConsumer?: ((step: ParsingStepValue) => void)): Promise<Save> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        if (progressConsumer) {
          progressConsumer(ParsingStep.PARSING_HEADER);
        }

        this.dataView = new DataView(reader.result as ArrayBuffer);
        this.position = 0;

        try {
          const header = this.parseHeader();

          if (header.saveVersion < 29) {
            reject(new Error('The version of this save is not supported.'));
            return;
          }

          if (progressConsumer) {
            progressConsumer(ParsingStep.UNCOMPRESSING_SAVE);
          }

          await this.uncompressBody();

          if (progressConsumer) {
            progressConsumer(ParsingStep.READING_SAVE);
          }

          const body = this.parseBody(header);

          resolve({ header, body });
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error("An error occurred while processing file."));
      reader.readAsArrayBuffer(file);
    });
  }

  private parseHeader(): SaveHeader {
    const header: Partial<SaveHeader> = {};
    header.headerVersion = this.readUInt();
    header.saveVersion = this.readUInt();
    header.buildVersion = this.readUInt();

    if (header.headerVersion >= 14) {
      header.saveName = this.readString();
    }

    header.mapName = this.readString();
    header.mapOptions = this.readString()
      .split('?')
      .filter(s => !!s)
      .reduce((acc, pair) => {
        const [key, value = ''] = pair.split('=');
        acc[key] = value;

        return acc;
      }, {} as Record<string, string>);
    header.sessionName = this.readString();
    header.playTime = this.readUInt();
    header.date = this.dotNetTicksToDate(this.readULong());

    if (header.headerVersion >= 5) {
      header.visibility = this.readByte();
    }

    if (header.headerVersion >= 5) {
      header.editorObjectVersion = this.readUInt();
    }

    if (header.headerVersion >= 8) {
      header.modMetadata = this.readString();
      header.modFlags = this.readUInt();
    }

    if (header.headerVersion >= 10) {
      header.saveId = this.readString();
    }

    if (header.saveVersion >= 13) {
      header.partitioned = this.readBool();
      header.checksum = {
        valid: this.readBool(),
        hash: this.readBytes(16)
      };
      header.creativeMode = this.readBool();
    }

    return header as SaveHeader;
  }

  private async uncompressBody(): Promise<void> {
    const chunks = [];

    do {
      let compressionAlgorithm = 3;
      const packageFileTag = this.readUInt();
      const headerVersion = this.readUInt();
      const maxUncompressedChunkContentSize = this.readLong();

      if (headerVersion === SaveParser.HEADER_V2) {
        compressionAlgorithm = this.readByte();
      }

      const compressedLength = this.readLong();
      const uncompressedLength = this.readLong();
      const repeatCompressedLength = this.readLong();
      const repeatUncompressedLength = this.readLong();

      try {
        switch (compressionAlgorithm) {
          case 3:
            chunks.push(Pako.inflate(new Uint8Array(this.dataView.buffer, this.position, compressedLength)));
            break;
          default:
            throw new Error('Unsupported compression algorithm');
        }

        this.position += compressedLength;
      } catch (err) {
        throw new Error('An error occurred while uncompressing save: ' + err);
      }
    } while (this.position < this.dataView.byteLength);

    const blob = new Blob(chunks);
    const combinedBuffer = await blob.arrayBuffer();

    this.dataView = new DataView(combinedBuffer);
    this.position = 0;
  }

  private parseBody(header: SaveHeader): SaveBody {
    const body: Partial<SaveBody> = {};
    body.uncompressedSize = this.readLong();

    const gridCount = this.readInt();
    this.debugValue(this.readString(), 'None');
    this.debugValue(this.readInt(), 0);
    const hash1 = this.readUInt();
    this.debugValue(this.readInt(), 1);
    this.debugValue(this.readString(), 'None');
    const hash2 = this.readUInt();
    body.grids = {}

    for (let i = 1; i < gridCount; i++) {
      const grid: Partial<SaveGrid> = {};
      grid.name = this.readString();
      grid.size = this.readInt();
      grid.count = this.readInt();

      const nbLevels = this.readInt();

      if (nbLevels > 0) {
        grid.levels = {};
        for (let i = 0; i < nbLevels; i++) {
          grid.levels[this.readString()] = this.readUInt();
        }
      }

      body.grids[grid.name] = grid as SaveGrid;
    }

    const nbLevels = this.readInt();

    if (nbLevels > 0) {
      body.levels = [];
      for (let i = 0; i <= nbLevels; i++) {
        const level: Partial<SaveLevel> = {};
        level.name = i === nbLevels ? header.mapName : this.readString();
        const objectHeaderAndCollectableSize = header.saveVersion >= 41 ? this.readULong() : this.readUInt();
        const objectHeaderAndCollectablePosition = this.position;
        const objectHeaderCount = this.readUInt();

        if (objectHeaderCount > 0) {
          level.objects = [];
          for (let j = 0; j < objectHeaderCount; j++) {
            level.objects.push(this.readObjectHeader(header));
          }
        }

        if (i === nbLevels) {
          const extraLevelNamesCount = this.readUInt();

          if (extraLevelNamesCount > 0) {
            level.extraLevelNames = [];
            for (let j = 0; j < extraLevelNamesCount; j++) {
              level.extraLevelNames.push(this.readString());
            }
          }
        }

        if (this.position != objectHeaderAndCollectablePosition + objectHeaderAndCollectableSize) {
          level.collectables = [];
          const nbCollectables = this.readUInt()
          for (let j = 0; j < nbCollectables; j++) {
            level.collectables.push(this.readObjectReference());
          }
        }

        const objectsSize = header.saveVersion >= 41 ? this.readULong() : this.readUInt();
        const objectsCount = this.readUInt();

        if (objectsCount > 0 && level.objects) {
          for (let j = 0; j < objectsCount; j++) {
            this.readObject(header, level.objects[j]);
          }
        }

        if (i !== nbLevels) {
          level.saveVersion = this.readUInt();
        }

        if (i === nbLevels) {
          const extraLevelNamesCount = this.readUInt();

          if (extraLevelNamesCount > 0) {
            level.secondExtraLevelNames ??= [];
            for (let j = 0; j < extraLevelNamesCount; j++) {
              level.secondExtraLevelNames.push(this.readString());
            }
          }
        }

        const secondCollectablesCount = this.readUInt();
        if (secondCollectablesCount > 0) {
          level.secondCollectables = [];
          for (let j = 0; j < secondCollectablesCount; j++) {
            level.secondCollectables.push(this.readObjectReference());
          }
        }

        body.levels.push(level as SaveLevel); //Todo check if name already exists
      }

      console.log('Nb levels: ' + body.levels.length);
      console.log('Nb different levels: ' + new Set<string>(body.levels.map(l => l.name)).size);
    }

    return body as SaveBody;
  }

  private debugValue<T>(value: T, expected: T): void {
    if (value !== expected) {
      console.warn(`Read unexpected value: ${ value }, expected: ${ expected }`);
    }
  }

  private dotNetTicksToDate(ticks: number | string | bigint): Date {
    const ticksBigInt = BigInt(ticks);
    const ticksSinceUnixEpoch = ticksBigInt - SaveParser.DOTNET_EPOCH_TICKS;
    const msSinceUnixEpoch = ticksSinceUnixEpoch / SaveParser.TICKS_PER_MILLISECOND;
    return new Date(Number(msSinceUnixEpoch));
  }

  private dateToDotNetTicks(date: Date): bigint {
    const msSinceUnixEpoch = BigInt(date.getTime());
    const ticksSinceUnixEpoch = msSinceUnixEpoch * SaveParser.TICKS_PER_MILLISECOND;
    return ticksSinceUnixEpoch + SaveParser.DOTNET_EPOCH_TICKS;
  }

  private readByte(): number {
    return this.dataView.getUint8(this.position++);
  }

  private readBool(): boolean {
    return this.readInt() === 1;
  }

  private readInt(): number {
    const int = this.dataView.getInt32(this.position, true);
    this.position += 4;

    return int;
  }

  private readUInt(): number {
    const int = this.dataView.getUint32(this.position, true);
    this.position += 4;

    return int;
  }

  private readLong(): number {
    const int = this.dataView.getBigInt64(this.position, true);
    this.position += 8;

    return Number(int);
  }

  private readULong(): number {
    const int = this.dataView.getBigUint64(this.position, true);
    this.position += 8;

    return Number(int);
  }

  private readFloat(): number {
    const int = this.dataView.getFloat32(this.position, true);
    this.position += 4;

    return int;
  }

  private readDouble(): number {
    const int = this.dataView.getFloat64(this.position, true);
    this.position += 8;

    return int;
  }

  private readString(): string {
    let length = this.readInt();

    if (length === 0) {
      return '';
    }

    let bytes;
    let decoder;
    //UTF-16
    if (length < 0) {
      length = -length - 1;
      bytes = new Uint8Array(this.dataView.buffer, this.position, length * 2);
      decoder = SaveParser.UTF16_DECODER;
      length = length * 2 + 2;
    } else { //UTF-8
      length = length - 1;
      bytes = new Uint8Array(this.dataView.buffer, this.position, length);
      decoder = SaveParser.UTF8_DECODER;
      length = length + 1;
    }

    this.position += length;

    return decoder.decode(bytes);
  }

  private readBytes(length: number): number[] {
    const hex: number[] = [];

    for (let i = 0; i < length; i++) {
      hex.push(this.dataView.getUint8(this.position++));
    }

    return hex;
  }

  private readHex(length: number): string {
    const hex = [];

    for (let i = 0; i < length; i++) {
      hex.push(String.fromCharCode(this.dataView.getUint8(this.position++)));
    }

    return hex.join('');
  }

  private readObjectHeader(header: SaveHeader): Partial<SaveActor> | Partial<SaveComponent> {
    return this.readInt() ? this.readActorHeader(header) : this.readComponentHeader(header);
  }

  private readActorHeader(header: SaveHeader): Partial<SaveActor> {
    const actor: Partial<SaveActor> = {};
    actor.type = this.readString();
    actor.rootObject = this.readString();
    actor.instanceName = this.readString();

    if (header.saveVersion >= 51) {
      actor.flags = this.readUInt();
    }

    actor.needTransform = this.readBool();
    actor.rotation = this.readVec4();
    actor.translation = this.readVec3();
    actor.scale = this.readVec3();
    actor.wasPlacedInLevel = this.readBool();

    return actor;
  }

  private readComponentHeader(header: SaveHeader): Partial<SaveComponent> {
    const component: Partial<SaveComponent> = {};
    component.type = this.readString();
    component.rootObject = this.readString();
    component.instanceName = this.readString();

    if (header.saveVersion >= 51) {
      component.flags = this.readUInt();
    }

    component.parentActorName = this.readString();

    return component;
  }

  private readVec3(): Vec3 {
    return ({
      x: this.readFloat(),
      y: this.readFloat(),
      z: this.readFloat()
    });
  }

  private readVec3D(): Vec3 {
    return ({
      x: this.readDouble(),
      y: this.readDouble(),
      z: this.readDouble()
    });
  }

  private readVec4(): Vec4 {
    return {
      ...this.readVec3(),
      w: this.readFloat()
    }
  }

  private readObjectReference(): ObjectReference {
    return ({
      levelName: this.readString(),
      pathName: this.readString()
    });
  }

  private readSoftObjectReference(): SoftObjectReference {
    return ({
      instanceName: this.readString(),
      pathName: this.readString(),
      unknown: this.readString()
    });
  }

  private readObject(header: SaveHeader, object: Partial<SaveActor | SaveComponent>): void {
    if (header.saveVersion >= 41) {
      object.saveVersion = this.readUInt();
    }

    this.readUInt();

    return Object.hasOwn(object, 'needTransform') ? this.readActor(object, header) : this.readComponent(object, header);
  }

  private readActor(object: Partial<SaveActor>, header: SaveHeader): void {
    const size = this.readUInt();
    const startPosition = this.position;

    object.parent = this.readObjectReference();

    const componentCount = this.readUInt();
    if (componentCount > 0) {
      object.components = [];
      for (let i = 0; i < componentCount; i++) {
        object.components.push(this.readObjectReference());
      }
    }

    if (this.position === startPosition + size) {
      return;
    }

    object.properties = this.readPropertyMap(header);

    if (this.position !== startPosition + size) {
      //Todo read extra
      this.position = startPosition + size;
    }
  }

  private readComponent(object: Partial<SaveComponent>, header: SaveHeader): void {
    const size = this.readUInt();
    const startPosition = this.position;

    object.properties = this.readPropertyMap(header);
    this.readInt();

    if (this.position !== startPosition + size) {
      //Todo read extra
      this.position = startPosition + size;
    }
  }

  private readPropertyMap(header: SaveHeader): PropertiesMap {
    const properties: PropertiesMap = {};

    while (true) {
      const name = this.readString();
      if (name === 'None') {
        return properties;
      }

      properties[name] = this.readProperty(header);
    }
  }

  private readProperty(header: SaveHeader): Property {
    const type = this.readString();
    const payloadSize = this.readUInt();
    const index = this.readUInt();

    switch (type) {
      case PropertyType.Array: {
        const type = this.readString();
        this.readByte();
        const length = this.readUInt();
        let value;

        switch (type) {
          case PropertyType.Byte: {
            value = [];
            for (let i = 0; i < length; i++) {
              value.push(this.readByte());
            }
            break;
          }
          case PropertyType.Struct: {
            const propertyName = this.readString();
            const propertyType = this.readString();
            const size = this.readUInt();
            this.readInt();
            const elementType = this.readString();
            const uuid1 = this.readInt();
            const uuid2 = this.readInt();
            const uuid3 = this.readInt();
            const uuid4 = this.readInt();
            this.readByte();
            const subValue = this.readTypeData(elementType, header);

            value = {
              type: PropertyType.Struct,
              subtype: elementType,
              value: subValue
            } as StructProperty;
            break;
          }
          default:
            throw new Error(`Unsupported array type '${ type }'`);
        }

        return {
          type: PropertyType.Array,
          arrayType: type,
          value
        } as ArrayProperty;
      }
      case PropertyType.Bool: {
        const value = this.readByte() !== 0;
        this.readByte();
        return {
          type: PropertyType.Bool,
          value
        } as BoolProperty;
      }
      case PropertyType.Byte: {
        const type = this.readString();
        this.readByte();
        let value;

        if (type === "None") {
          value = this.readByte();
        } else {
          value = this.readString();
        }

        return {
          type: PropertyType.Byte,
          value
        } as ByteProperty;
      }
      case PropertyType.Enum: {
        const type = this.readString();
        this.readByte();

        return {
          type: PropertyType.Enum,
          name: type,
          value: this.readString()
        } as EnumProperty;
      }
      case PropertyType.Float: {
        this.readByte();

        return {
          type: PropertyType.Float,
          value: this.readFloat()
        } as FloatProperty;
      }
      case PropertyType.Double: {
        this.readByte();

        return {
          type: PropertyType.Double,
          value: this.readDouble()
        } as DoubleProperty;
      }
      case PropertyType.Int: {
        this.readByte();

        return {
          type: PropertyType.Int,
          value: this.readInt()
        } as IntProperty;
      }
      case PropertyType.Int8: {
        this.readByte();

        return {
          type: PropertyType.Int8,
          value: this.readByte()
        } as Int8Property;
      }
      case PropertyType.Uint32: {
        this.readByte();

        return {
          type: PropertyType.Uint32,
          value: this.readUInt()
        } as Uint32Property;
      }
      case PropertyType.Int64: {
        this.readByte();

        return {
          type: PropertyType.Int64,
          value: this.readLong()
        } as Int64Property;
      }
      case PropertyType.Uint64: {
        this.readByte();

        return {
          type: PropertyType.Uint64,
          value: this.readULong()
        } as Uint64Property;
      }
      case PropertyType.Name: {
        this.readByte();

        return {
          type: PropertyType.Name,
          value: this.readString()
        } as NameProperty;
      }
      case PropertyType.Object: {
        this.readByte();

        return {
          type: PropertyType.Object,
          value: this.readObjectReference()
        } as ObjectProperty;
      }
      case PropertyType.SoftObject: {
        this.readByte();

        return {
          type: PropertyType.SoftObject,
          value: this.readSoftObjectReference()
        } as SoftObjectProperty;
      }
      case PropertyType.Str: {
        this.readByte();

        return {
          type: PropertyType.Str,
          value: this.readString()
        } as StrProperty;
      }
      case PropertyType.Struct: {
        const type = this.readString();
        this.readLong();
        this.readLong();
        this.readByte();
        const value = this.readTypeData(type, header);

        return {
          type: PropertyType.Struct,
          subtype: type,
          value
        } as StructProperty;
      }
      default: {
        throw new Error(`Unsupported property '${ type }'`);
      }
    }
  }

  private readTypeData(type: string, header: SaveHeader): StructPropertyValueType {
    switch (type) {
      case "InventoryStack":
      case "SpawnData":
        return this.readPropertyMap(header);
      case "Vector":
        return header.saveVersion >= 41 ? this.readVec3D() : this.readVec3();
      case "LinearColor":
      case "BlueprintCategoryRecord":
      case "BlueprintSubCategoryRecord":
      case "DroneTripInformation":
      case "FactoryCustomizationColorSlot":
      case "FeetOffset":
      case "FGCachedConnectedWire":
      case "FGDroneFuelRuntimeData":
      case "GCheckmarkUnlockData":
      case "GlobalColorPreset":
      case "HardDriveData":
      case "HighlightedMarkerPair":
      case "Hotbar":
      case "ItemAmount":
      case "MapMarker":
      case "MessageData":
      case "MiniGameResult":
      case "PhaseCost":
      case "PrefabIconElementSaveData":
      case "PrefabTextElementSaveData":
      case "ProjectAssemblyLaunchSequenceValue":
      case "ResearchData":
      case "ResearchTime":
      case "ResourceSinkHistory":
      case "ScannableObjectData":
      case "ScannableResourcePair":
      case "SchematicCost":
      case "ShoppingListBlueprintEntry":
      case "ShoppingListClassEntry":
      case "ShoppingListRecipeEntry":
      case "SplinePointData":
      case "SplitterSortRule":
      case "SubCategoryMaterialDefault":
      case "TimeTableStop":
      case "WireInstance":
      default:
        throw new Error(`Unsupported typed property '${ type }'`);
    }
  }
}