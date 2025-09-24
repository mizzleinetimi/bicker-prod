declare module '@breezystack/lamejs' {
  export class Mp3Encoder {
    constructor(channels: number, sampleRate: number, bitRate: number);
    encodeBuffer(left: Int16Array, right?: Int16Array): ArrayBuffer;
    flush(): ArrayBuffer;
  }
  
  export default {
    Mp3Encoder
  };
}