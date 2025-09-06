import { SaveParser } from '~/script/SaveParser.ts';

self.onmessage = async (e: MessageEvent<File>) => {
  try {
    const resultPayload = await new SaveParser().processFile(e.data, progress => self.postMessage({ type: 'progress', payload: progress }));
    self.postMessage({ type: 'result', payload: resultPayload });
  } catch (error) {
    self.postMessage({ type: 'error', payload: (error as Error).message });
  }
};