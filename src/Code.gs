/**
 * Sheets Bulk SMS — send scheduled SMS campaigns to a customer list
 * straight from Google Sheets (Google Apps Script + VatanSMS API).
 *
 * Credentials are NOT stored in code. Set them once from the menu:
 *   SMS ▸ Setup credentials  (saved to Script Properties)
 */

const CONFIG = {
  SHEET_NAME: 'Customers',
  API_URL: 'https://api.vatansms.net/api/v1/1toN',
  // Header names in row 1 (order doesn't matter)
  COLUMNS: {
    NAME: 'Name',
    PHONE: 'Phone',
    MESSAGE: 'Message',
    SEND_AT: 'Send At',   // optional, "YYYY-MM-DD HH:mm:ss" — empty = send now
    STATUS: 'Status',     // filled in by the script
  },
  MESSAGE_CONTENT_TYPE: 'bilgi', // 'bilgi' (informational) or 'ticari' (commercial, requires IYS consent)
};

/* ---------- Menu ---------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('SMS')
    .addItem('Send pending messages', 'sendPendingMessages')
    .addItem('Send test SMS to one number', 'sendTestSms')
    .addSeparator()
    .addItem('Setup credentials', 'setupCredentials')
    .addItem('Create sample sheet', 'createSampleSheet')
    .addToUi();
}

/* ---------- Main ---------- */

function sendPendingMessages() {
  const sheet = getSheet_();
  const values = sheet.getDataRange().getValues();
  const col = mapColumns_(values[0]);
  let sent = 0, failed = 0, skipped = 0;

  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    const phone = normalizePhone_(row[col.PHONE]);
    const message = personalize_(String(row[col.MESSAGE] || ''), row[col.NAME]);
    const status = String(row[col.STATUS] || '');

    if (!phone || !message || status.startsWith('SENT')) { skipped++; continue; }

    const result = sendSms_(phone, message, formatSendAt_(row[col.SEND_AT]));
    sheet.getRange(r + 1, col.STATUS + 1).setValue(result.ok
      ? `SENT ${new Date().toLocaleString()}`
      : `ERROR ${result.error}`);
    result.ok ? sent++ : failed++;
    Utilities.sleep(200); // be gentle with the API
  }

  SpreadsheetApp.getActive().toast(`Sent: ${sent}  Failed: ${failed}  Skipped: ${skipped}`, 'SMS', 8);
}

function sendTestSms() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('Test SMS', 'Phone number (5XXXXXXXXX):', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const r = sendSms_(normalizePhone_(res.getResponseText()), 'Test message from Sheets Bulk SMS ✔', '');
  ui.alert(r.ok ? 'Sent!' : 'Error: ' + r.error);
}

/* ---------- SMS provider ---------- */

function sendSms_(phone, message, sendTime) {
  const props = PropertiesService.getScriptProperties();
  const apiId = props.getProperty('SMS_API_ID');
  const apiKey = props.getProperty('SMS_API_KEY');
  const sender = props.getProperty('SMS_SENDER');
  if (!apiId || !apiKey || !sender) return { ok: false, error: 'Credentials missing — run SMS ▸ Setup credentials' };

  const payload = {
    api_id: apiId,
    api_key: apiKey,
    sender: sender,
    message_type: 'normal',
    message: message,
    message_content_type: CONFIG.MESSAGE_CONTENT_TYPE,
    phones: [phone],
  };
  if (sendTime) payload.send_time = sendTime;

  try {
    const response = UrlFetchApp.fetch(CONFIG.API_URL, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
    const data = JSON.parse(response.getContentText());
    Logger.log(data);
    const ok = response.getResponseCode() === 200 && data.status !== 'error';
    return { ok, error: ok ? '' : (data.message || response.getResponseCode()) };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

/* ---------- Setup helpers ---------- */

function setupCredentials() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  [['SMS_API_ID', 'API ID'], ['SMS_API_KEY', 'API Key'], ['SMS_SENDER', 'Sender name (approved header)']]
    .forEach(([key, label]) => {
      const r = ui.prompt('SMS credentials', label + ':', ui.ButtonSet.OK_CANCEL);
      if (r.getSelectedButton() === ui.Button.OK && r.getResponseText()) props.setProperty(key, r.getResponseText().trim());
    });
  ui.alert('Saved to Script Properties. They are not visible in the code or the sheet.');
}

function createSampleSheet() {
  const ss = SpreadsheetApp.getActive();
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.insertSheet(CONFIG.SHEET_NAME);
  const c = CONFIG.COLUMNS;
  sheet.getRange(1, 1, 3, 5).setValues([
    [c.NAME, c.PHONE, c.MESSAGE, c.SEND_AT, c.STATUS],
    ['Ayşe Yılmaz', '5551112233', 'Merhaba {name}, siparişiniz kargoya verildi.', '', ''],
    ['John Doe', '5554445566', 'Hi {name}, our spring sale starts tomorrow!', '2026-03-01 10:00:00', ''],
  ]);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, 5).setFontWeight('bold');
}

/* ---------- Utils ---------- */

function getSheet_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw new Error(`Sheet "${CONFIG.SHEET_NAME}" not found. Use SMS ▸ Create sample sheet.`);
  return sheet;
}

function mapColumns_(headers) {
  const map = {};
  Object.entries(CONFIG.COLUMNS).forEach(([key, name]) => {
    const i = headers.indexOf(name);
    if (i === -1) throw new Error(`Column "${name}" not found in header row.`);
    map[key] = i;
  });
  return map;
}

function normalizePhone_(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/^(90|0)/, '').slice(-10); // → 5XXXXXXXXX
}

function personalize_(message, name) {
  return message.replace(/\{name\}/g, name || '');
}

function formatSendAt_(value) {
  if (!value) return '';
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  return String(value);
}
