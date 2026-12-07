import { FinalQuizItem } from '../data/lessons';

const WEBHOOK_STORAGE_KEY = 'pyfunc-lab-gsheet-url-v1';

export const DEFAULT_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzvFR9p8JfgWiGuVIr5k9kWN84vVOHs7RmT-XuZLSFve7Xva7qmOjxjgh8-m1lGfA7jVw/exec';

export const APPS_SCRIPT_TEMPLATE = `function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, message: 'PyFunc Lab Google Sheets Webhook Ready' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var data = JSON.parse(e.postData.contents);

    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        '제출시각',
        '학과',
        '학번',
        '이름',
        '날짜',
        '문제1 답안',
        '문제2 답안',
        '문제3 답안',
        '문제4 답안',
        '문제5 답안',
        '정답여부(1~5)',
        '총점',
        '본인 점수',
        '칭찬 코멘트 1',
        '칭찬 코멘트 2'
      ]);
      sheet.getRange(1, 1, 1, 15).setFontWeight('bold');
    }

    var ans = data.answers || [];
    var choiceText = function(idx) {
      var item = ans[idx];
      return item ? (item.selectedChoice + '번 (' + item.selectedText + ')') : '';
    };
    var oxString = ans.map(function(item) {
      return item.isCorrect ? 'O' : 'X';
    }).join(' / ');

    var timestamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    var totalScore = data.totalScore !== undefined ? data.totalScore : (data.totalQuestions || 5);
    var myScore = data.myScore !== undefined ? data.myScore : (data.correctCount || 0);

    sheet.appendRow([
      timestamp,
      String(data.department || ''),
      String(data.studentId || ''),
      String(data.studentName || ''),
      String(data.date || ''),
      choiceText(0),
      choiceText(1),
      choiceText(2),
      choiceText(3),
      choiceText(4),
      oxString,
      Number(totalScore),
      Number(myScore),
      String(data.praiseComment1 || ''),
      String(data.praiseComment2 || '')
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export interface SheetAnswerRecord {
  questionNumber: number;
  topic: string;
  selectedChoice: number;
  selectedText: string;
  isCorrect: boolean;
}

export interface SheetSubmissionPayload {
  department: string;
  studentId: string;
  studentName: string;
  date: string;
  answers: SheetAnswerRecord[];
  correctCount: number;
  totalQuestions: number;
  totalScore: number;
  myScore: number;
  praiseComment1: string;
  praiseComment2: string;
}

export interface SheetSubmitResult {
  status: 'saved' | 'saved-opaque' | 'not-configured' | 'error';
  message: string;
}

export function getEnvWebhookUrl(): string {
  try {
    const envUrl = (import.meta.env?.VITE_GOOGLE_SHEETS_WEBHOOK_URL ?? '').trim();
    if (envUrl) return envUrl;
  } catch {
    // ignore env errors
  }
  return DEFAULT_WEBHOOK_URL;
}

export function getConfiguredWebhookUrl(): string {
  try {
    const saved = localStorage.getItem(WEBHOOK_STORAGE_KEY)?.trim();
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }
  return getEnvWebhookUrl();
}

export function saveWebhookUrl(url: string): void {
  const trimmed = url.trim();
  try {
    if (trimmed) {
      localStorage.setItem(WEBHOOK_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(WEBHOOK_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isValidWebhookUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildSheetPayload(
  questions: FinalQuizItem[],
  answersMap: Record<string, number>,
  department: string,
  studentId: string,
  studentName: string,
  date: string,
  praiseComment1 = '',
  praiseComment2 = ''
): SheetSubmissionPayload {
  const answers: SheetAnswerRecord[] = questions.map((q, idx) => {
    const chosenIdx = answersMap[q.id] ?? 0;
    return {
      questionNumber: idx + 1,
      topic: q.topic,
      selectedChoice: chosenIdx + 1,
      selectedText: q.options[chosenIdx] ?? '',
      isCorrect: chosenIdx === q.correctIndex,
    };
  });

  const correctCount = answers.filter((a) => a.isCorrect).length;
  const totalScore = 100;
  const myScore =
    questions.length > 0 ? Math.round((correctCount / questions.length) * totalScore) : 0;

  return {
    department: department.trim(),
    studentId: studentId.trim(),
    studentName: studentName.trim(),
    date: date.trim(),
    answers,
    correctCount,
    totalQuestions: questions.length,
    totalScore,
    myScore,
    praiseComment1: praiseComment1.trim(),
    praiseComment2: praiseComment2.trim(),
  };
}

export async function submitToGoogleSheets(
  payload: SheetSubmissionPayload,
  overrideUrl?: string
): Promise<SheetSubmitResult> {
  const url = (overrideUrl ?? getConfiguredWebhookUrl()).trim();
  if (!url) {
    return {
      status: 'not-configured',
      message:
        '구글 스프레드시트 웹 앱 URL이 아직 연결되지 않아 이 화면에만 기록되었습니다. 상단의 "구글 시트 연결 설정"에서 URL을 등록해 주세요.',
    };
  }

  if (!isValidWebhookUrl(url)) {
    return {
      status: 'error',
      message: '올바른 https:// 웹 앱 URL 형식이 아니에요. 연결 설정을 확인해 주세요.',
    };
  }

  try {
    // Use text/plain to avoid CORS preflight OPTIONS requests on Google Apps Script
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      redirect: 'follow',
    });

    if (!res.ok) {
      return {
        status: 'error',
        message: `스프레드시트 서버 응답 오류 (HTTP ${res.status})가 발생했습니다.`,
      };
    }

    const text = await res.text();
    try {
      const parsed = JSON.parse(text) as { ok?: boolean; error?: string };
      if (parsed.ok === false) {
        return {
          status: 'error',
          message: `Apps Script 저장 실패: ${parsed.error ?? '알 수 없는 오류'}`,
        };
      }
    } catch {
      // Non-JSON 200 OK response
    }

    return {
      status: 'saved',
      message: '학번, 이름, 날짜 및 답안이 구글 스프레드시트에 정상 저장되었습니다.',
    };
  } catch {
    // Some Google Workspace redirects block reading the response via CORS; retry in no-cors mode
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(payload),
      });
      return {
        status: 'saved-opaque',
        message:
          '구글 스프레드시트로 제출 요청을 전송했습니다. 스프레드시트에 새 행이 추가되었는지 확인해 주세요.',
      };
    } catch (err) {
      return {
        status: 'error',
        message: `네트워크 오류로 구글 스프레드시트에 전송하지 못했습니다. (${err instanceof Error ? err.message : '연결 실패'
          })`,
      };
    }
  }
}

export async function testGoogleSheetsConnection(
  url: string
): Promise<{ ok: boolean; message: string }> {
  if (!isValidWebhookUrl(url)) {
    return { ok: false, message: 'https:// 로 시작하는 올바른 Apps Script 웹 앱 URL을 입력해 주세요.' };
  }
  try {
    const res = await fetch(url.trim(), { method: 'GET', redirect: 'follow' });
    if (!res.ok) {
      return { ok: false, message: `응답 오류 (HTTP ${res.status}). 배포 액세스 권한이 "모든 사용자"인지 확인해 주세요.` };
    }
    const text = await res.text();
    try {
      const parsed = JSON.parse(text) as { ok?: boolean; message?: string };
      if (parsed.ok) {
        return { ok: true, message: '연결 확인 완료! 구글 스프레드시트에 저장할 준비가 되었습니다.' };
      }
    } catch {
      // ignore non-JSON
    }
    return { ok: true, message: '웹 앱 URL 응답이 확인되었습니다.' };
  } catch {
    return {
      ok: false,
      message:
        '직접 연결 응답을 읽을 수 없습니다. URL이 올바르고 Apps Script 배포 시 "모든 사용자" 액세스로 설정되었는지 확인해 주세요.',
    };
  }
}
