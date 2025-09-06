import Pako from 'pako';
import type { Save, SaveBody, SaveGrid, SaveHeader, SaveLevel } from '~/types/save.type.ts';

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

          const body = this.parseBody();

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
}