import type { EngineRequest, EngineResult } from '../types/game';
import { solveTeam } from './scorer';

self.onmessage = (event: MessageEvent<EngineRequest>) => {
  const result: EngineResult = solveTeam(event.data);
  self.postMessage(result);
};
