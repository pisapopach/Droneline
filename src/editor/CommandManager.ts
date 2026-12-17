import type { FrontlineState } from '../utils/frontlineEngine';

export interface EditorCommand {
  readonly label: string;
  execute(): void;
  undo(): void;
}

export interface EditorHistorySnapshot {
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
  undoLabel: string | null;
  redoLabel: string | null;
}

export function cloneFrontlineStateSnapshot(state: FrontlineState): FrontlineState {
  return {
    ...state,
    uaFreshPatches: state.uaFreshPatches.map((p) => ({ ...p })),
    waves: state.waves.map((w) => ({ ...w })),
    postCaptureRecords: state.postCaptureRecords.map((r) => ({ ...r })),
  };
}

export class CaptureFrontlineCommand implements EditorCommand {
  readonly label: string;
  private readonly prevState: FrontlineState;
  private readonly nextState: FrontlineState;
  private readonly applyState: (state: FrontlineState) => void;
  private skipFirstApply: boolean;

  constructor(
    prevState: FrontlineState,
    nextState: FrontlineState,
    applyState: (state: FrontlineState) => void,
    faction: 'blue' | 'red',
  ) {
    this.prevState = cloneFrontlineStateSnapshot(prevState);
    this.nextState = cloneFrontlineStateSnapshot(nextState);
    this.applyState = applyState;
    this.skipFirstApply = false;
    this.label = faction === 'blue' ? 'Наступление ВСУ' : 'Наступление ВС РФ';
  }

  execute(): void {
    if (this.skipFirstApply) {
      this.skipFirstApply = false;
      return;
    }
    this.applyState(cloneFrontlineStateSnapshot(this.nextState));
  }

  undo(): void {
    this.applyState(cloneFrontlineStateSnapshot(this.prevState));
  }
}

export class CommandManager {
  static readonly MAX_HISTORY = 50;

  private undoStack: EditorCommand[] = [];
  private redoStack: EditorCommand[] = [];
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  execute(cmd: EditorCommand): void {
    cmd.execute();
    this.undoStack.push(cmd);
    if (this.undoStack.length > CommandManager.MAX_HISTORY) {
      this.undoStack.splice(0, this.undoStack.length - CommandManager.MAX_HISTORY);
    }
    this.redoStack.length = 0;
    this.notify();
  }

  undo(): boolean {
    const cmd = this.undoStack.pop();
    if (!cmd) return false;
    cmd.undo();
    this.redoStack.push(cmd);
    if (this.redoStack.length > CommandManager.MAX_HISTORY) {
      this.redoStack.splice(0, this.redoStack.length - CommandManager.MAX_HISTORY);
    }
    this.notify();
    return true;
  }

  redo(): boolean {
    const cmd = this.redoStack.pop();
    if (!cmd) return false;
    cmd.execute();
    this.undoStack.push(cmd);
    if (this.undoStack.length > CommandManager.MAX_HISTORY) {
      this.undoStack.splice(0, this.undoStack.length - CommandManager.MAX_HISTORY);
    }
    this.notify();
    return true;
  }

  clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.notify();
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  getSnapshot(): EditorHistorySnapshot {
    const lastUndo = this.undoStack[this.undoStack.length - 1];
    const lastRedo = this.redoStack[this.redoStack.length - 1];
    return {
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      undoCount: this.undoStack.length,
      redoCount: this.redoStack.length,
      undoLabel: lastUndo ? lastUndo.label : null,
      redoLabel: lastRedo ? lastRedo.label : null,
    };
  }
}
