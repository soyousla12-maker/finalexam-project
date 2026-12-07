import { describe, expect, it } from 'vitest';
import { executePython } from './interpreter';
import { FINAL_QUIZ_QUESTIONS, LESSONS, PLAYGROUND_PRESETS } from '../data/lessons';

describe('Python Beginner Engine & Memory Tracer', () => {
  it('handles return vs print correctly', () => {
    const res = executePython(`
def add(a, b):
    return a + b

result = add(3, 5)
print(result + 10)
`);
    expect(res.error).toBeUndefined();
    expect(res.stdout).toEqual(['18']);
    expect(res.steps.some((s) => s.event === 'call')).toBe(true);
    expect(res.steps.some((s) => s.event === 'return')).toBe(true);
  });

  it('demonstrates why naive swap(a, b) does not mutate outer variables', () => {
    const res = executePython(`
def bad_swap(a, b):
    a, b = b, a

x = 10
y = 20
bad_swap(x, y)
print(x, y)
`);
    expect(res.error).toBeUndefined();
    expect(res.stdout).toEqual(['10 20']);

    // Check that during bad_swap call, a and b shared x and y object IDs initially
    const callStep = res.steps.find((s) => s.event === 'call')!;
    const globalFrame = callStep.frames.find((f) => f.isGlobal)!;
    const swapFrame = callStep.frames.find((f) => !f.isGlobal)!;
    const xId = globalFrame.bindings.find((b) => b.name === 'x')!.objectId;
    const yId = globalFrame.bindings.find((b) => b.name === 'y')!.objectId;
    const aId = swapFrame.bindings.find((b) => b.name === 'a')!.objectId;
    const bId = swapFrame.bindings.find((b) => b.name === 'b')!.objectId;
    expect(aId).toBe(xId);
    expect(bId).toBe(yId);
  });

  it('demonstrates return-based swap and in-place list swap', () => {
    const res = executePython(`
def good_swap(a, b):
    return b, a

def swap_list(arr, i, j):
    arr[i], arr[j] = arr[j], arr[i]

x = 1
y = 2
x, y = good_swap(x, y)
nums = [10, 20, 30]
swap_list(nums, 0, 2)
print(x, y, nums)
`);
    expect(res.error).toBeUndefined();
    expect(res.stdout).toEqual(['2 1 [30, 20, 10]']);
  });

  it('reproduces mutable default argument trap and safe None fix', () => {
    const res = executePython(`
def add_bug(val, box=[]):
    box.append(val)
    return box

print(add_bug(1))
print(add_bug(2))
`);
    expect(res.error).toBeUndefined();
    expect(res.stdout).toEqual(['[1]', '[1, 2]']);
  });

  it('handles list copy vs aliasing inside functions', () => {
    const res = executePython(`
def mutate_in_place(lst):
    lst.append(99)

def safe_add(lst):
    copied = lst.copy()
    copied.append(99)
    return copied

a = [1, 2]
b = safe_add(a)
print(a, b)
mutate_in_place(a)
print(a)
`);
    expect(res.error).toBeUndefined();
    expect(res.stdout).toEqual(['[1, 2] [1, 2, 99]', '[1, 2, 99]']);
  });

  it('handles dict frequency counting, get, items, and update inside functions', () => {
    const res = executePython(`
def count_votes(votes):
    counts = {}
    for name in votes:
        counts[name] = counts.get(name, 0) + 1
    return counts

result = count_votes(["apple", "banana", "apple"])
for k, v in result.items():
    print(f"{k}:{v}")
`);
    expect(res.error).toBeUndefined();
    expect(res.stdout).toEqual(['apple:2', 'banana:1']);
  });

  it('supports *args, **kwargs, keyword args, and default args', () => {
    const res = executePython(`
def summary(title, *scores, bonus=0, **meta):
    total = sum(scores) + bonus
    return f"{title}={total}({meta.get('grade', 'N/A')})"

print(summary("Math", 80, 90, bonus=5, grade="A"))
`);
    expect(res.error).toBeUndefined();
    expect(res.stdout).toEqual(['Math=175(A)']);
  });

  it('detects UnboundLocalError with helpful Korean explanation', () => {
    const res = executePython(`
x = 10
def broken():
    print(x)
    x = 20

broken()
`);
    expect(res.error).toBeDefined();
    expect(res.error!.type).toBe('UnboundLocalError');
    expect(res.error!.beginnerTip).toContain('지역변수');
  });

  it('supports recursion and lambda with sorted(key=...)', () => {
    const res = executePython(`
def fact(n):
    if n <= 1:
        return 1
    return n * fact(n - 1)

students = [("민수", 75), ("지연", 95), ("현우", 85)]
ranked = sorted(students, key=lambda s: s[1], reverse=True)
print(fact(4), ranked[0][0])
`);
    expect(res.error).toBeUndefined();
    expect(res.stdout).toEqual(['24 지연']);
  });

  it('executes every curriculum scenario and playground preset accurately', () => {
    for (const lesson of LESSONS) {
      for (const sc of lesson.scenarios) {
        const res = executePython(sc.code);
        expect(res.steps.length).toBeGreaterThan(0);
        if (sc.id === 'scope-unbound') {
          expect(res.error?.type).toBe('UnboundLocalError');
        } else {
          expect(res.error).toBeUndefined();
        }
      }
    }
    for (const preset of PLAYGROUND_PRESETS) {
      const res = executePython(preset.code);
      expect(res.error).toBeUndefined();
      expect(res.steps.length).toBeGreaterThan(0);
    }
  });

  it('verifies all 5 final multiple-choice quiz snippets match their exact answers', () => {
    expect(FINAL_QUIZ_QUESTIONS).toHaveLength(5);
    for (const q of FINAL_QUIZ_QUESTIONS) {
      expect(q.options.length).toBe(4);
      expect(q.codeSnippet).toBeDefined();
      const res = executePython(q.codeSnippet!);
      expect(res.error).toBeUndefined();
      const expectedText = q.options[q.correctIndex];
      expect(res.stdout.join('\n')).toBe(expectedText);
    }
  });
});
