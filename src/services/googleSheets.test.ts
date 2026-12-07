import { afterEach, describe, expect, it, vi } from 'vitest';
import { FINAL_QUIZ_QUESTIONS } from '../data/lessons';
import {
  buildSheetPayload,
  DEFAULT_WEBHOOK_URL,
  getConfiguredWebhookUrl,
  isValidWebhookUrl,
  submitToGoogleSheets,
} from './googleSheets';

describe('Google Sheets integration service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('provides the pre-configured default Google Sheets webhook URL automatically', () => {
    expect(getConfiguredWebhookUrl()).toBe(DEFAULT_WEBHOOK_URL);
    expect(isValidWebhookUrl(getConfiguredWebhookUrl())).toBe(true);
  });

  it('validates webhook URLs properly', () => {
    expect(isValidWebhookUrl('https://script.google.com/macros/s/abc/exec')).toBe(true);
    expect(isValidWebhookUrl('not-a-url')).toBe(false);
    expect(isValidWebhookUrl('')).toBe(false);
  });

  it('builds a complete payload including student info, answers, and grading count', () => {
    const answers = {
      'final-q1': 2, // correct (5)
      'final-q2': 1, // correct (철수 안녕!)
      'final-q3': 1, // wrong (2 1 instead of 1 2)
      'final-q4': 2, // correct ([1, 2, 3, 4])
      'final-q5': 2, // correct (90)
    };
    const payload = buildSheetPayload(
      FINAL_QUIZ_QUESTIONS,
      answers,
      ' 컴퓨터공학과 ',
      ' 20261234 ',
      ' 홍길동 ',
      '2026-12-07',
      ' 시각화가 좋아요! ',
      ' 설명이 쉬워요! '
    );

    expect(payload.department).toBe('컴퓨터공학과');
    expect(payload.studentId).toBe('20261234');
    expect(payload.studentName).toBe('홍길동');
    expect(payload.date).toBe('2026-12-07');
    expect(payload.totalQuestions).toBe(5);
    expect(payload.correctCount).toBe(4);
    expect(payload.totalScore).toBe(100);
    expect(payload.myScore).toBe(80);
    expect(payload.praiseComment1).toBe('시각화가 좋아요!');
    expect(payload.praiseComment2).toBe('설명이 쉬워요!');
    expect(payload.answers[0]).toEqual({
      questionNumber: 1,
      topic: '함수 기초 · return',
      selectedChoice: 3,
      selectedText: '5',
      isCorrect: true,
    });
    expect(payload.answers[2].isCorrect).toBe(false);
  });

  it('returns not-configured status when no webhook URL is set', async () => {
    const payload = buildSheetPayload(
      FINAL_QUIZ_QUESTIONS,
      {},
      '컴퓨터공학과',
      '20261234',
      '홍길동',
      '2026-12-07'
    );
    const res = await submitToGoogleSheets(payload, '');
    expect(res.status).toBe('not-configured');
  });

  it('sends POST with text/plain header and handles JSON { ok: true } response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ ok: true }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const payload = buildSheetPayload(
      FINAL_QUIZ_QUESTIONS,
      {},
      '컴퓨터공학과',
      '20261234',
      '홍길동',
      '2026-12-07'
    );
    const res = await submitToGoogleSheets(
      payload,
      'https://script.google.com/macros/s/test-deploy/exec'
    );

    expect(res.status).toBe('saved');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].headers['Content-Type']).toBe('text/plain;charset=utf-8');
  });

  it('falls back to no-cors POST when standard CORS read throws', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('CORS blocked response'))
      .mockResolvedValueOnce({ type: 'opaque' });
    vi.stubGlobal('fetch', fetchMock);

    const payload = buildSheetPayload(
      FINAL_QUIZ_QUESTIONS,
      {},
      '컴퓨터공학과',
      '20261234',
      '홍길동',
      '2026-12-07'
    );
    const res = await submitToGoogleSheets(
      payload,
      'https://script.google.com/macros/s/test-deploy/exec'
    );

    expect(res.status).toBe('saved-opaque');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].mode).toBe('no-cors');
  });
});
