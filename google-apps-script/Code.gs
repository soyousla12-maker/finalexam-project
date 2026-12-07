function doGet() {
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
        '학번',
        '이름',
        '날짜',
        '문제1 답안',
        '문제2 답안',
        '문제3 답안',
        '문제4 답안',
        '문제5 답안',
        '정답여부(1~5)',
        '맞힌 개수'
      ]);
      sheet.getRange(1, 1, 1, 11).setFontWeight('bold');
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

    sheet.appendRow([
      timestamp,
      String(data.studentId || ''),
      String(data.studentName || ''),
      String(data.date || ''),
      choiceText(0),
      choiceText(1),
      choiceText(2),
      choiceText(3),
      choiceText(4),
      oxString,
      String(data.correctCount || 0) + ' / ' + String(data.totalQuestions || 5)
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
