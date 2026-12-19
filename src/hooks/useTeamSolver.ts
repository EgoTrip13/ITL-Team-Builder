import { useEffect, useRef, useState } from 'react';
import { solveTeam } from '../engine/scorer';
import type {
  EngineRequest,
  EngineResult,
  ExtendedElement,
  Invoker,
  Titan,
  UserRoster,
} from '../types/game';
import { ENCOUNTERS, GEAR_RULES } from '../store/useRosterStore';

interface UseTeamSolverParams {
  encounterId: string;
  stageId?: string;
  activeElement: ExtendedElement;
  roster: UserRoster;
  invokers: Invoker[];
  titans: Titan[];
  pinnedInvokerIds: string[];
  bannedInvokerIds: string[];
  bannedTitanIds: string[];
}

export function useTeamSolver({
  encounterId,
  stageId,
  activeElement,
  roster,
  invokers,
  titans,
  pinnedInvokerIds,
  bannedInvokerIds,
  bannedTitanIds,
}: UseTeamSolverParams) {
  const workerRef = useRef<Worker | null>(null);
  const [result, setResult] = useState<EngineResult | null>(null);
  const [isComputing, setIsComputing] = useState(false);

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    const worker = new Worker(new URL('../engine/worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<EngineResult>) => {
      setResult(event.data);
      setIsComputing(false);
    };
    worker.onerror = () => {
      setIsComputing(false);
    };
    workerRef.current = worker;

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const request: EngineRequest = {
      encounterId,
      stageId,
      activeElement,
      roster,
      pinnedInvokerIds,
      bannedInvokerIds,
      bannedTitanIds,
      invokers,
      titans,
      encounters: ENCOUNTERS,
      gearRules: GEAR_RULES,
    };

    if (workerRef.current) {
      setIsComputing(true);
      workerRef.current.postMessage(request);
    } else {
      setResult(solveTeam(request));
      setIsComputing(false);
    }
  }, [encounterId, stageId, activeElement, roster, invokers, titans, pinnedInvokerIds, bannedInvokerIds, bannedTitanIds]);

  return { result, isComputing };
}
