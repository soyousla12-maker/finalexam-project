export interface ScenarioExample {
  id: string;
  label: string;
  badge?: 'good' | 'trap' | 'info';
  description: string;
  code: string;
}

export interface PitfallComparison {
  title: string;
  wrongTitle: string;
  wrongCode: string;
  wrongReason: string;
  rightTitle: string;
  rightCode: string;
  rightReason: string;
}

export interface QuizItem {
  id: string;
  question: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface FinalQuizItem extends QuizItem {
  topic: string;
}

export interface Lesson {
  id: string;
  number: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  tag: string;
  metaphor: {
    title: string;
    body: string;
  };
  keyPoints: {
    title: string;
    detail: string;
    code?: string;
  }[];
  pitfall: PitfallComparison;
  scenarios: ScenarioExample[];
  quizzes: QuizItem[];
}

export interface GlossaryItem {
  term: string;
  english: string;
  summary: string;
  example: string;
}

export const GLOSSARY: GlossaryItem[] = [
  {
    term: '매개변수',
    english: 'Parameter',
    summary: '함수를 정의할 때 def f(a, b): 괄호 안에 적어 두는 입력 변수 이름표예요.',
    example: 'def add(a, b):  # a, b가 매개변수',
  },
  {
    term: '인자 (전달인자)',
    english: 'Argument',
    summary: '함수를 실제로 호출할 때 f(3, 5)처럼 괄호 안에 넣어주는 실제 값이에요.',
    example: 'add(3, 5)  # 3, 5가 인자',
  },
  {
    term: '반환값 (return)',
    english: 'Return Value',
    summary: '함수가 일을 마친 뒤 호출한 자리로 돌려주는 결과값이에요. return이 없으면 None을 돌려줘요.',
    example: 'return a + b',
  },
  {
    term: '불변 객체',
    english: 'Immutable',
    summary: 'int, float, str, tuple처럼 한 번 만들어지면 안의 내용을 직접 바꿀 수 없는 값이에요.',
    example: 'x = 10; x = 20  # 10이 바뀐 게 아니라 새 객체 20을 가리킴',
  },
  {
    term: '가변 객체',
    english: 'Mutable',
    summary: 'list, dict처럼 만든 뒤에도 내부 요소를 추가·수정·삭제할 수 있는 객체예요.',
    example: 'nums.append(4)  # 같은 리스트(#id) 내부가 직접 바뀜',
  },
  {
    term: '프레임 (스택 프레임)',
    english: 'Stack Frame',
    summary: '함수가 호출될 때마다 임시로 만들어지는 지역변수 이름표 보관함이에요. 함수가 끝나면 사라져요.',
    example: 'Global Frame / swap() Frame',
  },
  {
    term: '공유 참조 (별칭)',
    english: 'Aliasing',
    summary: '서로 다른 두 변수 이름표가 메모리 속 똑같은 리스트나 딕셔너리(#id)를 함께 가리키는 현상이에요.',
    example: 'b = a  # b를 바꾸면 a도 같이 바뀜!',
  },
  {
    term: '언패킹',
    english: 'Unpacking',
    summary: '튜플이나 리스트에 담긴 여러 값을 a, b = (10, 20)처럼 여러 변수에 한 번에 풀어 넣는 문법이에요.',
    example: 'x, y = y, x  # 동시 스왑!',
  },
];

export const LESSONS: Lesson[] = [
  {
    id: 'basics',
    number: '01',
    shortTitle: '함수의 기초와 return',
    title: '함수의 기초와 return vs print()',
    subtitle: '자주 쓰는 코드를 하나로 묶고, 결과를 돌려받는 가장 기본적인 원리를 배워요.',
    tag: '기초 필수',
    metaphor: {
      title: '함수는 "음료 자판기"와 같아요!',
      body: '버튼을 누르면(함수 호출) 안에서 재료를 섞어 음료를 완성한 뒤 밖으로 꺼내주죠(return). 반대로 print()는 자판기 화면에 "완성되었습니다" 글자만 띄우고 컵을 주지 않는 것과 같아요!',
    },
    keyPoints: [
      {
        title: '1. 정의(def)와 호출(Call)은 별개예요',
        detail: 'def로 함수를 만들기만 하면 아직 실행되지 않아요. 함수이름()처럼 괄호를 붙여 불러야 비로소 실행됩니다.',
        code: 'def say_hi():\n    print("안녕!")\n\nsay_hi()  # 여기서 실행!',
      },
      {
        title: '2. print()는 출력, return은 값 반환!',
        detail: 'print()는 화면에 글자를 보여줄 뿐 변수에 값을 남기지 않아요. 계산 결과를 변수에 저장하거나 다른 식에 이어 쓰려면 반드시 return을 써야 해요.',
        code: 'res = add(3, 5)  # return이 있어야 res에 8이 저장됨',
      },
      {
        title: '3. return을 만나면 함수는 즉시 끝나요',
        detail: 'return 아래에 코드가 더 있어도 실행되지 않고 바로 호출한 곳으로 돌아갑니다. return만 쓰거나 생략하면 자동으로 None이 반환돼요.',
        code: 'if age < 0:\n    return "잘못된 나이"  # 여기서 즉시 종료!',
      },
    ],
    pitfall: {
      title: '초보자가 가장 많이 헷갈리는 return vs print()',
      wrongTitle: '❌ print()만 쓰고 값을 더하려고 할 때',
      wrongCode: `def add(a, b):
    print(a + b)

total = add(3, 5) + 10`,
      wrongReason: 'add() 안에 return이 없어서 total 계산 시 None + 10이 되어 TypeError가 발생해요!',
      rightTitle: '✅ return으로 값을 돌려주고 밖에서 활용하기',
      rightCode: `def add(a, b):
    return a + b

total = add(3, 5) + 10
print(total)  # 18`,
      rightReason: 'return이 8을 돌려주므로 add(3, 5) 자리가 8로 바뀌어 8 + 10 = 18이 됩니다.',
    },
    scenarios: [
      {
        id: 'basics-good',
        label: '✅ return으로 값 돌려받기',
        badge: 'good',
        description: '함수 프레임에서 return 값이 생성된 뒤, 호출한 변수 result에 저장되는 흐름을 한 단계씩 보세요.',
        code: `def calc_total(price, count):
    total = price * count
    return total

apple_sum = calc_total(1200, 3)
final_price = apple_sum + 500
print("총 결제액:", final_price)`,
      },
      {
        id: 'basics-none',
        label: '❌ print만 썼을 때 None 반환 확인',
        badge: 'trap',
        description: 'return 없이 print()만 하면 함수가 끝나고 None을 돌려준다는 걸 눈으로 확인해 보세요!',
        code: `def show_sum(a, b):
    print("합계는", a + b)

result = show_sum(10, 20)
print("result 변수 안의 값:", result)`,
      },
      {
        id: 'basics-early',
        label: '⚡ 조기 반환(Early Return)',
        badge: 'info',
        description: '조건에 따라 return을 먼저 만나면 함수가 그 자리에서 바로 끝납니다.',
        code: `def check_pass(score):
    if score >= 60:
        return "합격"
    return "불합격"

a = check_pass(85)
b = check_pass(40)
print(a, b)`,
      },
    ],
    quizzes: [
      {
        id: 'q-basics-1',
        question: '다음 코드를 실행했을 때 출력되는 값은 무엇일까요?',
        codeSnippet: `def double(n):
    print(n * 2)

x = double(5)
print(x)`,
        options: ['10 과 10', '10 과 None', 'None 만 출력', '에러 발생'],
        correctIndex: 1,
        explanation: 'double(5) 안에서 print(10)이 실행되어 10이 먼저 출력되고, return이 없으므로 x에는 None이 저장되어 두 번째 줄에서 None이 출력됩니다.',
      },
      {
        id: 'q-basics-2',
        question: '함수 안에서 return이 실행되는 순간 일어나는 일로 올바른 것은?',
        options: [
          '함수의 나머지 코드를 끝까지 실행한 뒤 마지막에 값을 돌려준다.',
          '값만 화면에 출력하고 함수를 계속 실행한다.',
          '지정한 값을 호출한 곳으로 돌려주고 함수를 즉시 종료한다.',
          '전역변수를 자동으로 삭제한다.',
        ],
        correctIndex: 2,
        explanation: 'return은 함수 실행을 그 자리에서 멈추고, 오른쪽 값을 호출한 곳으로 반환합니다.',
      },
    ],
  },
  {
    id: 'parameters',
    number: '02',
    shortTitle: '매개변수와 인자 활용',
    title: '매개변수(Parameter)와 인자(Argument) 활용',
    subtitle: '위치 인자, 기본값, 키워드 인자부터 *args, **kwargs까지 유연하게 값을 전달해요.',
    tag: '핵심 문법',
    metaphor: {
      title: '매개변수는 "택배 상자 라벨", 인자는 "실제 물건"이에요',
      body: '함수 괄호 안의 변수 이름(매개변수)은 택배를 받을 빈칸이고, 함수를 부를 때 넣는 값(인자)은 실제 내용물이에요. 순서대로 넣거나(위치), 라벨 이름을 적어 넣거나(키워드), 생략 시 기본 물건(기본값)을 쓰도록 정할 수 있어요.',
    },
    keyPoints: [
      {
        title: '1. 위치 인자와 키워드 인자',
        detail: '위치 인자는 왼쪽부터 순서대로 들어가고, 키워드 인자는 name="지수"처럼 매개변수 이름을 지정해 순서와 무관하게 전달할 수 있어요.',
        code: 'intro("민수", 20)        # 위치 인자\nintro(age=20, name="민수")  # 키워드 인자',
      },
      {
        title: '2. 기본값 매개변수 (Default Parameter)',
        detail: 'def greet(name, msg="안녕"): 처럼 기본값을 정해두면 인자를 생략할 수 있어요. 단, 기본값이 있는 매개변수는 항상 오른쪽(뒤)에 와야 해요!',
        code: 'def power(x, n=2):\n    return x ** n',
      },
      {
        title: '3. 가변 인자 *args 와 **kwargs',
        detail: '*args는 남는 위치 인자들을 튜플()로 묶어 받고, **kwargs는 남는 키워드 인자들을 딕셔너리{}로 묶어 받아요.',
        code: 'def add_all(*nums):  # nums는 tuple!\n    return sum(nums)',
      },
    ],
    pitfall: {
      title: '기본값 매개변수 순서 실수',
      wrongTitle: '❌ 기본값 매개변수를 앞쪽에 둘 때',
      wrongCode: `def order(count=1, menu):
    return f"{menu} {count}잔"`,
      wrongReason: 'order("아메리카노")라고 부르면 첫 번째 칸(count)에 들어가야 할지 menu에 들어가야 할지 파이썬이 헷갈려서 SyntaxError가 나요!',
      rightTitle: '✅ 필수 매개변수를 앞에, 기본값은 뒤에!',
      rightCode: `def order(menu, count=1):
    return f"{menu} {count}잔"

print(order("아메리카노"))
print(order("라떼", 3))`,
      rightReason: '필수 값(menu)을 먼저 받고, 생략 가능한 기본값(count=1)을 뒤에 두면 깔끔하게 동작합니다.',
    },
    scenarios: [
      {
        id: 'param-basic',
        label: '📌 위치·기본값·키워드 인자 비교',
        badge: 'good',
        description: '같은 함수라도 호출 방식에 따라 매개변수에 값이 어떻게 매칭되는지 프레임에서 확인해 보세요.',
        code: `def order_coffee(menu, size="Tall", shots=2):
    return f"{menu}({size}, 샷 {shots}개)"

c1 = order_coffee("아메리카노")
c2 = order_coffee("라떼", "Grande")
c3 = order_coffee("모카", shots=1, size="Venti")
print(c1)
print(c2)
print(c3)`,
      },
      {
        id: 'param-varargs',
        label: '📦 *args로 개수 제한 없이 받기',
        badge: 'info',
        description: '*scores가 전달된 여러 숫자를 하나의 tuple 객체로 묶어 받는 모습을 메모리 영역에서 확인해 보세요!',
        code: `def calc_avg(student, *scores):
    avg = sum(scores) / len(scores)
    return f"{student} 평균: {avg}"

print(calc_avg("지민", 80, 90, 100))
print(calc_avg("태현", 70, 85))`,
      },
      {
        id: 'param-kwargs',
        label: '🏷️ **kwargs로 이름표 인자 묶기',
        badge: 'info',
        description: '**info는 키워드 인자들을 자동으로 dict 객체로 만들어 함수에 전달해 줍니다.',
        code: `def make_card(name, **info):
    print("이름:", name)
    for k, v in info.items():
        print(f" - {k}: {v}")

make_card("수진", 학년=2, 전공="컴퓨터")`,
      },
    ],
    quizzes: [
      {
        id: 'q-param-1',
        question: '다음 중 함수 정의 문법이 올바른 것은?',
        options: [
          'def calc(a=1, b): return a + b',
          'def calc(a, b=1, c=2): return a + b + c',
          'def calc(a=1, b, c=2): return a + b + c',
          'def calc(*args, a): return a',
        ],
        correctIndex: 1,
        explanation: '일반 위치 매개변수가 먼저 오고, 기본값이 있는 매개변수는 모두 그 뒤에 와야 문법 오류가 나지 않습니다.',
      },
      {
        id: 'q-param-2',
        question: 'def f(*args): 에서 args의 자료형은 무엇일까요?',
        options: ['list (리스트)', 'tuple (튜플)', 'dict (딕셔너리)', 'int (정수)'],
        correctIndex: 1,
        explanation: '*args는 전달된 여러 위치 인자들을 수정할 수 없는 tuple로 묶어서 받습니다. (**kwargs는 dict로 받습니다.)',
      },
    ],
  },
  {
    id: 'scope',
    number: '03',
    shortTitle: '변수의 범위 (Scope)',
    title: '지역변수와 전역변수 (Scope)',
    subtitle: '함수 안의 이름표(Local)와 바깥 이름표(Global)가 어떻게 분리되는지 이해해요.',
    tag: '시험 단골',
    metaphor: {
      title: 'Global은 "공용 거실", 함수 안은 "비밀 작업실"이에요',
      body: '작업실(함수) 창문으로 거실(Global)에 있는 물건을 구경(읽기)할 수는 있어요. 하지만 작업실 안에서 같은 이름의 이름표를 새로 쓰면(대입 `=`) 거실 것이 아니라 작업실 전용 지역변수가 새로 생겨요!',
    },
    keyPoints: [
      {
        title: '1. 지역변수 (Local)는 함수가 끝나면 사라져요',
        detail: '함수 안에서 만든 변수와 매개변수는 그 함수의 프레임(작업실) 안에만 존재하며 return 후 즉시 정리됩니다.',
        code: 'def f():\n    temp = 99  # 지역변수 (밖에서 접근 불가)',
      },
      {
        title: '2. 함수 안에서 x = ... 를 쓰면 무조건 지역변수!',
        detail: '함수 바깥에 x = 10이 있더라도, 함수 안에 x = 20처럼 대입문이 있으면 파이썬은 x를 그 함수의 지역변수로 취급해요.',
        code: 'x = 10\ndef f():\n    x = 20  # 바깥 x는 그대로 10!',
      },
      {
        title: '3. global 대신 매개변수 + return을 쓰세요',
        detail: 'global x를 쓰면 바깥 변수를 바꿀 순 있지만 코드 추적이 어려워져요. 값을 받아서 return으로 돌려주는 것이 가장 안전하고 좋은 습관이에요.',
        code: 'score = add_bonus(score, 5)  # 깔끔!',
      },
    ],
    pitfall: {
      title: '초보자가 당황하는 UnboundLocalError 함정',
      wrongTitle: '❌ 함수 안에서 바깥 변수를 읽고 바로 수정하려 할 때',
      wrongCode: `count = 0
def increase():
    count = count + 1`,
      wrongReason: '함수 안에 `count = ...` 대입이 있으므로 파이썬은 count를 지역변수로 정합니다. 그런데 오른쪽 `count + 1`을 계산할 때 아직 지역변수 count에 값이 없어 UnboundLocalError가 발생해요!',
      rightTitle: '✅ 매개변수로 받아서 return으로 새 값 돌려주기',
      rightCode: `count = 0
def increase(c):
    return c + 1

count = increase(count)
print(count)  # 1`,
      rightReason: '현재 값을 인자로 넘기고 새 값을 return 받아 다시 저장하면 에러 없이 깔끔하게 동작합니다.',
    },
    scenarios: [
      {
        id: 'scope-shadow',
        label: '🔍 같은 이름 x, 하지만 다른 공간!',
        badge: 'info',
        description: 'Global의 x와 test() 안의 x가 서로 다른 #id 객체를 가리키는 모습을 프레임별로 확인하세요.',
        code: `x = 100

def change():
    x = 999
    print("함수 안 x:", x)

change()
print("함수 밖 x:", x)`,
      },
      {
        id: 'scope-unbound',
        label: '💣 UnboundLocalError 에러 체험하기',
        badge: 'trap',
        description: '실행해 보면 왜 파이썬이 UnboundLocalError를 내는지 친절한 오류 안내와 함께 확인할 수 있어요.',
        code: `score = 10

def add_ten():
    score = score + 10
    return score

add_ten()`,
      },
      {
        id: 'scope-return',
        label: '✅ global 대신 return으로 안전하게 업데이트',
        badge: 'good',
        description: '함수 밖 변수를 업데이트하는 가장 올바른 파이썬 스타일입니다.',
        code: `score = 10

def add_points(current, bonus):
    return current + bonus

score = add_points(score, 15)
print("최종 점수:", score)`,
      },
    ],
    quizzes: [
      {
        id: 'q-scope-1',
        question: '다음 코드의 실행 결과로 올바른 것은?',
        codeSnippet: `a = 5
def func():
    a = 10
func()
print(a)`,
        options: ['10', '5', 'None', 'UnboundLocalError'],
        correctIndex: 1,
        explanation: 'func() 안의 a = 10은 지역변수 a를 새로 만든 것이므로, 바깥의 전역변수 a는 여전히 5를 가리킵니다.',
      },
      {
        id: 'q-scope-2',
        question: '전역변수를 직접 수정할 수 있는 global 키워드보다 return을 권장하는 가장 큰 이유는?',
        options: [
          'global 키워드는 파이썬 3에서 삭제되었기 때문에',
          'global을 쓰면 코드가 느려지고 오류 없이 멈추기 때문에',
          '함수가 어떤 값을 받고 무엇을 돌려주는지 한눈에 보여 버그를 줄이기 때문에',
          'return은 리스트를 쓸 수 없기 때문에',
        ],
        correctIndex: 2,
        explanation: '함수의 입력(매개변수)과 출력(return)이 명확할수록 다른 코드에 예상치 못한 부작용을 주지 않아 유지보수와 디버깅이 쉬워집니다.',
      },
    ],
  },
  {
    id: 'swap',
    number: '04',
    shortTitle: '함수의 Swap 완전 정복',
    title: '함수의 Swap — 왜 되고 왜 안 될까?',
    subtitle: '두 변수의 값을 바꾸는 swap을 통해 파이썬의 변수 참조 원리를 완벽히 정복해요.',
    tag: '핵심 주제 ⭐',
    metaphor: {
      title: '변수는 "상자"가 아니라 값에 붙이는 "화살표(이름표)"예요!',
      body: 'swap(x, y)를 부르면 함수 안의 a, b 이름표가 x, y가 가리키던 값(10, 20)을 똑같이 가리킵니다. 함수 안에서 a, b 화살표끼리 서로 엇갈려 바꿔도 바깥 x, y의 화살표는 움직이지 않아요!',
    },
    keyPoints: [
      {
        title: '1. 파이썬의 한 줄 스왑: a, b = b, a',
        detail: '오른쪽 (b, a) 튜플이 먼저 만들어진 뒤 왼쪽 a, b에 동시에 대입되므로 임시 변수 temp 없이 두 값을 깔끔하게 바꿀 수 있어요.',
        code: 'x = 10; y = 20\nx, y = y, x  # x는 20, y는 10!',
      },
      {
        title: '2. def swap(a, b): 가 바깥 변수를 못 바꾸는 이유',
        detail: '정수(int)나 문자열(str)은 불변(Immutable) 객체예요. 함수 안에서 a, b를 맞바꿔도 지역 이름표 a, b만 바뀌고 함수가 끝나면 사라져요.',
        code: 'def bad_swap(a, b):\n    a, b = b, a  # 지역변수만 바뀜!',
      },
      {
        title: '3. 올바른 해결 ① return b, a / ② 리스트 인덱스 스왑',
        detail: '두 변수 값을 바꾸려면 return b, a로 돌려받아 x, y = swap(x, y) 해야 해요. 반대로 리스트 요소 스왑 arr[i], arr[j] = arr[j], arr[i]는 같은 리스트 객체 내부 칸을 바꾸므로 바로 반영돼요!',
        code: 'x, y = good_swap(x, y)\nswap_list(nums, 0, 2)  # 원본 수정!',
      },
    ],
    pitfall: {
      title: 'C언어처럼 swap(x, y)만 호출하면 되겠지? ❌',
      wrongTitle: '❌ 함수 안에서 매개변수만 바꾸는 경우',
      wrongCode: `def swap(a, b):
    a, b = b, a

x, y = 10, 20
swap(x, y)
print(x, y)  # 여전히 10 20!`,
      wrongReason: '함수 안의 a, b는 지역변수 이름표예요. a와 b가 가리키는 대상을 바꾼다고 해서 바깥 x, y의 화살표가 따라 바뀌지 않습니다.',
      rightTitle: '✅ 튜플로 반환받아 다시 대입하거나 리스트 내부를 바꾸기',
      rightCode: `def swap(a, b):
    return b, a

x, y = 10, 20
x, y = swap(x, y)
print(x, y)  # 20 10!`,
      rightReason: 'return b, a가 (20, 10) 튜플을 돌려주고, x, y = ... 언패킹으로 바깥 이름표 화살표를 새로 연결합니다.',
    },
    scenarios: [
      {
        id: 'swap-fail',
        label: '❌ 실패하는 swap(x, y) — 화살표 직접 보기',
        badge: 'trap',
        description: 'Step 버튼을 눌러보세요! swap() 안의 a, b 화살표만 X자로 교차되고, Global의 x, y는 꿈쩍도 않는 걸 직접 볼 수 있어요.',
        code: `def bad_swap(a, b):
    a, b = b, a
    print("함수 안:", a, b)

x = 10
y = 20
bad_swap(x, y)
print("함수 밖:", x, y)`,
      },
      {
        id: 'swap-return',
        label: '✅ 해결 ① return b, a로 받아서 스왑하기',
        badge: 'good',
        description: '함수에서 (b, a) 튜플을 돌려받아 x, y에 다시 연결하는 정석 패턴입니다.',
        code: `def swap(a, b):
    return b, a

x = 10
y = 20
x, y = swap(x, y)
print("스왑 결과:", x, y)`,
      },
      {
        id: 'swap-list',
        label: '✅ 해결 ② 리스트 요소 swap_list(nums, 0, 2)',
        badge: 'good',
        description: 'arr와 nums가 똑같은 리스트(#id)를 가리키고 있기 때문에, arr[i]와 arr[j]를 바꾸면 원본 nums도 바뀝니다!',
        code: `def swap_list(arr, i, j):
    arr[i], arr[j] = arr[j], arr[i]

nums = [10, 20, 30]
swap_list(nums, 0, 2)
print("스왑 후 리스트:", nums)`,
      },
    ],
    quizzes: [
      {
        id: 'q-swap-1',
        question: '다음 두 함수 실행 후 출력 결과는 각각 무엇일까요?',
        codeSnippet: `def f1(a, b):
    a, b = b, a

def f2(lst):
    lst[0], lst[1] = lst[1], lst[0]

x, y = 1, 2
nums = [1, 2]
f1(x, y)
f2(nums)
print(x, y, nums)`,
        options: [
          '2 1 [2, 1]',
          '1 2 [1, 2]',
          '1 2 [2, 1]',
          '2 1 [1, 2]',
        ],
        correctIndex: 2,
        explanation: 'f1은 지역 이름표 a, b만 바꾸므로 x, y는 그대로 1, 2입니다. 반면 f2는 nums와 같은 리스트 객체를 공유해 0번·1번 칸을 직접 바꾸므로 [2, 1]이 됩니다!',
      },
      {
        id: 'q-swap-2',
        question: '파이썬에서 a, b = b, a 가 임시 변수 temp 없이 작동하는 원리는 무엇일까요?',
        options: [
          '오른쪽 b, a를 먼저 튜플로 묶어 값을 확보한 뒤 왼쪽에 동시에 대입하기 때문',
          'a가 자동으로 전역변수가 되기 때문',
          '왼쪽부터 차례대로 대입하기 때문',
          '리스트로 자동 변환되기 때문',
        ],
        correctIndex: 0,
        explanation: '대입문은 항상 오른쪽 식(b, a)을 먼저 평가해 (b값, a값) 튜플을 만든 후, 왼쪽 변수들에 순서대로 언패킹합니다.',
      },
    ],
  },
  {
    id: 'lists',
    number: '05',
    shortTitle: '함수에서 List 활용하기',
    title: '함수에서 List 활용과 공유 참조',
    subtitle: '리스트를 함수에 넘길 때 원본이 바뀌는 이유와 안전하게 다루는 법을 익혀요.',
    tag: '핵심 주제 ⭐',
    metaphor: {
      title: '리스트는 "공유 문서(구글 독스)"와 같아요!',
      body: '함수에 리스트를 넘기면 문서를 복사해 주는 게 아니라 **공유 링크**를 넘겨줍니다. 함수 안에서 .append()나 .sort()로 수정하면 바깥 리스트도 함께 바뀐다는 걸 꼭 기억하세요!',
    },
    keyPoints: [
      {
        title: '1. 원본 직접 수정(In-place) vs 새 리스트 반환(Pure)',
        detail: 'lst.append(x), lst.sort()처럼 메서드로 직접 고치면 원본이 바뀌고 반환값은 None이에요. 반대로 새 리스트 result = []를 만들어 채워 return하면 원본은 안전하게 유지됩니다.',
        code: 'new_lst = lst.copy()  # 또는 lst[:]',
      },
      {
        title: '2. 복사할 땐 b = a 가 아니라 .copy() 또는 [:]!',
        detail: 'b = a 는 복사본을 만드는 게 아니라 같은 리스트(#id)를 가리키는 또 하나의 이름표(별명)를 붙일 뿐이에요.',
        code: 'b = a.copy()  # 독립된 새 리스트(#id) 생성!',
      },
      {
        title: '3. 시험 1순위 함정: 기본값에 빈 리스트 [] 쓰지 마세요!',
        detail: 'def f(x, box=[]): 처럼 기본값에 가변 객체 []를 쓰면 def 시점에 딱 한 번만 만들어져 함수를 부를 때마다 이전 데이터가 계속 쌓여요! 기본값은 반드시 None을 쓰고 함수 안에서 box = []를 만드세요.',
        code: 'def add_safe(x, box=None):\n    if box is None:\n        box = []',
      },
    ],
    pitfall: {
      title: '가변 기본 인자(Mutable Default Argument) 함정',
      wrongTitle: '❌ 매개변수 기본값에 box=[] 를 넣었을 때',
      wrongCode: `def add_item(item, box=[]):
    box.append(item)
    return box

print(add_item("사과"))
print(add_item("바나나"))  # ['사과', '바나나']!!`,
      wrongReason: '기본값 리스트 []는 함수를 호출할 때마다 새로 생기지 않고, def가 실행될 때 딱 한 번 만들어진 리스트를 계속 재사용합니다!',
      rightTitle: '✅ 기본값은 None으로 두고 함수 안에서 새 리스트 만들기',
      rightCode: `def add_item(item, box=None):
    if box is None:
        box = []
    box.append(item)
    return box

print(add_item("사과"))    # ['사과']
print(add_item("바나나"))  # ['바나나']`,
      rightReason: '호출할 때마다 box is None 검사를 통해 매번 깨끗한 새 리스트가 만들어집니다.',
    },
    scenarios: [
      {
        id: 'list-mutate-vs-new',
        label: '✏️ 원본 수정 vs 새 리스트 반환 비교',
        badge: 'info',
        description: 'append_score는 원본 리스트의 화살표가 가리키는 객체를 직접 수정하고, filter_pass는 새 리스트 객체를 만들어 반환합니다.',
        code: `def add_bonus(scores, pt):
    for i in range(len(scores)):
        scores[i] += pt

def get_passed(scores):
    passed = []
    for s in scores:
        if s >= 70:
            passed.append(s)
    return passed

my_scores = [65, 80, 55]
add_bonus(my_scores, 10)
result = get_passed(my_scores)
print("원본:", my_scores)
print("합격자:", result)`,
      },
      {
        id: 'list-copy',
        label: '🛡️ .copy() 로 원본 보호하기 vs 그냥 대입',
        badge: 'good',
        description: 'sort()와 copy()를 사용할 때 메모리에서 리스트 객체(#id)가 1개인지 2개인지 비교해 보세요!',
        code: `def top_two(nums):
    copied = nums.copy()
    copied.sort(reverse=True)
    return copied[:2]

origin = [30, 10, 50, 20]
best = top_two(origin)
print("원본 유지:", origin)
print("상위 2개:", best)`,
      },
      {
        id: 'list-default-trap',
        label: '💣 def add(x, box=[]) 함정 메모리로 보기',
        badge: 'trap',
        description: '첫 번째 줄 def 시점에 만들어진 리스트(#id)에 두 번의 호출이 계속 append하는 장면을 단계별로 직접 확인해 보세요!',
        code: `def add_bug(x, box=[]):
    box.append(x)
    return box

a = add_bug(1)
b = add_bug(2)
print("a:", a)
print("b:", b)
print("같은 객체인가?", a is b)`,
      },
    ],
    quizzes: [
      {
        id: 'q-list-1',
        question: '다음 코드의 실행 결과는 무엇일까요?',
        codeSnippet: `def mystery(arr):
    arr.append(4)
    arr = [10, 20]
    arr.append(30)

nums = [1, 2, 3]
mystery(nums)
print(nums)`,
        options: ['[1, 2, 3]', '[1, 2, 3, 4]', '[10, 20, 30]', '[1, 2, 3, 4, 30]'],
        correctIndex: 1,
        explanation: 'arr.append(4)까지는 nums와 같은 리스트를 직접 수정해 [1, 2, 3, 4]가 됩니다. 그다음 arr = [10, 20]은 지역변수 arr만 새 리스트를 가리키게 바꾼 것이므로 nums에는 영향이 없습니다!',
      },
      {
        id: 'q-list-2',
        question: '함수로 리스트를 전달받아 정렬하되, 바깥의 원본 리스트 순서는 바꾸고 싶지 않을 때 가장 알맞은 방법은?',
        options: [
          'temp = lst 후 temp.sort() 사용',
          'lst.sort() 호출 후 return lst',
          'sorted(lst) 또는 lst.copy() 후 정렬 사용',
          'global lst 선언 후 lst.sort()',
        ],
        correctIndex: 2,
        explanation: 'temp = lst는 같은 리스트를 가리킬 뿐 복사가 되지 않아요. sorted(lst)나 lst.copy()를 써야 원본과 분리된 새 리스트가 만들어집니다.',
      },
    ],
  },
  {
    id: 'dicts',
    number: '06',
    shortTitle: '함수에서 딕셔너리 사용',
    title: '함수에서 딕셔너리(Dictionary) 활용하기',
    subtitle: '데이터 집계(빈도수 세기), 성적/재고 업데이트, .get()과 .items() 패턴을 익혀요.',
    tag: '핵심 주제 ⭐',
    metaphor: {
      title: '딕셔너리는 "이름표가 붙은 공용 사물함"이에요',
      body: '리스트가 0, 1, 2 번호 순서로 찾는다면 딕셔너리는 "사과", "철수" 같은 키(Key)로 바로 꺼내 써요. 리스트와 마찬가지로 가변(Mutable) 객체라서 함수에 넘기면 사물함 안의 내용물을 직접 추가·수정할 수 있어요.',
    },
    keyPoints: [
      {
        title: '1. 안전하게 조회·집계하는 .get(key, 기본값)',
        detail: 'd[key]는 없는 키를 찾으면 KeyError로 멈추지만, d.get(key, 0)은 키가 없을 때 0을 돌려줘서 함수에서 개수 세기에 딱 좋아요!',
        code: 'counts[word] = counts.get(word, 0) + 1',
      },
      {
        title: '2. 키와 값을 동시에 순회하는 .items()',
        detail: 'for name, score in scores.items(): 형태로 함수 안에서 딕셔너리 전체를 깔끔하게 분석·필터링할 수 있어요.',
        code: 'for k, v in d.items():\n    if v >= 80: ...',
      },
      {
        title: '3. 원본 장부 수정 vs 새 딕셔너리 반환',
        detail: '재고·점수 장부를 직접 갱신하는 함수(update_stock)는 전달받은 dict를 직접 바꾸고, 분석·변환 함수(count_items)는 새 dict를 만들어 return해요.',
        code: 'def copy_and_boost(scores):  # scores.copy() 활용',
      },
    ],
    pitfall: {
      title: '없는 키를 바로 += 1 하려다 KeyError 만나는 실수',
      wrongTitle: '❌ 키가 있는지 확인 없이 counts[w] += 1 할 때',
      wrongCode: `def count_words(words):
    counts = {}
    for w in words:
        counts[w] += 1  # KeyError!
    return counts`,
      wrongReason: '처음 등장한 단어는 counts 딕셔너리에 아직 키가 없기 때문에 counts[w]를 꺼내는 순간 KeyError가 발생해요.',
      rightTitle: '✅ .get(w, 0) + 1 로 간결하고 안전하게 집계하기',
      rightCode: `def count_words(words):
    counts = {}
    for w in words:
        counts[w] = counts.get(w, 0) + 1
    return counts`,
      rightReason: '키가 처음 나오면 0을 가져와 +1 해서 1로 저장하고, 이미 있으면 기존 개수에 +1 해줍니다.',
    },
    scenarios: [
      {
        id: 'dict-counter',
        label: '🧮 실전 ① 투표/빈도수 세기 함수 (.get)',
        badge: 'good',
        description: '빈 딕셔너리 counts에 .get(name, 0) + 1로 하나씩 채워져 가는 모습을 단계별로 살펴보세요.',
        code: `def count_votes(votes):
    counts = {}
    for name in votes:
        counts[name] = counts.get(name, 0) + 1
    return counts

ballots = ["사과", "포도", "사과", "귤", "사과"]
result = count_votes(ballots)
print("집계 결과:", result)`,
      },
      {
        id: 'dict-mutate',
        label: '📝 실전 ② 학생 성적 장부 업데이트 함수',
        badge: 'info',
        description: 'scores 딕셔너리를 함수에 넘기면 같은 딕셔너리(#id)의 값이 직접 수정되는 걸 확인해 보세요.',
        code: `def add_bonus(board, name, bonus):
    board[name] = board.get(name, 0) + bonus

def print_report(board):
    for student, score in board.items():
        print(f"{student}: {score}점")

scores = {"민수": 80, "지연": 92}
add_bonus(scores, "민수", 5)
add_bonus(scores, "현우", 75)
print_report(scores)`,
      },
      {
        id: 'dict-filter',
        label: '🔍 실전 ③ 조건에 맞는 항목만 새 딕셔너리로 반환',
        badge: 'good',
        description: '.items()를 이용해 원본 딕셔너리는 건드리지 않고, 장학생만 추린 새 딕셔너리를 반환합니다.',
        code: `def get_honors(scores, cutline):
    honors = {}
    for name, score in scores.items():
        if score >= cutline:
            honors[name] = score
    return honors

all_scores = {"민수": 78, "지연": 95, "태오": 88}
top = get_honors(all_scores, 85)
print("전체:", all_scores)
print("우수자:", top)`,
      },
    ],
    quizzes: [
      {
        id: 'q-dict-1',
        question: '다음 코드 실행 후 inventory["우유"]의 값은 무엇일까요?',
        codeSnippet: `def restock(stock, item, qty):
    stock[item] = stock.get(item, 0) + qty

inventory = {"빵": 3}
restock(inventory, "우유", 5)
restock(inventory, "우유", 2)`,
        options: ['KeyError 발생', '2', '5', '7'],
        correctIndex: 3,
        explanation: 'inventory는 가변 객체인 dict이므로 함수 안에서 직접 수정됩니다. 처음 "우유"는 0+5=5가 되고, 두 번째 호출에서 5+2=7이 됩니다.',
      },
      {
        id: 'q-dict-2',
        question: '딕셔너리의 키와 값을 한 번에 꺼내 반복문으로 처리할 때 사용하는 메서드는?',
        options: ['d.keys()', 'd.values()', 'd.items()', 'd.get()'],
        correctIndex: 2,
        explanation: 'd.items()는 (키, 값) 쌍을 하나씩 꺼내 주므로 for k, v in d.items(): 처럼 쓸 수 있습니다.',
      },
    ],
  },
  {
    id: 'patterns',
    number: '07',
    shortTitle: '응용 패턴 & 총정리',
    title: '함수 응용 패턴 & 기말고사 최종 점검',
    subtitle: '다중 반환값, 재귀 함수의 Call Stack, lambda와 sorted까지 한눈에 마무리해요.',
    tag: '심화·총정리',
    metaphor: {
      title: '작은 함수 레고 블록들을 조립해 큰 프로그램을 만들어요!',
      body: '하나의 함수는 한 가지 일만 깔끔하게 처리하게 만들고, 다른 함수가 그 결과를 받아 이어서 처리하게 연결하면 읽기 쉽고 시험·실전에서도 실수가 줄어듭니다.',
    },
    keyPoints: [
      {
        title: '1. 다중 반환값 (Multiple Return Values)',
        detail: 'return a, b 처럼 쉼표로 여러 값을 반환하면 파이썬이 자동으로 튜플 (a, b)로 묶어 돌려주고, 호출하는 쪽에서 x, y = func()로 바로 풀어 받을 수 있어요.',
        code: 'lo, hi = min_max([4, 9, 2, 7])',
      },
      {
        title: '2. 재귀 함수 (Recursive Function) 와 Call Stack',
        detail: '함수가 자기 자신을 다시 호출할 때는 반드시 끝나는 조건(Base Case)이 있어야 해요. 호출할 때마다 프레임이 층층이 쌓였다가 return하며 위에서부터 풀려나갑니다.',
        code: 'def fact(n):\n    if n <= 1: return 1\n    return n * fact(n - 1)',
      },
      {
        title: '3. lambda 한 줄 함수와 sorted(..., key=...)',
        detail: '간단한 정렬 기준 등을 전달할 때 def 대신 lambda x: x[1] 처럼 이름 없는 짧은 함수를 바로 넘겨줄 수 있어요.',
        code: 'sorted(items, key=lambda x: x[1], reverse=True)',
      },
    ],
    pitfall: {
      title: '재귀 함수에서 종료 조건(Base Case)을 빼먹는 실수',
      wrongTitle: '❌ 멈추는 조건 없이 자기 자신을 계속 부를 때',
      wrongCode: `def countdown(n):
    print(n)
    countdown(n - 1)  # 언제 멈출까?`,
      wrongReason: 'n이 0이나 음수가 되어도 멈추지 않아 프레임이 계속 쌓이다가 RecursionError가 발생해요.',
      rightTitle: '✅ 가장 작은 경우(Base Case)를 맨 위에 적기',
      rightCode: `def countdown(n):
    if n <= 0:
        return
    print(n)
    countdown(n - 1)`,
      rightReason: 'n <= 0일 때 return으로 끊어주면 쌓였던 함수 프레임들이 차례로 안전하게 종료됩니다.',
    },
    scenarios: [
      {
        id: 'pat-multi-return',
        label: '📦 다중 반환: 최솟값·최댓값·평균 한 번에 받기',
        badge: 'good',
        description: 'return이 만든 튜플이 어떻게 언패킹되어 여러 변수에 들어가는지 확인해 보세요.',
        code: `def analyze(nums):
    lo = min(nums)
    hi = max(nums)
    avg = sum(nums) / len(nums)
    return lo, hi, avg

scores = [70, 95, 80, 60]
low, high, mean = analyze(scores)
print(f"최저:{low}, 최고:{high}, 평균:{mean}")`,
      },
      {
        id: 'pat-recursion',
        label: '🪜 재귀 함수 factorial(4) — 프레임 쌓임 보기',
        badge: 'info',
        description: 'Frames 영역을 주목하세요! fact(4) → fact(3) → fact(2) → fact(1) 순으로 쌓였다가 반대로 반환되며 사라지는 걸 볼 수 있어요.',
        code: `def fact(n):
    if n <= 1:
        return 1
    sub = fact(n - 1)
    return n * sub

ans = fact(4)
print("4! =", ans)`,
      },
      {
        id: 'pat-lambda',
        label: '⚡ lambda와 sorted(key=...) 성적순 정렬',
        badge: 'good',
        description: '딕셔너리 리스트나 튜플 리스트에서 원하는 기준(점수)으로 정렬하는 실전 패턴입니다.',
        code: `students = [
    {"name": "민수", "score": 78},
    {"name": "지연", "score": 95},
    {"name": "태오", "score": 88}
]

ranked = sorted(students, key=lambda s: s["score"], reverse=True)
for idx, st in enumerate(ranked, 1):
    print(f"{idx}등: {st['name']} ({st['score']}점)")`,
      },
    ],
    quizzes: [
      {
        id: 'q-pat-1',
        question: '다음 코드에서 analyze([10, 20, 30])가 반환하는 값의 자료형은 무엇일까요?',
        codeSnippet: `def analyze(nums):
    return min(nums), max(nums)`,
        options: ['list', 'dict', 'tuple', 'int'],
        correctIndex: 2,
        explanation: 'return 뒤에 쉼표로 여러 값을 나열하면 파이썬은 자동으로 하나의 tuple(튜플)로 묶어서 반환합니다.',
      },
      {
        id: 'q-pat-2',
        question: '다음 중 함수 호출 시 바깥의 원본 객체가 변경될 수 있는 자료형 조합은?',
        options: [
          'int, str',
          'tuple, bool',
          'list, dict',
          'float, None',
        ],
        correctIndex: 2,
        explanation: 'list와 dict는 가변(Mutable) 객체이므로 함수 안에서 메서드로 수정하거나 요소에 대입하면 바깥의 원본 객체가 바뀝니다.',
      },
    ],
  },
];

export const PLAYGROUND_PRESETS: ScenarioExample[] = [
  {
    id: 'play-swap',
    label: 'Swap 3종 비교 실습',
    description: '안 되는 swap, return swap, 리스트 swap을 한 번에 비교해 보세요.',
    code: `def bad_swap(a, b):
    a, b = b, a

def good_swap(a, b):
    return b, a

def list_swap(arr, i, j):
    arr[i], arr[j] = arr[j], arr[i]

x, y = 10, 20
bad_swap(x, y)
print("bad_swap 후:", x, y)

x, y = good_swap(x, y)
print("good_swap 후:", x, y)

nums = [100, 200, 300]
list_swap(nums, 0, 2)
print("list_swap 후:", nums)`,
  },
  {
    id: 'play-gradebook',
    label: '함수 + 리스트 + 딕셔너리 종합 실습',
    description: '학생 점수 리스트를 받아 딕셔너리로 등급별 인원수를 집계하는 종합 예제입니다.',
    code: `def get_grade(score):
    if score >= 90:
        return "A"
    elif score >= 80:
        return "B"
    return "C"

def summarize_grades(students):
    summary = {}
    for name, score in students:
        g = get_grade(score)
        summary[g] = summary.get(g, 0) + 1
    return summary

class_scores = [("민수", 92), ("지연", 85), ("현우", 95), ("수진", 74)]
result = summarize_grades(class_scores)
print("등급 집계:", result)`,
  },
  {
    id: 'play-blank',
    label: '빈 에디터에서 자유 코딩',
    description: '원하는 파이썬 함수 코드를 자유롭게 작성하고 Step별로 메모리 흐름을 확인하세요.',
    code: `def greet(name, times=2):
    msg = []
    for i in range(times):
        msg.append(f"{name}님 안녕!")
    return msg

res = greet("파이썬", times=3)
print(res)`,
  },
];

export const FINAL_QUIZ_QUESTIONS: FinalQuizItem[] = [
  {
    id: 'final-q1',
    topic: '함수 기초 · return',
    question: '다음 코드를 실행하면 화면에 무엇이 출력될까요?',
    codeSnippet: `def add(a, b):
    return a + b

print(add(2, 3))`,
    options: ['2', '3', '5', '23'],
    correctIndex: 2,
    explanation: 'add(2, 3)은 2 + 3을 계산한 결과인 5를 return으로 돌려주므로 화면에 5가 출력됩니다.',
  },
  {
    id: 'final-q2',
    topic: '매개변수 · 기본값',
    question: '다음처럼 괄호를 비우고 greet()를 호출하면 무엇이 출력될까요?',
    codeSnippet: `def greet(name="철수"):
    return name + " 안녕!"

print(greet())`,
    options: ['안녕!', '철수 안녕!', 'name 안녕!', '에러가 발생한다'],
    correctIndex: 1,
    explanation: 'name="철수"처럼 기본값이 정해져 있으면 인자를 넣지 않고 불러도 기본값 "철수"가 자동으로 들어갑니다.',
  },
  {
    id: 'final-q3',
    topic: '함수의 Swap',
    question: '다음 코드를 실행하면 마지막 줄에서 x와 y는 무엇으로 출력될까요?',
    codeSnippet: `def swap(a, b):
    a, b = b, a

x = 1
y = 2
swap(x, y)
print(x, y)`,
    options: ['1 2', '2 1', '1 1', '2 2'],
    correctIndex: 0,
    explanation: 'swap 함수 안의 지역변수 a, b만 서로 바뀌고 바깥 변수 x, y는 그대로이므로 1 2가 출력됩니다.',
  },
  {
    id: 'final-q4',
    topic: '함수에서 List 활용',
    question: '다음 코드를 실행하면 my_list는 어떻게 출력될까요?',
    codeSnippet: `def add_four(nums):
    nums.append(4)

my_list = [1, 2, 3]
add_four(my_list)
print(my_list)`,
    options: ['[1, 2, 3]', '[4]', '[1, 2, 3, 4]', '[4, 1, 2, 3]'],
    correctIndex: 2,
    explanation: '리스트는 내용을 바꿀 수 있는 가변 객체이므로, 함수 안에서 append(4)를 하면 원래 리스트 끝에 4가 붙습니다.',
  },
  {
    id: 'final-q5',
    topic: '함수에서 딕셔너리 활용',
    question: '다음 코드를 실행하면 my_scores["국어"]의 값은 무엇으로 출력될까요?',
    codeSnippet: `def update_score(scores):
    scores["국어"] = 90

my_scores = {"국어": 80, "수학": 70}
update_score(my_scores)
print(my_scores["국어"])`,
    options: ['70', '80', '90', '170'],
    correctIndex: 2,
    explanation: '딕셔너리도 함수 안에서 값을 직접 바꿀 수 있어요. "국어"의 값이 80에서 90으로 바뀌어 90이 출력됩니다.',
  },
];
