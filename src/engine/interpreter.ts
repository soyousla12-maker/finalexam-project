import { PySyntaxError } from './lexer';
import { AssignTarget, CallArg, Expr, ParamDef, parseProgram, Stmt } from './parser';
import {
  DictEntrySnapshot,
  ExecutionError,
  ExecutionResult,
  ExecutionStep,
  PyObjectSnapshot,
  PyTypeName,
  StackFrameSnapshot,
} from './types';

const MAX_STEPS = 500;
const MAX_CALL_DEPTH = 40;

type HeapVal =
  | { type: 'int'; value: number }
  | { type: 'float'; value: number }
  | { type: 'str'; value: string }
  | { type: 'bool'; value: boolean }
  | { type: 'NoneType'; value: null }
  | { type: 'list'; items: number[] }
  | { type: 'tuple'; items: number[] }
  | { type: 'dict'; entries: { keyId: number; valueId: number }[] }
  | {
      type: 'function';
      name: string;
      params: ParamDef[];
      defaults: Record<string, number>; // paramName -> objectId evaluated at def time!
      body: Stmt[] | Expr;
      isLambda: boolean;
      closure: RuntimeFrame[];
      localNames: Set<string>;
      globalNames: Set<string>;
    };

interface HeapObj {
  id: number;
  val: HeapVal;
}

interface RuntimeFrame {
  id: string;
  name: string;
  isGlobal: boolean;
  locals: Map<string, number>;
  returnValueId?: number | null;
  returning?: boolean;
  globalNames?: Set<string>;
}

class ReturnSignal {
  constructor(public valueId: number) {}
}
class BreakSignal {}
class ContinueSignal {}

class PyRuntimeError extends Error {
  errorType: string;
  line: number;
  beginnerTip: string;

  constructor(errorType: string, message: string, line: number, beginnerTip: string) {
    super(`${errorType}: ${message}`);
    this.errorType = errorType;
    this.line = line;
    this.beginnerTip = beginnerTip;
  }
}

export function executePython(source: string): ExecutionResult {
  let ast: Stmt[];
  try {
    ast = parseProgram(source);
  } catch (err) {
    if (err instanceof PySyntaxError) {
      const error: ExecutionError = {
        line: err.line,
        type: 'SyntaxError',
        message: err.message,
        beginnerTip: err.beginnerTip,
      };
      return {
        steps: [
          {
            stepIndex: 0,
            line: err.line,
            event: 'exception',
            frames: [{ id: 'global', name: 'Global (전역 공간)', isGlobal: true, bindings: [] }],
            objects: {},
            stdout: [],
            changedObjectIds: [],
            changedBindings: [],
            explanation: err.beginnerTip,
            error,
          },
        ],
        stdout: [],
        error,
      };
    }
    throw err;
  }

  const vm = new PythonVM(ast);
  return vm.run();
}

class PythonVM {
  private ast: Stmt[];
  private nextId = 101;
  private heap = new Map<number, HeapObj>();
  private noneId: number;
  private trueId: number;
  private falseId: number;

  private globalFrame: RuntimeFrame;
  private frames: RuntimeFrame[];
  private stdout: string[] = [];
  private steps: ExecutionStep[] = [];
  private truncated = false;
  private frameCounter = 0;

  private pendingChangedObjs = new Set<number>();
  private pendingChangedBindings = new Set<string>();

  constructor(ast: Stmt[]) {
    this.ast = ast;
    this.noneId = this.alloc({ type: 'NoneType', value: null }, false);
    this.trueId = this.alloc({ type: 'bool', value: true }, false);
    this.falseId = this.alloc({ type: 'bool', value: false }, false);

    this.globalFrame = {
      id: 'global',
      name: 'Global (전역 공간)',
      isGlobal: true,
      locals: new Map(),
    };
    this.frames = [this.globalFrame];
  }

  private alloc(val: HeapVal, markChanged = true): number {
    const id = this.nextId++;
    this.heap.set(id, { id, val });
    if (markChanged) {
      this.pendingChangedObjs.add(id);
    }
    return id;
  }

  private getObj(id: number): HeapObj {
    const obj = this.heap.get(id);
    if (!obj) {
      throw new PyRuntimeError('RuntimeError', `Invalid object #${id}`, 1, '내부 객체 참조 오류가 발생했어요.');
    }
    return obj;
  }

  private isMutable(type: PyTypeName): boolean {
    return type === 'list' || type === 'dict';
  }

  private formatObjShort(id: number, depth = 0): string {
    const obj = this.getObj(id);
    const v = obj.val;
    if (depth > 3) return '...';
    switch (v.type) {
      case 'int':
      case 'float':
        return String(v.value);
      case 'bool':
        return v.value ? 'True' : 'False';
      case 'NoneType':
        return 'None';
      case 'str':
        return `'${v.value}'`;
      case 'list':
        return `[${v.items.map((item) => this.formatObjShort(item, depth + 1)).join(', ')}]`;
      case 'tuple':
        if (v.items.length === 1) {
          return `(${this.formatObjShort(v.items[0], depth + 1)},)`;
        }
        return `(${v.items.map((item) => this.formatObjShort(item, depth + 1)).join(', ')})`;
      case 'dict':
        return `{${v.entries
          .map(
            (e) =>
              `${this.formatObjShort(e.keyId, depth + 1)}: ${this.formatObjShort(
                e.valueId,
                depth + 1
              )}`
          )
          .join(', ')}}`;
      case 'function': {
        const paramsStr = v.params
          .map((p) => {
            if (p.kind === 'vararg') return `*${p.name}`;
            if (p.kind === 'kwarg') return `**${p.name}`;
            if (p.defaultExpr) return `${p.name}=...`;
            return p.name;
          })
          .join(', ');
        return `func ${v.name}(${paramsStr})`;
      }
    }
  }

  private formatForPrint(id: number): string {
    const v = this.getObj(id).val;
    if (v.type === 'str') return v.value;
    return this.formatObjShort(id);
  }

  private snapshot(
    line: number,
    event: ExecutionStep['event'],
    explanation: string,
    nextLine?: number,
    error?: ExecutionError
  ) {
    if (this.steps.length >= MAX_STEPS) {
      this.truncated = true;
      throw new PyRuntimeError(
        'StepLimitError',
        `Execution exceeded ${MAX_STEPS} steps`,
        line,
        `실행 단계가 ${MAX_STEPS}단계를 넘었어요! 무한 루프(while)나 너무 깊은 재귀가 있는지 확인해 주세요.`
      );
    }

    const reachable = new Set<number>();
    const visit = (objId: number) => {
      if (reachable.has(objId)) return;
      reachable.add(objId);
      const obj = this.heap.get(objId);
      if (!obj) return;
      const v = obj.val;
      if (v.type === 'list' || v.type === 'tuple') {
        v.items.forEach(visit);
      } else if (v.type === 'dict') {
        v.entries.forEach((e) => {
          visit(e.keyId);
          visit(e.valueId);
        });
      } else if (v.type === 'function') {
        Object.values(v.defaults).forEach(visit);
      }
    };

    const frameSnapshots: StackFrameSnapshot[] = this.frames.map((frame) => {
      const bindings = Array.from(frame.locals.entries()).map(([name, objectId]) => {
        visit(objectId);
        const key = `${frame.id}:${name}`;
        return {
          name,
          objectId,
          changed: this.pendingChangedBindings.has(key),
        };
      });
      if (frame.returnValueId !== undefined && frame.returnValueId !== null) {
        visit(frame.returnValueId);
      }
      return {
        id: frame.id,
        name: frame.name,
        isGlobal: frame.isGlobal,
        bindings,
        returnValueId: frame.returnValueId,
        returning: frame.returning,
      };
    });

    const objects: Record<number, PyObjectSnapshot> = {};
    for (const id of reachable) {
      const obj = this.heap.get(id);
      if (!obj) continue;
      const v = obj.val;
      const snap: PyObjectSnapshot = {
        id,
        type: v.type,
        mutable: this.isMutable(v.type),
        display: this.formatObjShort(id),
      };
      if (v.type === 'list' || v.type === 'tuple') {
        snap.items = [...v.items];
      } else if (v.type === 'dict') {
        const entries: DictEntrySnapshot[] = v.entries.map((e) => ({
          keyDisplay: this.formatObjShort(e.keyId),
          keyId: e.keyId,
          valueId: e.valueId,
        }));
        snap.entries = entries;
      } else if (v.type === 'function') {
        snap.functionParams = v.params
          .map((p) => {
            if (p.kind === 'vararg') return `*${p.name}`;
            if (p.kind === 'kwarg') return `**${p.name}`;
            if (p.defaultExpr && v.defaults[p.name] !== undefined) {
              return `${p.name}=${this.formatObjShort(v.defaults[p.name])}`;
            }
            return p.name;
          })
          .join(', ');
      }
      objects[id] = snap;
    }

    this.steps.push({
      stepIndex: this.steps.length,
      line,
      nextLine,
      event,
      frames: frameSnapshots,
      objects,
      stdout: [...this.stdout],
      changedObjectIds: Array.from(this.pendingChangedObjs),
      changedBindings: Array.from(this.pendingChangedBindings),
      explanation,
      error,
    });

    this.pendingChangedObjs.clear();
    this.pendingChangedBindings.clear();
  }

  run(): ExecutionResult {
    if (this.ast.length === 0) {
      return { steps: [], stdout: [] };
    }
    try {
      this.execBlock(this.ast, this.globalFrame);
      return {
        steps: this.steps,
        stdout: [...this.stdout],
        truncated: this.truncated,
      };
    } catch (err) {
      if (err instanceof PyRuntimeError) {
        const error: ExecutionError = {
          line: err.line,
          type: err.errorType,
          message: err.message,
          beginnerTip: err.beginnerTip,
        };
        if (!this.truncated) {
          this.snapshot(err.line, 'exception', err.beginnerTip, undefined, error);
        }
        return {
          steps: this.steps,
          stdout: [...this.stdout],
          error,
          truncated: this.truncated,
        };
      }
      throw err;
    }
  }

  private execBlock(stmts: Stmt[], frame: RuntimeFrame) {
    for (let i = 0; i < stmts.length; i++) {
      const stmt = stmts[i];
      const nextStmtLine = i + 1 < stmts.length ? stmts[i + 1].line : undefined;
      this.execStmt(stmt, frame, nextStmtLine);
    }
  }

  private execStmt(stmt: Stmt, frame: RuntimeFrame, nextLine?: number) {
    switch (stmt.kind) {
      case 'pass':
        this.snapshot(stmt.line, 'line', 'pass 문을 지나갑니다. (아무 작업도 하지 않아요)', nextLine);
        return;
      case 'break':
        this.snapshot(stmt.line, 'line', 'break를 만나 현재 반복문을 즉시 빠져나갑니다.');
        throw new BreakSignal();
      case 'continue':
        this.snapshot(stmt.line, 'line', 'continue를 만나 이번 반복의 나머지를 건너뛰고 다음 차례로 이동합니다.');
        throw new ContinueSignal();
      case 'global':
        stmt.names.forEach((n) => frame.globalNames?.add(n));
        this.snapshot(
          stmt.line,
          'line',
          `global 선언: 이 함수 안에서는 '${stmt.names.join(', ')}'를 바깥(Global) 변수로 직접 사용해요.`,
          nextLine
        );
        return;

      case 'def': {
        const defaults: Record<string, number> = {};
        for (const p of stmt.params) {
          if (p.defaultExpr) {
            defaults[p.name] = this.evalExpr(p.defaultExpr, frame);
          }
        }
        const { localNames, globalNames } = collectScopeNames(stmt.body, stmt.params);
        const fnId = this.alloc({
          type: 'function',
          name: stmt.name,
          params: stmt.params,
          defaults,
          body: stmt.body,
          isLambda: false,
          closure: [...this.frames],
          localNames,
          globalNames,
        });
        this.bindVariable(frame, stmt.name, fnId);

        const defaultEntries = Object.entries(defaults);
        const mutableDefaultNote = defaultEntries.some(([, id]) =>
          this.isMutable(this.getObj(id).val.type)
        )
          ? ` ⚠️ 참고: 기본값(${defaultEntries
              .map(([k, id]) => `${k}=${this.formatObjShort(id)}`)
              .join(', ')})은 함수가 정의되는 지금 딱 한 번만 만들어져요!`
          : '';
        this.snapshot(
          stmt.line,
          'line',
          `함수 '${stmt.name}(${stmt.params
            .map((p) => (p.kind === 'vararg' ? `*${p.name}` : p.kind === 'kwarg' ? `**${p.name}` : p.name))
            .join(', ')})'를 정의해 등록했어요.${mutableDefaultNote}`,
          nextLine
        );
        return;
      }

      case 'return': {
        const valId = stmt.value ? this.evalExpr(stmt.value, frame) : this.noneId;
        frame.returnValueId = valId;
        frame.returning = true;
        this.snapshot(
          stmt.line,
          'return',
          `함수 '${frame.name}'이(가) ${this.formatObjShort(valId)} 값을 반환하며 종료합니다. 이 함수의 지역변수는 이제 정리돼요.`,
          undefined
        );
        throw new ReturnSignal(valId);
      }

      case 'assign': {
        const rhsId = this.evalExpr(stmt.value, frame);
        const explanation = this.assignToTarget(stmt.target, rhsId, frame, stmt.line);
        this.snapshot(stmt.line, 'line', explanation, nextLine);
        return;
      }

      case 'augassign': {
        const rhsId = this.evalExpr(stmt.value, frame);
        const explanation = this.applyAugAssign(stmt.target, stmt.op, rhsId, frame, stmt.line);
        this.snapshot(stmt.line, 'line', explanation, nextLine);
        return;
      }

      case 'if': {
        let matched = false;
        for (const branch of stmt.branches) {
          const condId = this.evalExpr(branch.test, frame);
          const truth = this.isTruthy(condId);
          this.snapshot(
            branch.test.line,
            'line',
            `조건 검사: 결과가 ${truth ? 'True (참)' : 'False (거짓)'}이므로 ${
              truth ? '안쪽 블록으로 들어갑니다.' : '다음 조건으로 넘어갑니다.'
            }`,
            truth && branch.body.length > 0 ? branch.body[0].line : undefined
          );
          if (truth) {
            matched = true;
            this.execBlock(branch.body, frame);
            break;
          }
        }
        if (!matched && stmt.elseBody) {
          this.snapshot(
            stmt.elseBody[0]?.line ?? stmt.line,
            'line',
            '앞선 조건이 모두 거짓이라 else 블록을 실행합니다.',
            stmt.elseBody[0]?.line
          );
          this.execBlock(stmt.elseBody, frame);
        }
        return;
      }

      case 'for': {
        const iterId = this.evalExpr(stmt.iter, frame);
        const itemIds = this.toIterableIds(iterId, stmt.line);
        if (itemIds.length === 0) {
          this.snapshot(stmt.line, 'line', '반복할 항목이 비어 있어 for 문을 건너뜁니다.', nextLine);
          return;
        }
        for (let idx = 0; idx < itemIds.length; idx++) {
          const itemId = itemIds[idx];
          const assignMsg = this.assignToTarget(stmt.target, itemId, frame, stmt.line);
          this.snapshot(
            stmt.line,
            'line',
            `반복 ${idx + 1}/${itemIds.length}회차: ${assignMsg}`,
            stmt.body[0]?.line
          );
          try {
            this.execBlock(stmt.body, frame);
          } catch (sig) {
            if (sig instanceof ContinueSignal) continue;
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
        return;
      }

      case 'while': {
        let loopCount = 0;
        while (true) {
          const condId = this.evalExpr(stmt.test, frame);
          const truth = this.isTruthy(condId);
          loopCount++;
          this.snapshot(
            stmt.line,
            'line',
            `while 조건 검사 (${loopCount}회차): ${truth ? '참(True)이라 본문을 실행합니다.' : '거짓(False)이라 반복을 종료합니다.'}`,
            truth ? stmt.body[0]?.line : nextLine
          );
          if (!truth) break;
          try {
            this.execBlock(stmt.body, frame);
          } catch (sig) {
            if (sig instanceof ContinueSignal) continue;
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
        return;
      }

      case 'expr': {
        const prevStdoutLen = this.stdout.length;
        const valId = this.evalExpr(stmt.expr, frame);
        let msg = `표현식 실행 완료 (결과: ${this.formatObjShort(valId)}).`;
        if (this.stdout.length > prevStdoutLen) {
          const printed = this.stdout.slice(prevStdoutLen).join(' / ');
          msg = `화면에 "${printed}" 를 출력했어요.`;
        } else if (stmt.expr.kind === 'call') {
          msg = `함수/메서드 호출이 완료되었어요.`;
        }
        this.snapshot(stmt.line, 'line', msg, nextLine);
        return;
      }
    }
  }

  private bindVariable(frame: RuntimeFrame, name: string, objId: number) {
    if (!frame.isGlobal && frame.globalNames?.has(name)) {
      this.globalFrame.locals.set(name, objId);
      this.pendingChangedBindings.add(`${this.globalFrame.id}:${name}`);
    } else {
      frame.locals.set(name, objId);
      this.pendingChangedBindings.add(`${frame.id}:${name}`);
    }
  }

  private assignToTarget(
    target: AssignTarget,
    rhsId: number,
    frame: RuntimeFrame,
    line: number
  ): string {
    if (target.kind === 'var') {
      const prevId = frame.locals.get(target.name);
      this.bindVariable(frame, target.name, rhsId);
      const rhsObj = this.getObj(rhsId);
      const isAliasing =
        this.isMutable(rhsObj.val.type) &&
        this.countRefs(rhsId) > 1 &&
        prevId !== rhsId;
      if (isAliasing) {
        return `'${target.name}' 이름표가 기존 ${rhsObj.val.type} 객체 #${rhsId} (${this.formatObjShort(
          rhsId
        )})를 함께 가리키도록 연결했어요! (공유 참조)`;
      }
      return `'${target.name}' 이름표가 #${rhsId} (${this.formatObjShort(rhsId)})를 가리키도록 저장했어요.`;
    }

    if (target.kind === 'subscript') {
      const containerId = this.evalExpr(target.object, frame);
      const keyId = this.evalExpr(target.index, frame);
      const container = this.getObj(containerId);

      if (container.val.type === 'list') {
        const idx = this.resolveListIndex(container.val.items.length, keyId, line);
        container.val.items[idx] = rhsId;
        this.pendingChangedObjs.add(containerId);
        return `리스트 #${containerId}의 [${idx}]번 칸 값을 ${this.formatObjShort(rhsId)}로 직접 수정했어요!`;
      }
      if (container.val.type === 'dict') {
        const existed = this.setDictEntry(container.val.entries, keyId, rhsId, line);
        this.pendingChangedObjs.add(containerId);
        return `딕셔너리 #${containerId}의 키 ${this.formatObjShort(keyId)} 값을 ${this.formatObjShort(
          rhsId
        )}로 ${existed ? '수정' : '새로 추가'}했어요!`;
      }
      throw new PyRuntimeError(
        'TypeError',
        `'${container.val.type}' object does not support item assignment`,
        line,
        `${container.val.type} 자료형은 수정할 수 없는(불변) 객체라서 인덱스로 값을 바꿀 수 없어요!`
      );
    }

    // Tuple / multiple unpacking
    const rhsIds = this.toIterableIds(rhsId, line);
    if (rhsIds.length !== target.elements.length) {
      throw new PyRuntimeError(
        'ValueError',
        `expected ${target.elements.length} values to unpack, got ${rhsIds.length}`,
        line,
        `언패킹할 변수 개수(${target.elements.length}개)와 오른쪽 값 개수(${rhsIds.length}개)가 서로 달라요!`
      );
    }
    const msgs: string[] = [];
    for (let i = 0; i < target.elements.length; i++) {
      msgs.push(this.assignToTarget(target.elements[i], rhsIds[i], frame, line));
    }
    if (
      target.elements.length === 2 &&
      target.elements[0].kind === 'var' &&
      target.elements[1].kind === 'var'
    ) {
      return `동시 대입(언패킹): '${target.elements[0].name}' → ${this.formatObjShort(
        rhsIds[0]
      )}, '${target.elements[1].name}' → ${this.formatObjShort(rhsIds[1])} 로 연결했어요.`;
    }
    return msgs.join(' ');
  }

  private applyAugAssign(
    target: AssignTarget,
    op: string,
    rhsId: number,
    frame: RuntimeFrame,
    line: number
  ): string {
    const baseOp = op.slice(0, -1); // '+=' -> '+'
    if (target.kind === 'var') {
      const currentId = this.lookupName(target.name, frame, line);
      const currentObj = this.getObj(currentId);
      // In Python, list += other mutates list in-place!
      if (baseOp === '+' && currentObj.val.type === 'list') {
        const more = this.toIterableIds(rhsId, line);
        currentObj.val.items.push(...more);
        this.pendingChangedObjs.add(currentId);
        return `리스트 #${currentId}에 += 로 항목을 직접 이어 붙였어요!`;
      }
      const nextId = this.evalBinaryOp(baseOp, currentId, rhsId, line);
      this.bindVariable(frame, target.name, nextId);
      return `'${target.name}'에 ${op} 연산을 적용해 ${this.formatObjShort(nextId)}를 가리키게 했어요.`;
    }

    if (target.kind === 'subscript') {
      const containerId = this.evalExpr(target.object, frame);
      const keyId = this.evalExpr(target.index, frame);
      const container = this.getObj(containerId);
      if (container.val.type === 'list') {
        const idx = this.resolveListIndex(container.val.items.length, keyId, line);
        const curId = container.val.items[idx];
        const nextId = this.evalBinaryOp(baseOp, curId, rhsId, line);
        container.val.items[idx] = nextId;
        this.pendingChangedObjs.add(containerId);
        return `리스트 #${containerId}[${idx}] 값을 ${op}로 ${this.formatObjShort(nextId)}로 바꿨어요.`;
      }
      if (container.val.type === 'dict') {
        const found = this.findDictEntry(container.val.entries, keyId);
        if (!found) {
          throw new PyRuntimeError(
            'KeyError',
            `${this.formatObjShort(keyId)}`,
            line,
            `딕셔너리에 ${this.formatObjShort(keyId)} 키가 아직 없어서 ${op}를 할 수 없어요! 먼저 초기값을 넣거나 .get()을 써보세요.`
          );
        }
        const nextId = this.evalBinaryOp(baseOp, found.valueId, rhsId, line);
        found.valueId = nextId;
        this.pendingChangedObjs.add(containerId);
        return `딕셔너리 #${containerId}[${this.formatObjShort(keyId)}] 값을 ${this.formatObjShort(nextId)}로 업데이트했어요.`;
      }
    }

    throw new PyRuntimeError('SyntaxError', 'Invalid augmented assignment target', line, '잘못된 복합 대입 대상이에요.');
  }

  private countRefs(targetId: number): number {
    let count = 0;
    for (const f of this.frames) {
      for (const id of f.locals.values()) {
        if (id === targetId) count++;
      }
    }
    return count;
  }

  private lookupName(name: string, frame: RuntimeFrame, line: number): number {
    // If local to this frame (or globalNames says global)
    const activeObj = this.findFunctionLocalScope(frame);
    if (!frame.isGlobal && frame.globalNames?.has(name)) {
      if (this.globalFrame.locals.has(name)) {
        return this.globalFrame.locals.get(name)!;
      }
      throw new PyRuntimeError(
        'NameError',
        `name '${name}' is not defined`,
        line,
        `global로 선언한 변수 '${name}'가 전역(Global) 공간에 아직 정의되지 않았어요.`
      );
    }

    if (frame.locals.has(name)) {
      return frame.locals.get(name)!;
    }

    if (activeObj && activeObj.localNames.has(name) && !activeObj.globalNames.has(name)) {
      throw new PyRuntimeError(
        'UnboundLocalError',
        `cannot access local variable '${name}' where it is not associated with a value`,
        line,
        `함수 안에서 '${name} = ...'로 값을 대입했기 때문에 파이썬은 '${name}'을 지역변수로 간주해요. 바깥 값을 읽어오려면 매개변수로 전달하거나 global을 써야 해요!`
      );
    }

    if (activeObj) {
      for (let i = activeObj.closure.length - 1; i >= 0; i--) {
        const f = activeObj.closure[i];
        if (f.locals.has(name)) return f.locals.get(name)!;
      }
    }

    if (this.globalFrame.locals.has(name)) {
      return this.globalFrame.locals.get(name)!;
    }

    if (BUILTINS.has(name)) {
      // Builtins handled dynamically in call or returned as sentinel? Return error if used as plain value unless supported
      throw new PyRuntimeError(
        'NameError',
        `builtin '${name}' must be called with ()`,
        line,
        `'${name}'은 파이썬 내장 함수예요. ${name}(...) 처럼 괄호와 함께 호출해 주세요.`
      );
    }

    throw new PyRuntimeError(
      'NameError',
      `name '${name}' is not defined`,
      line,
      `변수나 함수 '${name}'이(가) 아직 정의되지 않았어요. 철자가 맞는지, 먼저 값을 넣었는지 확인해 주세요.`
    );
  }

  private currentFnInfo = new Map<string, Extract<HeapVal, { type: 'function' }>>();

  private findFunctionLocalScope(frame: RuntimeFrame) {
    return this.currentFnInfo.get(frame.id);
  }

  private evalExpr(expr: Expr, frame: RuntimeFrame): number {
    switch (expr.kind) {
      case 'number':
        return this.alloc({ type: expr.isFloat ? 'float' : 'int', value: expr.value }, false);
      case 'string':
        return this.alloc({ type: 'str', value: expr.value }, false);
      case 'fstring': {
        let out = '';
        for (const p of expr.parts) {
          if (p.kind === 'text') {
            out += p.text ?? '';
          } else if (p.expr) {
            const valId = this.evalExpr(p.expr, frame);
            out += this.formatForPrint(valId);
          }
        }
        return this.alloc({ type: 'str', value: out }, false);
      }
      case 'bool':
        return expr.value ? this.trueId : this.falseId;
      case 'none':
        return this.noneId;
      case 'ident':
        return this.lookupName(expr.name, frame, expr.line);
      case 'list': {
        const items = expr.elements.map((e) => this.evalExpr(e, frame));
        return this.alloc({ type: 'list', items });
      }
      case 'listcomp': {
        const iterId = this.evalExpr(expr.iter, frame);
        const sourceIds = this.toIterableIds(iterId, expr.line);
        const compFrame: RuntimeFrame = {
          id: `comp_${++this.frameCounter}`,
          name: 'list comprehension',
          isGlobal: false,
          locals: new Map(frame.locals),
        };
        const items: number[] = [];
        for (const itemId of sourceIds) {
          this.assignToTarget(expr.target, itemId, compFrame, expr.line);
          if (expr.cond) {
            const condId = this.evalExpr(expr.cond, compFrame);
            if (!this.isTruthy(condId)) continue;
          }
          items.push(this.evalExpr(expr.elt, compFrame));
        }
        return this.alloc({ type: 'list', items });
      }
      case 'tuple': {
        const items = expr.elements.map((e) => this.evalExpr(e, frame));
        return this.alloc({ type: 'tuple', items });
      }
      case 'dict': {
        const entries: { keyId: number; valueId: number }[] = [];
        for (const entry of expr.entries) {
          const kId = this.evalExpr(entry.key, frame);
          const vId = this.evalExpr(entry.value, frame);
          this.setDictEntry(entries, kId, vId, expr.line);
        }
        return this.alloc({ type: 'dict', entries });
      }
      case 'unary': {
        const valId = this.evalExpr(expr.operand, frame);
        if (expr.op === 'not') {
          return this.isTruthy(valId) ? this.falseId : this.trueId;
        }
        const v = this.getObj(valId).val;
        if (v.type === 'int' || v.type === 'float' || v.type === 'bool') {
          const num = v.type === 'bool' ? (v.value ? 1 : 0) : v.value;
          const res = expr.op === '-' ? -num : +num;
          return this.alloc({ type: v.type === 'float' ? 'float' : 'int', value: res }, false);
        }
        throw new PyRuntimeError(
          'TypeError',
          `bad operand type for unary ${expr.op}: '${v.type}'`,
          expr.line,
          `'${v.type}' 자료형에는 '${expr.op}' 부호를 붙일 수 없어요.`
        );
      }
      case 'binop': {
        const leftId = this.evalExpr(expr.left, frame);
        const rightId = this.evalExpr(expr.right, frame);
        return this.evalBinaryOp(expr.op, leftId, rightId, expr.line);
      }
      case 'boolop': {
        let lastId = this.noneId;
        for (let i = 0; i < expr.values.length; i++) {
          lastId = this.evalExpr(expr.values[i], frame);
          const truth = this.isTruthy(lastId);
          if (expr.op === 'and' && !truth) return lastId;
          if (expr.op === 'or' && truth) return lastId;
        }
        return lastId;
      }
      case 'compare': {
        let leftId = this.evalExpr(expr.left, frame);
        for (let i = 0; i < expr.ops.length; i++) {
          const rightId = this.evalExpr(expr.comparators[i], frame);
          const ok = this.evalCompareOp(expr.ops[i], leftId, rightId, expr.line);
          if (!ok) return this.falseId;
          leftId = rightId;
        }
        return this.trueId;
      }
      case 'ifexpr': {
        const testId = this.evalExpr(expr.test, frame);
        return this.isTruthy(testId)
          ? this.evalExpr(expr.body, frame)
          : this.evalExpr(expr.orelse, frame);
      }
      case 'lambda': {
        const defaults: Record<string, number> = {};
        for (const p of expr.params) {
          if (p.defaultExpr) {
            defaults[p.name] = this.evalExpr(p.defaultExpr, frame);
          }
        }
        return this.alloc({
          type: 'function',
          name: '<lambda>',
          params: expr.params,
          defaults,
          body: expr.body,
          isLambda: true,
          closure: [...this.frames],
          localNames: new Set(expr.params.map((p) => p.name)),
          globalNames: new Set(),
        });
      }
      case 'subscript': {
        const objId = this.evalExpr(expr.object, frame);
        const idxId = this.evalExpr(expr.index, frame);
        return this.evalSubscript(objId, idxId, expr.line);
      }
      case 'slice': {
        const objId = this.evalExpr(expr.object, frame);
        const lowerId = expr.lower ? this.evalExpr(expr.lower, frame) : undefined;
        const upperId = expr.upper ? this.evalExpr(expr.upper, frame) : undefined;
        const stepId = expr.step ? this.evalExpr(expr.step, frame) : undefined;
        return this.evalSlice(objId, lowerId, upperId, stepId, expr.line);
      }
      case 'call':
        return this.evalCall(expr.callee, expr.args, frame, expr.line);
      case 'attr':
        throw new PyRuntimeError(
          'AttributeError',
          `attribute '${expr.attr}' cannot be read directly`,
          expr.line,
          `'.${expr.attr}' 는 뒤에 괄호 ()를 붙여 메서드로 호출해 주세요.`
        );
    }
  }

  private evalBinaryOp(op: string, leftId: number, rightId: number, line: number): number {
    const l = this.getObj(leftId).val;
    const r = this.getObj(rightId).val;

    const lNum =
      l.type === 'int' || l.type === 'float' ? l.value : l.type === 'bool' ? (l.value ? 1 : 0) : null;
    const rNum =
      r.type === 'int' || r.type === 'float' ? r.value : r.type === 'bool' ? (r.value ? 1 : 0) : null;

    if (lNum !== null && rNum !== null) {
      const eitherFloat = l.type === 'float' || r.type === 'float' || op === '/';
      if ((op === '/' || op === '//' || op === '%') && rNum === 0) {
        throw new PyRuntimeError('ZeroDivisionError', 'division by zero', line, '0으로 나눌 수 없어요!');
      }
      let result: number;
      switch (op) {
        case '+':
          result = lNum + rNum;
          break;
        case '-':
          result = lNum - rNum;
          break;
        case '*':
          result = lNum * rNum;
          break;
        case '/':
          result = lNum / rNum;
          break;
        case '//':
          result = Math.floor(lNum / rNum);
          break;
        case '%':
          result = ((lNum % rNum) + rNum) % rNum;
          break;
        case '**':
          result = Math.pow(lNum, rNum);
          break;
        default:
          throw new PyRuntimeError('TypeError', `unsupported op ${op}`, line, `'${op}' 연산을 지원하지 않아요.`);
      }
      return this.alloc(
        {
          type: eitherFloat && !Number.isInteger(result) ? 'float' : op === '/' ? 'float' : l.type === 'float' || r.type === 'float' ? 'float' : 'int',
          value: result,
        },
        false
      );
    }

    if (op === '+' && l.type === 'str' && r.type === 'str') {
      return this.alloc({ type: 'str', value: l.value + r.value }, false);
    }
    if (op === '+' && l.type === 'list' && r.type === 'list') {
      return this.alloc({ type: 'list', items: [...l.items, ...r.items] });
    }
    if (op === '+' && l.type === 'tuple' && r.type === 'tuple') {
      return this.alloc({ type: 'tuple', items: [...l.items, ...r.items] });
    }
    if (op === '*') {
      if (l.type === 'str' && r.type === 'int') {
        return this.alloc({ type: 'str', value: l.value.repeat(Math.max(0, r.value)) }, false);
      }
      if (r.type === 'str' && l.type === 'int') {
        return this.alloc({ type: 'str', value: r.value.repeat(Math.max(0, l.value)) }, false);
      }
      if (l.type === 'list' && r.type === 'int') {
        const items: number[] = [];
        for (let k = 0; k < Math.max(0, r.value); k++) items.push(...l.items);
        return this.alloc({ type: 'list', items });
      }
    }

    throw new PyRuntimeError(
      'TypeError',
      `unsupported operand type(s) for ${op}: '${l.type}' and '${r.type}'`,
      line,
      `'${l.type}' 타입과 '${r.type}' 타입은 '${op}' 연산을 할 수 없어요. str()이나 int()로 타입을 맞춰 보세요.`
    );
  }

  private evalCompareOp(op: string, leftId: number, rightId: number, line: number): boolean {
    if (op === 'is') return leftId === rightId;
    if (op === 'is not') return leftId !== rightId;
    if (op === '==') return this.pyEqual(leftId, rightId);
    if (op === '!=') return !this.pyEqual(leftId, rightId);
    if (op === 'in') return this.pyContains(rightId, leftId, line);
    if (op === 'not in') return !this.pyContains(rightId, leftId, line);

    const l = this.getObj(leftId).val;
    const r = this.getObj(rightId).val;
    if (
      (l.type === 'int' || l.type === 'float' || l.type === 'bool') &&
      (r.type === 'int' || r.type === 'float' || r.type === 'bool')
    ) {
      const lv = l.type === 'bool' ? (l.value ? 1 : 0) : l.value;
      const rv = r.type === 'bool' ? (r.value ? 1 : 0) : r.value;
      if (op === '<') return lv < rv;
      if (op === '<=') return lv <= rv;
      if (op === '>') return lv > rv;
      if (op === '>=') return lv >= rv;
    }
    if (l.type === 'str' && r.type === 'str') {
      if (op === '<') return l.value < r.value;
      if (op === '<=') return l.value <= r.value;
      if (op === '>') return l.value > r.value;
      if (op === '>=') return l.value >= r.value;
    }
    throw new PyRuntimeError(
      'TypeError',
      `'${op}' not supported between instances of '${l.type}' and '${r.type}'`,
      line,
      `'${l.type}'과 '${r.type}'은 서로 크기를 비교할 수 없어요.`
    );
  }

  private pyEqual(aId: number, bId: number): boolean {
    if (aId === bId) return true;
    const a = this.getObj(aId).val;
    const b = this.getObj(bId).val;
    if (
      (a.type === 'int' || a.type === 'float' || a.type === 'bool') &&
      (b.type === 'int' || b.type === 'float' || b.type === 'bool')
    ) {
      const av = a.type === 'bool' ? (a.value ? 1 : 0) : a.value;
      const bv = b.type === 'bool' ? (b.value ? 1 : 0) : b.value;
      return av === bv;
    }
    if (a.type !== b.type) return false;
    if (a.type === 'str' && b.type === 'str') return a.value === b.value;
    if (a.type === 'NoneType' && b.type === 'NoneType') return true;
    if ((a.type === 'list' && b.type === 'list') || (a.type === 'tuple' && b.type === 'tuple')) {
      if (a.items.length !== b.items.length) return false;
      return a.items.every((id, i) => this.pyEqual(id, b.items[i]));
    }
    if (a.type === 'dict' && b.type === 'dict') {
      if (a.entries.length !== b.entries.length) return false;
      return a.entries.every((e) => {
        const match = this.findDictEntry(b.entries, e.keyId);
        return match ? this.pyEqual(e.valueId, match.valueId) : false;
      });
    }
    return false;
  }

  private pyContains(containerId: number, itemId: number, line: number): boolean {
    const c = this.getObj(containerId).val;
    if (c.type === 'list' || c.type === 'tuple') {
      return c.items.some((id) => this.pyEqual(id, itemId));
    }
    if (c.type === 'dict') {
      return Boolean(this.findDictEntry(c.entries, itemId));
    }
    if (c.type === 'str') {
      const item = this.getObj(itemId).val;
      if (item.type !== 'str') {
        throw new PyRuntimeError('TypeError', `'in <string>' requires string as left operand`, line, '문자열 안에서는 문자열만 찾을 수 있어요.');
      }
      return c.value.includes(item.value);
    }
    throw new PyRuntimeError('TypeError', `argument of type '${c.type}' is not iterable`, line, `'${c.type}' 타입에서는 in 연산을 쓸 수 없어요.`);
  }

  private evalSubscript(objId: number, idxId: number, line: number): number {
    const obj = this.getObj(objId).val;
    if (obj.type === 'list' || obj.type === 'tuple') {
      const idx = this.resolveListIndex(obj.items.length, idxId, line);
      return obj.items[idx];
    }
    if (obj.type === 'str') {
      const idx = this.resolveListIndex(obj.value.length, idxId, line);
      return this.alloc({ type: 'str', value: obj.value[idx] }, false);
    }
    if (obj.type === 'dict') {
      const found = this.findDictEntry(obj.entries, idxId);
      if (!found) {
        throw new PyRuntimeError(
          'KeyError',
          `${this.formatObjShort(idxId)}`,
          line,
          `딕셔너리에 키 ${this.formatObjShort(idxId)}가 없어요! 안전하게 꺼내려면 d.get(키, 기본값)을 사용해 보세요.`
        );
      }
      return found.valueId;
    }
    throw new PyRuntimeError(
      'TypeError',
      `'${obj.type}' object is not subscriptable`,
      line,
      `'${obj.type}' 타입에는 [인덱스]를 사용할 수 없어요.`
    );
  }

  private evalSlice(
    objId: number,
    lowerId: number | undefined,
    upperId: number | undefined,
    stepId: number | undefined,
    line: number
  ): number {
    const obj = this.getObj(objId).val;
    const step = stepId !== undefined ? this.asInt(stepId, line) : 1;
    if (step === 0) {
      throw new PyRuntimeError('ValueError', 'slice step cannot be zero', line, '슬라이싱 간격(step)은 0이 될 수 없어요.');
    }

    const sliceArray = <T>(arr: T[]): T[] => {
      const len = arr.length;
      let start =
        lowerId !== undefined && this.getObj(lowerId).val.type !== 'NoneType'
          ? this.asInt(lowerId, line)
          : step > 0
          ? 0
          : len - 1;
      let end =
        upperId !== undefined && this.getObj(upperId).val.type !== 'NoneType'
          ? this.asInt(upperId, line)
          : step > 0
          ? len
          : -len - 1;

      if (lowerId !== undefined && this.getObj(lowerId).val.type !== 'NoneType') {
        if (start < 0) start += len;
        start = Math.max(step > 0 ? 0 : -1, Math.min(len, start));
      }
      if (upperId !== undefined && this.getObj(upperId).val.type !== 'NoneType') {
        if (end < 0) end += len;
        end = Math.max(step > 0 ? 0 : -1, Math.min(len, end));
      }

      const res: T[] = [];
      if (step > 0) {
        for (let i = start; i < end; i += step) {
          if (i >= 0 && i < len) res.push(arr[i]);
        }
      } else {
        for (let i = start; i > end; i += step) {
          if (i >= 0 && i < len) res.push(arr[i]);
        }
      }
      return res;
    };

    if (obj.type === 'list') {
      return this.alloc({ type: 'list', items: sliceArray(obj.items) });
    }
    if (obj.type === 'tuple') {
      return this.alloc({ type: 'tuple', items: sliceArray(obj.items) });
    }
    if (obj.type === 'str') {
      return this.alloc({ type: 'str', value: sliceArray(obj.value.split('')).join('') }, false);
    }
    throw new PyRuntimeError('TypeError', `'${obj.type}' object is not subscriptable`, line, '슬라이싱을 지원하지 않는 자료형이에요.');
  }

  private resolveListIndex(length: number, idxId: number, line: number): number {
    let idx = this.asInt(idxId, line);
    if (idx < 0) idx += length;
    if (idx < 0 || idx >= length) {
      throw new PyRuntimeError(
        'IndexError',
        `list index ${idx} out of range (length ${length})`,
        line,
        `리스트/문자열 길이가 ${length}인데 범위 밖 인덱스(0 ~ ${Math.max(
          0,
          length - 1
        )})를 찾으려고 했어요!`
      );
    }
    return idx;
  }

  private asInt(objId: number, line: number): number {
    const v = this.getObj(objId).val;
    if (v.type === 'int') return v.value;
    if (v.type === 'bool') return v.value ? 1 : 0;
    throw new PyRuntimeError('TypeError', `indices must be integers, not '${v.type}'`, line, '인덱스 번호는 정수(int)여야 해요.');
  }

  private isTruthy(objId: number): boolean {
    const v = this.getObj(objId).val;
    switch (v.type) {
      case 'bool':
        return v.value;
      case 'NoneType':
        return false;
      case 'int':
      case 'float':
        return v.value !== 0;
      case 'str':
        return v.value.length > 0;
      case 'list':
      case 'tuple':
        return v.items.length > 0;
      case 'dict':
        return v.entries.length > 0;
      case 'function':
        return true;
    }
  }

  private toIterableIds(objId: number, line: number): number[] {
    const v = this.getObj(objId).val;
    if (v.type === 'list' || v.type === 'tuple') return [...v.items];
    if (v.type === 'dict') return v.entries.map((e) => e.keyId);
    if (v.type === 'str') {
      return v.value.split('').map((ch) => this.alloc({ type: 'str', value: ch }, false));
    }
    throw new PyRuntimeError(
      'TypeError',
      `'${v.type}' object is not iterable`,
      line,
      `'${v.type}' 자료형은 for 문으로 하나씩 꺼낼 수 없어요.`
    );
  }

  private findDictEntry(entries: { keyId: number; valueId: number }[], keyId: number) {
    return entries.find((e) => this.pyEqual(e.keyId, keyId));
  }

  private setDictEntry(
    entries: { keyId: number; valueId: number }[],
    keyId: number,
    valueId: number,
    line: number
  ): boolean {
    const keyType = this.getObj(keyId).val.type;
    if (keyType === 'list' || keyType === 'dict') {
      throw new PyRuntimeError(
        'TypeError',
        `unhashable type: '${keyType}'`,
        line,
        `리스트나 딕셔너리처럼 변할 수 있는 값은 딕셔너리의 키(key)로 쓸 수 없어요! 문자열, 숫자, 튜플을 사용해 주세요.`
      );
    }
    const existing = this.findDictEntry(entries, keyId);
    if (existing) {
      existing.valueId = valueId;
      return true;
    }
    entries.push({ keyId, valueId });
    return false;
  }

  private resolveCallArgs(
    rawArgs: CallArg[],
    frame: RuntimeFrame,
    line: number
  ): { posIds: number[]; kwIds: Record<string, number> } {
    const posIds: number[] = [];
    const kwIds: Record<string, number> = {};
    for (const arg of rawArgs) {
      if (arg.star === '*') {
        const seqId = this.evalExpr(arg.value, frame);
        posIds.push(...this.toIterableIds(seqId, line));
      } else if (arg.star === '**') {
        const dictId = this.evalExpr(arg.value, frame);
        const dv = this.getObj(dictId).val;
        if (dv.type !== 'dict') {
          throw new PyRuntimeError('TypeError', `argument after ** must be a mapping, not ${dv.type}`, line, '** 뒤에는 딕셔너리가 와야 해요.');
        }
        for (const e of dv.entries) {
          const kv = this.getObj(e.keyId).val;
          if (kv.type !== 'str') {
            throw new PyRuntimeError('TypeError', 'keywords must be strings', line, '**로 풀어줄 딕셔너리의 키는 모두 문자열이어야 해요.');
          }
          kwIds[kv.value] = e.valueId;
        }
      } else if (arg.name) {
        kwIds[arg.name] = this.evalExpr(arg.value, frame);
      } else {
        posIds.push(this.evalExpr(arg.value, frame));
      }
    }
    return { posIds, kwIds };
  }

  private evalCall(
    callee: Expr,
    rawArgs: CallArg[],
    frame: RuntimeFrame,
    line: number
  ): number {
    // Built-in function call directly by identifier (if not shadowed in local/global)
    if (
      callee.kind === 'ident' &&
      BUILTINS.has(callee.name) &&
      !this.hasUserBinding(callee.name, frame)
    ) {
      const { posIds, kwIds } = this.resolveCallArgs(rawArgs, frame, line);
      return this.callBuiltin(callee.name, posIds, kwIds, line);
    }

    // Method call: obj.method(...)
    if (callee.kind === 'attr') {
      const targetId = this.evalExpr(callee.object, frame);
      const { posIds, kwIds } = this.resolveCallArgs(rawArgs, frame, line);
      return this.callMethod(targetId, callee.attr, posIds, kwIds, line);
    }

    // User-defined function or lambda
    const fnId = this.evalExpr(callee, frame);
    const { posIds, kwIds } = this.resolveCallArgs(rawArgs, frame, line);
    return this.invokeUserFunction(fnId, posIds, kwIds, line);
  }

  private hasUserBinding(name: string, frame: RuntimeFrame): boolean {
    if (frame.locals.has(name) || this.globalFrame.locals.has(name)) return true;
    const fn = this.currentFnInfo.get(frame.id);
    if (fn) {
      for (const f of fn.closure) {
        if (f.locals.has(name)) return true;
      }
    }
    return false;
  }

  private invokeUserFunction(
    fnId: number,
    posIds: number[],
    kwIds: Record<string, number>,
    line: number,
    quiet = false
  ): number {
    const fnObj = this.getObj(fnId).val;
    if (fnObj.type !== 'function') {
      throw new PyRuntimeError(
        'TypeError',
        `'${fnObj.type}' object is not callable`,
        line,
        `'${fnObj.type}' 타입은 함수가 아니라서 ()를 붙여 호출할 수 없어요. 변수 이름과 함수 이름이 겹치지 않았는지 확인해 보세요!`
      );
    }

    if (this.frames.length >= MAX_CALL_DEPTH) {
      throw new PyRuntimeError(
        'RecursionError',
        'maximum recursion depth exceeded',
        line,
        `함수가 너무 깊게(${MAX_CALL_DEPTH}단계 이상) 자기 자신을 호출했어요. 재귀 종료 조건(base case)을 확인해 주세요!`
      );
    }

    const varargIdx = fnObj.params.findIndex((p) => p.kind === 'vararg');
    const positionalParams =
      varargIdx === -1
        ? fnObj.params.filter((p) => p.kind === 'normal')
        : fnObj.params.slice(0, varargIdx).filter((p) => p.kind === 'normal');
    const kwOnlyParams =
      varargIdx === -1
        ? []
        : fnObj.params.slice(varargIdx + 1).filter((p) => p.kind === 'normal');
    const varargParam = varargIdx >= 0 ? fnObj.params[varargIdx] : undefined;
    const kwargParam = fnObj.params.find((p) => p.kind === 'kwarg');

    const locals = new Map<string, number>();
    const extraPos: number[] = [];
    const remainingKw = { ...kwIds };

    posIds.forEach((argId, idx) => {
      if (idx < positionalParams.length) {
        locals.set(positionalParams[idx].name, argId);
      } else if (varargParam) {
        extraPos.push(argId);
      } else {
        throw new PyRuntimeError(
          'TypeError',
          `${fnObj.name}() takes ${positionalParams.length} positional arguments but ${posIds.length} were given`,
          line,
          `함수 '${fnObj.name}'에 전달한 인자 개수가 너무 많아요! 매개변수는 ${positionalParams.length}개예요.`
        );
      }
    });

    for (const p of [...positionalParams, ...kwOnlyParams]) {
      if (remainingKw[p.name] !== undefined) {
        if (locals.has(p.name)) {
          throw new PyRuntimeError(
            'TypeError',
            `${fnObj.name}() got multiple values for argument '${p.name}'`,
            line,
            `매개변수 '${p.name}'에 위치 인자와 키워드 인자로 값이 두 번 들어왔어요.`
          );
        }
        locals.set(p.name, remainingKw[p.name]);
        delete remainingKw[p.name];
      } else if (!locals.has(p.name)) {
        if (fnObj.defaults[p.name] !== undefined) {
          locals.set(p.name, fnObj.defaults[p.name]);
        } else {
          throw new PyRuntimeError(
            'TypeError',
            `${fnObj.name}() missing required argument: '${p.name}'`,
            line,
            `함수 '${fnObj.name}'을 부를 때 필수 매개변수 '${p.name}' 값을 넣어주지 않았어요!`
          );
        }
      }
    }

    if (varargParam) {
      locals.set(varargParam.name, this.alloc({ type: 'tuple', items: extraPos }));
    }

    const extraKwKeys = Object.keys(remainingKw);
    if (extraKwKeys.length > 0) {
      if (kwargParam) {
        const entries = extraKwKeys.map((k) => ({
          keyId: this.alloc({ type: 'str', value: k }, false),
          valueId: remainingKw[k],
        }));
        locals.set(kwargParam.name, this.alloc({ type: 'dict', entries }));
      } else {
        throw new PyRuntimeError(
          'TypeError',
          `${fnObj.name}() got an unexpected keyword argument '${extraKwKeys[0]}'`,
          line,
          `함수 '${fnObj.name}'에는 '${extraKwKeys[0]}'라는 매개변수가 없어요.`
        );
      }
    } else if (kwargParam) {
      locals.set(kwargParam.name, this.alloc({ type: 'dict', entries: [] }));
    }

    const argPreview = Array.from(locals.entries())
      .map(([k, id]) => `${k}=${this.formatObjShort(id)}`)
      .join(', ');
    const callFrame: RuntimeFrame = {
      id: `frame_${++this.frameCounter}`,
      name: `${fnObj.name}()`,
      isGlobal: false,
      locals,
      globalNames: new Set(fnObj.globalNames),
    };

    for (const name of locals.keys()) {
      this.pendingChangedBindings.add(`${callFrame.id}:${name}`);
    }

    this.frames.push(callFrame);
    this.currentFnInfo.set(callFrame.id, fnObj);

    if (fnObj.isLambda) {
      try {
        return this.evalExpr(fnObj.body as Expr, callFrame);
      } finally {
        this.frames.pop();
        this.currentFnInfo.delete(callFrame.id);
      }
    }

    const bodyStmts = fnObj.body as Stmt[];
    if (!quiet) {
      this.snapshot(
        line,
        'call',
        `함수 '${fnObj.name}(${argPreview})'를 호출해 새 지역 공간(Frame)을 열었어요. 매개변수가 전달된 객체(#id)를 확인해 보세요!`,
        bodyStmts[0]?.line
      );
    }

    let retId = this.noneId;
    try {
      this.execBlock(bodyStmts, callFrame);
      if (!quiet) {
        callFrame.returnValueId = this.noneId;
        callFrame.returning = true;
        this.snapshot(
          bodyStmts[bodyStmts.length - 1]?.line ?? line,
          'return',
          `함수 '${fnObj.name}'에 return이 없거나 끝에 도달해 None을 반환하고 종료합니다.`
        );
      }
    } catch (sig) {
      if (sig instanceof ReturnSignal) {
        retId = sig.valueId;
      } else {
        this.frames.pop();
        this.currentFnInfo.delete(callFrame.id);
        throw sig;
      }
    }

    this.frames.pop();
    this.currentFnInfo.delete(callFrame.id);
    return retId;
  }

  private callBuiltin(
    name: string,
    posIds: number[],
    kwIds: Record<string, number>,
    line: number
  ): number {
    switch (name) {
      case 'print': {
        const sep = kwIds.sep !== undefined ? this.formatForPrint(kwIds.sep) : ' ';
        const text = posIds.map((id) => this.formatForPrint(id)).join(sep);
        const end = kwIds.end !== undefined ? this.formatForPrint(kwIds.end) : '\n';
        if (end === '\n') {
          this.stdout.push(text);
        } else {
          if (this.stdout.length === 0) this.stdout.push(text + end);
          else this.stdout[this.stdout.length - 1] += text + end;
        }
        return this.noneId;
      }
      case 'len': {
        if (posIds.length !== 1) {
          throw new PyRuntimeError('TypeError', `len() takes exactly one argument`, line, 'len()에는 길이를 잴 값 하나만 넣어야 해요.');
        }
        const v = this.getObj(posIds[0]).val;
        if (v.type === 'list' || v.type === 'tuple') {
          return this.alloc({ type: 'int', value: v.items.length }, false);
        }
        if (v.type === 'dict') {
          return this.alloc({ type: 'int', value: v.entries.length }, false);
        }
        if (v.type === 'str') {
          return this.alloc({ type: 'int', value: v.value.length }, false);
        }
        throw new PyRuntimeError('TypeError', `object of type '${v.type}' has no len()`, line, `'${v.type}' 타입에는 len()으로 길이를 잴 수 없어요.`);
      }
      case 'range': {
        let start = 0;
        let stop = 0;
        let step = 1;
        if (posIds.length === 1) {
          stop = this.asInt(posIds[0], line);
        } else if (posIds.length === 2) {
          start = this.asInt(posIds[0], line);
          stop = this.asInt(posIds[1], line);
        } else if (posIds.length === 3) {
          start = this.asInt(posIds[0], line);
          stop = this.asInt(posIds[1], line);
          step = this.asInt(posIds[2], line);
        } else {
          throw new PyRuntimeError('TypeError', 'range() takes 1 to 3 integer arguments', line, 'range()에는 1~3개의 정수를 넣어 주세요.');
        }
        if (step === 0) {
          throw new PyRuntimeError('ValueError', 'range() step cannot be 0', line, 'range()의 증가폭은 0일 수 없어요.');
        }
        const items: number[] = [];
        for (let k = start; step > 0 ? k < stop : k > stop; k += step) {
          if (items.length > 500) break;
          items.push(this.alloc({ type: 'int', value: k }, false));
        }
        return this.alloc({ type: 'list', items }, false);
      }
      case 'sum': {
        if (posIds.length < 1) {
          throw new PyRuntimeError('TypeError', 'sum() takes at least 1 argument', line, 'sum()에 합계를 구할 리스트나 튜플을 넣어 주세요.');
        }
        const ids = this.toIterableIds(posIds[0], line);
        let total = posIds[1] !== undefined ? this.asNumber(posIds[1], line) : 0;
        let hasFloat = false;
        for (const id of ids) {
          const val = this.getObj(id).val;
          if (val.type === 'float') hasFloat = true;
          total += this.asNumber(id, line);
        }
        return this.alloc({ type: hasFloat ? 'float' : 'int', value: total }, false);
      }
      case 'min':
      case 'max': {
        const items =
          posIds.length === 1 ? this.toIterableIds(posIds[0], line) : posIds;
        if (items.length === 0) {
          throw new PyRuntimeError('ValueError', `${name}() arg is an empty sequence`, line, `${name}()에 넣은 리스트가 비어 있어요!`);
        }
        const keyFn = kwIds.key;
        let bestId = items[0];
        let bestKey = keyFn ? this.invokeUserFunction(keyFn, [bestId], {}, line, true) : bestId;
        for (let i = 1; i < items.length; i++) {
          const candId = items[i];
          const candKey = keyFn ? this.invokeUserFunction(keyFn, [candId], {}, line, true) : candId;
          const isBetter =
            name === 'min'
              ? this.evalCompareOp('<', candKey, bestKey, line)
              : this.evalCompareOp('>', candKey, bestKey, line);
          if (isBetter) {
            bestId = candId;
            bestKey = candKey;
          }
        }
        return bestId;
      }
      case 'sorted': {
        if (posIds.length !== 1) {
          throw new PyRuntimeError('TypeError', 'sorted() takes 1 positional argument', line, 'sorted()에 정렬할 대상을 넣어 주세요.');
        }
        const items = this.toIterableIds(posIds[0], line);
        const keyFn = kwIds.key;
        const rev = kwIds.reverse !== undefined && this.isTruthy(kwIds.reverse);
        const keyed = items.map((id) => ({
          id,
          keyId: keyFn ? this.invokeUserFunction(keyFn, [id], {}, line, true) : id,
        }));
        keyed.sort((a, b) => {
          if (this.pyEqual(a.keyId, b.keyId)) return 0;
          const lt = this.evalCompareOp('<', a.keyId, b.keyId, line);
          return rev ? (lt ? 1 : -1) : lt ? -1 : 1;
        });
        return this.alloc({ type: 'list', items: keyed.map((k) => k.id) });
      }
      case 'reversed': {
        const items = this.toIterableIds(posIds[0], line).reverse();
        return this.alloc({ type: 'list', items });
      }
      case 'enumerate': {
        const items = this.toIterableIds(posIds[0], line);
        const start = posIds[1] !== undefined ? this.asInt(posIds[1], line) : 0;
        const pairs = items.map((id, idx) =>
          this.alloc(
            {
              type: 'tuple',
              items: [this.alloc({ type: 'int', value: start + idx }, false), id],
            },
            false
          )
        );
        return this.alloc({ type: 'list', items: pairs });
      }
      case 'zip': {
        const lists = posIds.map((id) => this.toIterableIds(id, line));
        const minLen = lists.length === 0 ? 0 : Math.min(...lists.map((l) => l.length));
        const pairs: number[] = [];
        for (let i = 0; i < minLen; i++) {
          pairs.push(this.alloc({ type: 'tuple', items: lists.map((l) => l[i]) }, false));
        }
        return this.alloc({ type: 'list', items: pairs });
      }
      case 'abs': {
        const num = this.asNumber(posIds[0], line);
        const isFloat = this.getObj(posIds[0]).val.type === 'float';
        return this.alloc({ type: isFloat ? 'float' : 'int', value: Math.abs(num) }, false);
      }
      case 'round': {
        const num = this.asNumber(posIds[0], line);
        const digits = posIds[1] !== undefined ? this.asInt(posIds[1], line) : 0;
        const factor = Math.pow(10, digits);
        const val = Math.round(num * factor) / factor;
        return this.alloc({ type: digits > 0 ? 'float' : 'int', value: val }, false);
      }
      case 'type': {
        const t = this.getObj(posIds[0]).val.type;
        return this.alloc({ type: 'str', value: `<class '${t}'>` }, false);
      }
      case 'id': {
        return this.alloc({ type: 'int', value: posIds[0] }, false);
      }
      case 'int': {
        const v = this.getObj(posIds[0]).val;
        if (v.type === 'int') return posIds[0];
        if (v.type === 'float') return this.alloc({ type: 'int', value: Math.trunc(v.value) }, false);
        if (v.type === 'bool') return this.alloc({ type: 'int', value: v.value ? 1 : 0 }, false);
        if (v.type === 'str') {
          const parsed = Number.parseInt(v.value, 10);
          if (Number.isNaN(parsed)) {
            throw new PyRuntimeError('ValueError', `invalid literal for int(): '${v.value}'`, line, `'${v.value}'는 정수로 바꿀 수 없는 문자열이에요.`);
          }
          return this.alloc({ type: 'int', value: parsed }, false);
        }
        throw new PyRuntimeError('TypeError', `int() argument cannot be '${v.type}'`, line, `'${v.type}'은 int()로 변환할 수 없어요.`);
      }
      case 'float': {
        const v = this.getObj(posIds[0]).val;
        if (v.type === 'float' || v.type === 'int') return this.alloc({ type: 'float', value: v.value }, false);
        if (v.type === 'str') {
          const parsed = Number.parseFloat(v.value);
          if (Number.isNaN(parsed)) {
            throw new PyRuntimeError('ValueError', `could not convert string to float: '${v.value}'`, line, `'${v.value}'는 소수로 바꿀 수 없어요.`);
          }
          return this.alloc({ type: 'float', value: parsed }, false);
        }
        throw new PyRuntimeError('TypeError', `float() argument error`, line, `'${v.type}'은 float()으로 변환할 수 없어요.`);
      }
      case 'str':
        return this.alloc({ type: 'str', value: posIds.length ? this.formatForPrint(posIds[0]) : '' }, false);
      case 'bool':
        return posIds.length && this.isTruthy(posIds[0]) ? this.trueId : this.falseId;
      case 'list': {
        const items = posIds.length ? this.toIterableIds(posIds[0], line) : [];
        return this.alloc({ type: 'list', items });
      }
      case 'tuple': {
        const items = posIds.length ? this.toIterableIds(posIds[0], line) : [];
        return this.alloc({ type: 'tuple', items });
      }
      case 'dict': {
        const entries: { keyId: number; valueId: number }[] = [];
        if (posIds.length === 1) {
          const src = this.getObj(posIds[0]).val;
          if (src.type === 'dict') {
            src.entries.forEach((e) => entries.push({ ...e }));
          }
        }
        for (const [k, vId] of Object.entries(kwIds)) {
          const kId = this.alloc({ type: 'str', value: k }, false);
          this.setDictEntry(entries, kId, vId, line);
        }
        return this.alloc({ type: 'dict', entries });
      }
      case 'all':
        return this.toIterableIds(posIds[0], line).every((id) => this.isTruthy(id)) ? this.trueId : this.falseId;
      case 'any':
        return this.toIterableIds(posIds[0], line).some((id) => this.isTruthy(id)) ? this.trueId : this.falseId;
      case 'isinstance': {
        return this.trueId;
      }
    }
    throw new PyRuntimeError('NameError', `unknown builtin ${name}`, line, `알 수 없는 내장 함수 '${name}'이에요.`);
  }

  private asNumber(objId: number, line: number): number {
    const v = this.getObj(objId).val;
    if (v.type === 'int' || v.type === 'float') return v.value;
    if (v.type === 'bool') return v.value ? 1 : 0;
    throw new PyRuntimeError('TypeError', `expected number, got '${v.type}'`, line, `숫자(int/float)가 필요한 곳에 '${v.type}'이 들어왔어요.`);
  }

  private callMethod(
    targetId: number,
    method: string,
    posIds: number[],
    kwIds: Record<string, number>,
    line: number
  ): number {
    const obj = this.getObj(targetId).val;

    if (obj.type === 'list') {
      switch (method) {
        case 'append':
          obj.items.push(posIds[0]);
          this.pendingChangedObjs.add(targetId);
          return this.noneId;
        case 'extend':
          obj.items.push(...this.toIterableIds(posIds[0], line));
          this.pendingChangedObjs.add(targetId);
          return this.noneId;
        case 'insert': {
          let idx = this.asInt(posIds[0], line);
          if (idx < 0) idx = Math.max(0, obj.items.length + idx);
          idx = Math.min(obj.items.length, idx);
          obj.items.splice(idx, 0, posIds[1]);
          this.pendingChangedObjs.add(targetId);
          return this.noneId;
        }
        case 'pop': {
          if (obj.items.length === 0) {
            throw new PyRuntimeError('IndexError', 'pop from empty list', line, '빈 리스트에서는 pop()으로 꺼낼 항목이 없어요!');
          }
          const idx =
            posIds.length > 0
              ? this.resolveListIndex(obj.items.length, posIds[0], line)
              : obj.items.length - 1;
          const removed = obj.items.splice(idx, 1)[0];
          this.pendingChangedObjs.add(targetId);
          return removed;
        }
        case 'remove': {
          const i = obj.items.findIndex((id) => this.pyEqual(id, posIds[0]));
          if (i === -1) {
            throw new PyRuntimeError('ValueError', `list.remove(x): x not in list`, line, `리스트에 ${this.formatObjShort(posIds[0])} 값이 없어서 지울 수 없어요.`);
          }
          obj.items.splice(i, 1);
          this.pendingChangedObjs.add(targetId);
          return this.noneId;
        }
        case 'clear':
          obj.items = [];
          this.pendingChangedObjs.add(targetId);
          return this.noneId;
        case 'copy':
          return this.alloc({ type: 'list', items: [...obj.items] });
        case 'reverse':
          obj.items.reverse();
          this.pendingChangedObjs.add(targetId);
          return this.noneId;
        case 'sort': {
          const keyFn = kwIds.key;
          const rev = kwIds.reverse !== undefined && this.isTruthy(kwIds.reverse);
          const keyed = obj.items.map((id) => ({
            id,
            keyId: keyFn ? this.invokeUserFunction(keyFn, [id], {}, line, true) : id,
          }));
          keyed.sort((a, b) => {
            if (this.pyEqual(a.keyId, b.keyId)) return 0;
            const lt = this.evalCompareOp('<', a.keyId, b.keyId, line);
            return rev ? (lt ? 1 : -1) : lt ? -1 : 1;
          });
          obj.items = keyed.map((k) => k.id);
          this.pendingChangedObjs.add(targetId);
          return this.noneId;
        }
        case 'count': {
          const cnt = obj.items.filter((id) => this.pyEqual(id, posIds[0])).length;
          return this.alloc({ type: 'int', value: cnt }, false);
        }
        case 'index': {
          const idx = obj.items.findIndex((id) => this.pyEqual(id, posIds[0]));
          if (idx === -1) {
            throw new PyRuntimeError('ValueError', `value not in list`, line, `리스트에서 ${this.formatObjShort(posIds[0])}를 찾을 수 없어요.`);
          }
          return this.alloc({ type: 'int', value: idx }, false);
        }
      }
    }

    if (obj.type === 'dict') {
      switch (method) {
        case 'get': {
          const found = this.findDictEntry(obj.entries, posIds[0]);
          if (found) return found.valueId;
          return posIds[1] !== undefined ? posIds[1] : this.noneId;
        }
        case 'keys':
          return this.alloc({ type: 'list', items: obj.entries.map((e) => e.keyId) }, false);
        case 'values':
          return this.alloc({ type: 'list', items: obj.entries.map((e) => e.valueId) }, false);
        case 'items': {
          const pairs = obj.entries.map((e) =>
            this.alloc({ type: 'tuple', items: [e.keyId, e.valueId] }, false)
          );
          return this.alloc({ type: 'list', items: pairs }, false);
        }
        case 'pop': {
          const idx = obj.entries.findIndex((e) => this.pyEqual(e.keyId, posIds[0]));
          if (idx === -1) {
            if (posIds[1] !== undefined) return posIds[1];
            throw new PyRuntimeError('KeyError', this.formatObjShort(posIds[0]), line, `딕셔너리에 키 ${this.formatObjShort(posIds[0])}가 없어 pop() 할 수 없어요.`);
          }
          const removed = obj.entries.splice(idx, 1)[0];
          this.pendingChangedObjs.add(targetId);
          return removed.valueId;
        }
        case 'update': {
          const src = this.getObj(posIds[0]).val;
          if (src.type !== 'dict') {
            throw new PyRuntimeError('TypeError', 'dict.update() expects a dict', line, 'update() 안에는 딕셔너리를 넣어야 해요.');
          }
          for (const e of src.entries) {
            this.setDictEntry(obj.entries, e.keyId, e.valueId, line);
          }
          this.pendingChangedObjs.add(targetId);
          return this.noneId;
        }
        case 'setdefault': {
          const found = this.findDictEntry(obj.entries, posIds[0]);
          if (found) return found.valueId;
          const defVal = posIds[1] !== undefined ? posIds[1] : this.noneId;
          this.setDictEntry(obj.entries, posIds[0], defVal, line);
          this.pendingChangedObjs.add(targetId);
          return defVal;
        }
        case 'copy':
          return this.alloc({ type: 'dict', entries: obj.entries.map((e) => ({ ...e })) });
        case 'clear':
          obj.entries = [];
          this.pendingChangedObjs.add(targetId);
          return this.noneId;
      }
    }

    if (obj.type === 'str') {
      switch (method) {
        case 'upper':
          return this.alloc({ type: 'str', value: obj.value.toUpperCase() }, false);
        case 'lower':
          return this.alloc({ type: 'str', value: obj.value.toLowerCase() }, false);
        case 'strip':
          return this.alloc({ type: 'str', value: obj.value.trim() }, false);
        case 'split': {
          const sep = posIds[0] !== undefined ? this.formatForPrint(posIds[0]) : undefined;
          const parts = sep ? obj.value.split(sep) : obj.value.trim().split(/\s+/).filter(Boolean);
          return this.alloc({
            type: 'list',
            items: parts.map((p) => this.alloc({ type: 'str', value: p }, false)),
          });
        }
        case 'join': {
          const ids = this.toIterableIds(posIds[0], line);
          const joined = ids.map((id) => this.formatForPrint(id)).join(obj.value);
          return this.alloc({ type: 'str', value: joined }, false);
        }
        case 'replace': {
          const a = this.formatForPrint(posIds[0]);
          const b = this.formatForPrint(posIds[1]);
          return this.alloc({ type: 'str', value: obj.value.split(a).join(b) }, false);
        }
        case 'count': {
          const sub = this.formatForPrint(posIds[0]);
          const cnt = sub ? obj.value.split(sub).length - 1 : obj.value.length + 1;
          return this.alloc({ type: 'int', value: cnt }, false);
        }
      }
    }

    throw new PyRuntimeError(
      'AttributeError',
      `'${obj.type}' object has no attribute '${method}'`,
      line,
      `'${obj.type}' 자료형에는 '.${method}()' 메서드가 없어요. 타입이 맞는지 확인해 보세요!`
    );
  }
}

const BUILTINS = new Set([
  'print',
  'len',
  'range',
  'sum',
  'min',
  'max',
  'sorted',
  'reversed',
  'enumerate',
  'zip',
  'abs',
  'round',
  'type',
  'id',
  'int',
  'float',
  'str',
  'bool',
  'list',
  'tuple',
  'dict',
  'all',
  'any',
  'isinstance',
]);

function collectScopeNames(
  stmts: Stmt[],
  params: ParamDef[]
): { localNames: Set<string>; globalNames: Set<string> } {
  const localNames = new Set<string>(params.map((p) => p.name));
  const globalNames = new Set<string>();

  const collectTarget = (t: AssignTarget) => {
    if (t.kind === 'var') localNames.add(t.name);
    else if (t.kind === 'tuple') t.elements.forEach(collectTarget);
  };

  const walk = (list: Stmt[]) => {
    for (const s of list) {
      if (s.kind === 'global') {
        s.names.forEach((n) => globalNames.add(n));
      } else if (s.kind === 'assign') {
        collectTarget(s.target);
      } else if (s.kind === 'augassign') {
        collectTarget(s.target);
      } else if (s.kind === 'for') {
        collectTarget(s.target);
        walk(s.body);
      } else if (s.kind === 'while') {
        walk(s.body);
      } else if (s.kind === 'if') {
        s.branches.forEach((b) => walk(b.body));
        if (s.elseBody) walk(s.elseBody);
      } else if (s.kind === 'def') {
        localNames.add(s.name);
        // Do NOT walk into nested def body for outer scope
      }
    }
  };

  walk(stmts);
  return { localNames, globalNames };
}
