export type PyTypeName =
  | 'int'
  | 'float'
  | 'str'
  | 'bool'
  | 'NoneType'
  | 'list'
  | 'dict'
  | 'tuple'
  | 'function';

export interface DictEntrySnapshot {
  keyDisplay: string;
  keyId: number;
  valueId: number;
}

export interface PyObjectSnapshot {
  id: number;
  type: PyTypeName;
  mutable: boolean;
  display: string;
  // For container objects so UI can inspect elements and draw inner references
  items?: number[];
  entries?: DictEntrySnapshot[];
  functionParams?: string;
}

export interface VariableBinding {
  name: string;
  objectId: number;
  changed?: boolean;
}

export interface StackFrameSnapshot {
  id: string;
  name: string;
  isGlobal: boolean;
  bindings: VariableBinding[];
  returnValueId?: number | null;
  returning?: boolean;
}

export interface ExecutionError {
  line: number;
  type: string;
  message: string;
  beginnerTip: string;
}

export interface ExecutionStep {
  stepIndex: number;
  line: number;
  nextLine?: number;
  event: 'start' | 'line' | 'call' | 'return' | 'exception';
  frames: StackFrameSnapshot[];
  objects: Record<number, PyObjectSnapshot>;
  stdout: string[];
  changedObjectIds: number[];
  changedBindings: string[]; // `${frameId}:${varName}`
  explanation: string;
  error?: ExecutionError;
}

export interface ExecutionResult {
  steps: ExecutionStep[];
  stdout: string[];
  error?: ExecutionError;
  truncated?: boolean;
}
