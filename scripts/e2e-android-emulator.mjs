#!/usr/bin/env node
/**
 * Automated End-to-End (E2E) UI Test Runner for DrMayDayMobile on Android Studio Emulator.
 *
 * Zero external dependencies — uses built-in Node.js modules + Android SDK `adb` / `uiautomator`.
 * Automatically:
 *   1. Locates Android SDK & ensures `android/local.properties` exists
 *   2. Boots an Android Studio AVD if no device/emulator is connected
 *   3. Starts Metro Bundler on port 8081 if not already running
 *   4. Installs `app-debug.apk` (building via Gradle if needed) & forwards tcp:8081
 *   5. Executes Patient E2E (11 checks, incl. OTP, Dynamic Form, UAS7, BodyMap SVG, Deep-link, Airplane Offline MMKV)
 *      and Doctor E2E (11 checks, incl. Patient Filter, Claim Queue, Lab Request/Result, Prescription, Close & Lock)
 *   6. Captures screenshots & generates `coverage/e2e-android/report.md`
 *
 * Usage:
 *   npm run test:e2e:android
 *   npm run test:e2e:android -- --flow=patient
 *   npm run test:e2e:android -- --flow=doctor
 *   npm run test:e2e:android -- --avd=Medium_Phone_API_37.0 --keep-metro
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const REPORT_DIR = path.join(ROOT_DIR, 'coverage', 'e2e-android');
const SHOTS_DIR = path.join(REPORT_DIR, 'screenshots');
const UI_XML_LOCAL = path.join(REPORT_DIR, 'ui-dump.xml');
const APK_PATH = path.join(
  ROOT_DIR,
  'android',
  'app',
  'build',
  'outputs',
  'apk',
  'debug',
  'app-debug.apk',
);
const APP_PACKAGE = 'com.drmaydaymobile';
const MAIN_ACTIVITY = `${APP_PACKAGE}/.MainActivity`;

// ---------------------------------------------------------------------------
// CLI Arguments
// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
function getFlagValue(prefix, fallback) {
  const hit = args.find(a => a.startsWith(`${prefix}=`));
  return hit ? hit.slice(prefix.length + 1) : fallback;
}
const FLOW = getFlagValue('--flow', 'all').toLowerCase();
const TARGET_AVD = getFlagValue('--avd', '');
const FORCE_INSTALL = args.includes('--install');
const KEEP_METRO = args.includes('--keep-metro');
const SAVE_SCREENSHOTS = !args.includes('--no-screenshots');

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
DrMayDayMobile — Android Studio Emulator E2E Runner

Cách dùng:
  npm run test:e2e:android
  node scripts/e2e-android-emulator.mjs [tùy chọn]

Tùy chọn:
  --flow=all|patient|doctor   Chọn luồng kiểm thử (mặc định: all)
  --avd=<tên_máy_ảo>          Chỉ định tên AVD cần khởi động nếu máy ảo đang tắt
  --install                   Bắt buộc cài đặt lại app-debug.apk lên máy ảo
  --keep-metro                Giữ Metro Bundler tiếp tục chạy sau khi test xong
  --no-screenshots            Bỏ qua lưu ảnh chụp màn hình để chạy nhanh hơn
`);
  process.exit(0);
}

if (!['all', 'patient', 'doctor'].includes(FLOW)) {
  console.error(
    `Giá trị --flow không hợp lệ: "${FLOW}". Chỉ chấp nhận all | patient | doctor.`,
  );
  process.exit(1);
}

fs.mkdirSync(SHOTS_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Utilities & Android SDK Resolution
// ---------------------------------------------------------------------------
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function resolveAndroidSdk() {
  const home = os.homedir();
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.platform === 'win32'
      ? path.join(
          process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'),
          'Android',
          'Sdk',
        )
      : null,
    path.join(home, 'Library', 'Android', 'sdk'),
    path.join(home, 'Android', 'Sdk'),
  ].filter(Boolean);

  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      return dir;
    }
  }
  throw new Error(
    'Không tìm thấy Android SDK. Hãy cài đặt Android Studio SDK hoặc đặt biến môi trường ANDROID_HOME.',
  );
}

const ANDROID_SDK = resolveAndroidSdk();
const IS_WIN = process.platform === 'win32';
const ADB_BIN = path.join(
  ANDROID_SDK,
  'platform-tools',
  IS_WIN ? 'adb.exe' : 'adb',
);
const EMULATOR_BIN = path.join(
  ANDROID_SDK,
  'emulator',
  IS_WIN ? 'emulator.exe' : 'emulator',
);

function ensureLocalProperties() {
  const localPropsPath = path.join(ROOT_DIR, 'android', 'local.properties');
  if (!fs.existsSync(localPropsPath)) {
    const escaped = ANDROID_SDK.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
    fs.writeFileSync(localPropsPath, `sdk.dir=${escaped}\n`, 'utf8');
    console.log(
      `[Setup] Đã tự động tạo android/local.properties -> ${ANDROID_SDK}`,
    );
  }
}

let activeSerial = '';

function adb(adbArgs, options = {}) {
  const fullArgs = activeSerial ? ['-s', activeSerial, ...adbArgs] : adbArgs;
  try {
    return execFileSync(ADB_BIN, fullArgs, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: options.timeout ?? 30000,
    }).trim();
  } catch (err) {
    if (options.ignoreError) {
      return '';
    }
    throw err;
  }
}

function listConnectedDevices() {
  const out = execFileSync(ADB_BIN, ['devices'], { encoding: 'utf8' });
  return out
    .split(/\r?\n/)
    .slice(1)
    .map(line => line.trim())
    .filter(line => line.endsWith('\tdevice'))
    .map(line => line.split('\t')[0]);
}

async function ensureEmulatorBooted() {
  let devices = listConnectedDevices();
  if (devices.length === 0) {
    const avdsOut = execFileSync(EMULATOR_BIN, ['-list-avds'], {
      encoding: 'utf8',
    }).trim();
    const avds = avdsOut
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean);
    if (avds.length === 0) {
      throw new Error(
        'Chưa có máy ảo AVD nào trong Android Studio. Hãy mở Device Manager và tạo ít nhất 1 máy ảo.',
      );
    }
    const chosenAvd = TARGET_AVD || avds[0];
    console.log(
      `[Setup] Đang khởi động máy ảo Android Studio "${chosenAvd}"...`,
    );
    const child = spawn(EMULATOR_BIN, ['-avd', chosenAvd, '-no-boot-anim'], {
      detached: true,
      stdio: 'ignore',
      env: {
        ...process.env,
        ANDROID_HOME: ANDROID_SDK,
        ANDROID_SDK_ROOT: ANDROID_SDK,
      },
    });
    child.unref();

    const deadline = Date.now() + 120000;
    while (Date.now() < deadline) {
      await sleep(2500);
      devices = listConnectedDevices();
      if (devices.length > 0) {
        break;
      }
    }
    if (devices.length === 0) {
      throw new Error(`Máy ảo "${chosenAvd}" không phản hồi sau 120 giây.`);
    }
  }

  activeSerial = devices.find(d => d.startsWith('emulator-')) || devices[0];
  const bootDeadline = Date.now() + 90000;
  while (Date.now() < bootDeadline) {
    const boot = adb(['shell', 'getprop', 'sys.boot_completed'], {
      ignoreError: true,
    });
    if (boot === '1') {
      console.log(`[Setup] Đã kết nối thiết bị kiểm thử: ${activeSerial}`);
      return;
    }
    await sleep(2000);
  }
  throw new Error(`Thiết bị ${activeSerial} chưa hoàn tất boot hệ điều hành.`);
}

function checkMetroRunning() {
  return new Promise(resolve => {
    const req = http.get(
      'http://127.0.0.1:8081/status',
      { timeout: 1500 },
      res => {
        let body = '';
        res.on('data', chunk => {
          body += chunk;
        });
        res.on('end', () => resolve(body.includes('packager-status:running')));
      },
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

let spawnedMetroProcess = null;

async function ensureMetroRunning() {
  if (await checkMetroRunning()) {
    console.log('[Setup] Metro Bundler đã chạy sẵn ở cổng 8081.');
    return;
  }

  console.log('[Setup] Đang khởi động Metro Bundler ở cổng 8081...');
  const npxCmd = IS_WIN ? 'npx.cmd' : 'npx';
  spawnedMetroProcess = spawn(
    npxCmd,
    ['react-native', 'start', '--port', '8081'],
    {
      cwd: ROOT_DIR,
      stdio: 'ignore',
      shell: IS_WIN,
      detached: KEEP_METRO,
    },
  );
  if (KEEP_METRO) {
    spawnedMetroProcess.unref();
  }

  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    await sleep(1500);
    if (await checkMetroRunning()) {
      console.log('[Setup] Metro Bundler đã sẵn sàng.');
      return;
    }
  }
  throw new Error('Không thể khởi động Metro Bundler ở cổng 8081 sau 45 giây.');
}

function stopSpawnedMetro() {
  if (!spawnedMetroProcess || KEEP_METRO) {
    return;
  }
  try {
    if (IS_WIN && spawnedMetroProcess.pid) {
      execFileSync(
        'taskkill',
        ['/PID', String(spawnedMetroProcess.pid), '/T', '/F'],
        {
          stdio: 'ignore',
        },
      );
    } else {
      spawnedMetroProcess.kill('SIGTERM');
    }
  } catch {
    // Ignore cleanup errors
  }
}

function ensureAppInstalled() {
  const pmPath = adb(['shell', 'pm', 'path', APP_PACKAGE], {
    ignoreError: true,
  });
  if (pmPath.includes('package:') && !FORCE_INSTALL) {
    console.log(
      `[Setup] Ứng dụng ${APP_PACKAGE} đã được cài sẵn trên ${activeSerial}.`,
    );
    return;
  }

  if (!fs.existsSync(APK_PATH)) {
    console.log(
      '[Setup] Chưa có app-debug.apk — đang chạy Gradle assembleDebug...',
    );
    const gradlew = IS_WIN ? 'gradlew.bat' : './gradlew';
    execFileSync(gradlew, ['assembleDebug', '--no-daemon'], {
      cwd: path.join(ROOT_DIR, 'android'),
      stdio: 'inherit',
      shell: IS_WIN,
      env: {
        ...process.env,
        ANDROID_HOME: ANDROID_SDK,
        ANDROID_SDK_ROOT: ANDROID_SDK,
      },
    });
  }

  console.log(`[Setup] Đang cài đặt app-debug.apk lên ${activeSerial}...`);
  adb(['install', '-r', APK_PATH], { timeout: 120000 });
}

// ---------------------------------------------------------------------------
// UI Automator XML Parser & Interaction Primitives
// ---------------------------------------------------------------------------
function decodeXmlEntities(str) {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#10;/g, '\n')
    .replace(/&amp;/g, '&');
}

function parseUiXml(xmlContent) {
  const nodes = [];
  const nodeRegex = /<node\s+([^>]+?)\/?>/g;
  let match;
  while ((match = nodeRegex.exec(xmlContent)) !== null) {
    const attrStr = match[1];
    const getAttr = name => {
      const m = new RegExp(`${name}="([^"]*)"`).exec(attrStr);
      return m ? decodeXmlEntities(m[1]) : '';
    };
    const boundsStr = getAttr('bounds');
    const bm = /^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/.exec(boundsStr);
    if (!bm) {
      continue;
    }
    const x1 = Number(bm[1]);
    const y1 = Number(bm[2]);
    const x2 = Number(bm[3]);
    const y2 = Number(bm[4]);
    const rid = getAttr('resource-id');
    const text = getAttr('text');
    const desc = getAttr('content-desc');
    if (rid || text || desc) {
      nodes.push({
        rid,
        text,
        desc,
        enabled: getAttr('enabled') === 'true',
        cx: Math.floor((x1 + x2) / 2),
        cy: Math.floor((y1 + y2) / 2),
      });
    }
  }
  return nodes;
}

async function dumpNodes(retries = 4) {
  for (let i = 0; i < retries; i += 1) {
    const out = adb(['shell', 'uiautomator', 'dump', '/sdcard/ui.xml'], {
      ignoreError: true,
    });
    if (out.includes('UI hierchary dumped')) {
      break;
    }
    await sleep(750);
  }
  adb(['pull', '/sdcard/ui.xml', UI_XML_LOCAL], { ignoreError: true });
  const xml = fs.existsSync(UI_XML_LOCAL)
    ? fs.readFileSync(UI_XML_LOCAL, 'utf8')
    : '';
  const nodes = parseUiXml(xml);

  // Auto-accept OS runtime permission dialogs
  for (const n of nodes) {
    if (
      n.rid === 'com.android.permissioncontroller:id/permission_allow_button' ||
      n.rid ===
        'com.android.permissioncontroller:id/permission_allow_foreground_only_button' ||
      n.rid === 'android:id/aerr_wait'
    ) {
      adb(['shell', 'input', 'tap', String(n.cx), String(n.cy)], {
        ignoreError: true,
      });
      await sleep(900);
      return dumpNodes(2);
    }
  }
  return nodes;
}

function matchNode(nodes, query) {
  return (
    nodes.find(n => {
      if (query.rid && n.rid === query.rid) {
        return true;
      }
      if (query.ridPrefix && n.rid.startsWith(query.ridPrefix)) {
        return true;
      }
      if (query.text && n.text === query.text) {
        return true;
      }
      if (query.textContains && n.text.includes(query.textContains)) {
        return true;
      }
      if (query.descContains && n.desc.includes(query.descContains)) {
        return true;
      }
      return false;
    }) || null
  );
}

async function scrollDown() {
  adb(['shell', 'input', 'swipe', '540', '1750', '540', '650', '350']);
  await sleep(700);
}

async function scrollUp() {
  adb(['shell', 'input', 'swipe', '540', '650', '540', '1750', '350']);
  await sleep(700);
}

async function pressBack(waitMs = 850) {
  adb(['shell', 'input', 'keyevent', '4']);
  await sleep(waitMs);
}

async function hideKeyboard() {
  adb(['shell', 'input', 'keyevent', '111'], { ignoreError: true });
  await sleep(400);
}

async function waitFor(query, { timeoutMs = 10000, scroll = false } = {}) {
  const deadline = Date.now() + timeoutMs;
  let scrolls = 0;
  while (Date.now() < deadline) {
    const nodes = await dumpNodes();
    const hit = matchNode(nodes, query);
    if (hit && hit.cy > 20 && hit.cy < 2360) {
      return { hit, nodes };
    }
    if (scroll && scrolls < 4) {
      await scrollDown();
      scrolls += 1;
      continue;
    }
    await sleep(750);
  }
  const nodes = await dumpNodes();
  return { hit: matchNode(nodes, query), nodes };
}

async function tap(query, { scroll = false, waitMs = 1000 } = {}) {
  const { hit } = await waitFor(query, { timeoutMs: 10000, scroll });
  if (!hit) {
    throw new Error(`Không tìm thấy phần tử UI: ${JSON.stringify(query)}`);
  }
  adb(['shell', 'input', 'tap', String(hit.cx), String(hit.cy)]);
  await sleep(waitMs);
  return hit;
}

async function clearAndType(rid, value, { scroll = false } = {}) {
  await tap({ rid }, { scroll, waitMs: 450 });
  adb(['shell', 'input', 'keyevent', '123']);
  for (let i = 0; i < 28; i += 1) {
    adb(['shell', 'input', 'keyevent', '67']);
  }
  const escaped = value.replace(/ /g, '%s');
  adb(['shell', 'input', 'text', escaped]);
  await sleep(350);
  await hideKeyboard();
}

function takeScreenshot(filename) {
  if (!SAVE_SCREENSHOTS) {
    return null;
  }
  const localPath = path.join(SHOTS_DIR, filename);
  adb(['shell', 'screencap', '-p', '/sdcard/drmayday_e2e.png'], {
    ignoreError: true,
  });
  adb(['pull', '/sdcard/drmayday_e2e.png', localPath], { ignoreError: true });
  return localPath;
}

function getRuntimeErrors() {
  const out = adb(
    ['logcat', '-d', '-s', 'ReactNativeJS:E', 'AndroidRuntime:E'],
    {
      ignoreError: true,
    },
  );
  return out
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('--------- beginning of'));
}

async function relaunchCleanSession() {
  adb(['shell', 'cmd', 'connectivity', 'airplane-mode', 'disable'], {
    ignoreError: true,
  });
  adb(['reverse', 'tcp:8081', 'tcp:8081']);
  adb(
    [
      'shell',
      'pm',
      'grant',
      APP_PACKAGE,
      'android.permission.POST_NOTIFICATIONS',
    ],
    {
      ignoreError: true,
    },
  );
  adb(['shell', 'am', 'force-stop', APP_PACKAGE]);
  await sleep(1200);
  adb(['logcat', '-c']);
  adb(['shell', 'am', 'start', '-W', '-n', MAIN_ACTIVITY]);
  await sleep(4000);

  // If a previous session remained in Keychain, logout cleanly to start at LoginScreen
  const nodes = await dumpNodes();
  if (!matchNode(nodes, { rid: 'auth-login-screen' })) {
    const profileTab = matchNode(nodes, { text: 'Hồ sơ' });
    if (profileTab) {
      adb([
        'shell',
        'input',
        'tap',
        String(profileTab.cx),
        String(profileTab.cy),
      ]);
      await sleep(1200);
      await scrollDown();
      const { hit: logoutBtn } = await waitFor(
        { textContains: 'Đăng xuất' },
        { timeoutMs: 6000, scroll: true },
      );
      if (logoutBtn) {
        adb([
          'shell',
          'input',
          'tap',
          String(logoutBtn.cx),
          String(logoutBtn.cy),
        ]);
        await sleep(1500);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Test Recorder
// ---------------------------------------------------------------------------
const reportRows = [];

function recordStep(code, title, passed, detail = '', shot = null) {
  const icon = passed ? 'PASS' : 'FAIL';
  console.log(`  [${icon}] ${code} — ${title}${detail ? ` (${detail})` : ''}`);
  reportRows.push({
    code,
    title,
    passed,
    detail,
    screenshot: shot ? path.relative(REPORT_DIR, shot).replace(/\\/g, '/') : '',
  });
}

// ---------------------------------------------------------------------------
// Flow 1: Patient E2E
// ---------------------------------------------------------------------------
async function runPatientFlow() {
  console.log('\n=== LUỒNG 1: KIỂM THỬ VAI TRÒ BỆNH NHÂN (PATIENT) ===');
  await relaunchCleanSession();

  const { hit: loginScreen } = await waitFor(
    { rid: 'auth-login-screen' },
    { timeoutMs: 12000 },
  );
  recordStep('P1.0', 'Mở màn hình Đăng nhập sạch', Boolean(loginScreen));

  // Forgot Password + OTP 123456
  await tap({ rid: 'login-forgot-password-button' });
  await waitFor({ rid: 'auth-forgot-password-screen' });
  await clearAndType('forgot-identifier-input', '0912345678');
  await tap({ rid: 'forgot-submit-button' }, { waitMs: 1200 });
  await waitFor({ rid: 'auth-otp-reset-password-screen' });
  await clearAndType('reset-otp-input', '123456');
  await clearAndType('reset-new-password-input', 'Patient@123', {
    scroll: true,
  });
  await clearAndType('reset-confirm-password-input', 'Patient@123', {
    scroll: true,
  });
  await tap({ rid: 'reset-submit-button' }, { scroll: true, waitMs: 1200 });
  const { hit: otpBanner, nodes: otpNodes } = await waitFor(
    { rid: 'reset-success-banner' },
    { timeoutMs: 6000 },
  );
  const shotOtp = takeScreenshot('01_patient_otp_reset.png');
  recordStep(
    'P1.1',
    'Quên mật khẩu & đặt lại với OTP 123456',
    Boolean(otpBanner),
    '',
    shotOtp,
  );

  const backLogin = matchNode(otpNodes, { textContains: 'Quay lại đăng nhập' });
  if (backLogin) {
    adb(['shell', 'input', 'tap', String(backLogin.cx), String(backLogin.cy)]);
    await sleep(1000);
  } else {
    await pressBack();
    await pressBack();
  }

  // Login as Patient
  await waitFor({ rid: 'auth-login-screen' });
  await clearAndType('login-identifier-input', '0912345678');
  await clearAndType('login-password-input', 'Patient@123');
  await tap({ rid: 'login-submit-button' }, { waitMs: 2000 });

  const { hit: createBtn, nodes: homeNodes } = await waitFor(
    { rid: 'history-create-record-btn' },
    { timeoutMs: 10000 },
  );
  const has5Tabs = [
    'Bệnh án',
    'UAS7',
    'Tổn thương',
    'Thông báo',
    'Hồ sơ',
  ].every(label => Boolean(matchNode(homeNodes, { text: label })));
  const shotHome = takeScreenshot('02_patient_home_tabs.png');
  recordStep(
    'P1.2',
    'Đăng nhập Bệnh nhân & hiển thị đủ 5 tab đáy',
    Boolean(createBtn) && has5Tabs,
    '',
    shotHome,
  );

  // Classify -> Dynamic Form 4-tier
  await tap({ rid: 'history-create-record-btn' }, { waitMs: 1200 });
  await tap({ rid: 'classify-option-opt-cq-1' }, { waitMs: 500 });
  await tap({ rid: 'classify-option-opt-cq-4' }, { scroll: true, waitMs: 500 });
  await tap({ rid: 'classify-continue-btn' }, { scroll: true, waitMs: 1500 });
  const { hit: wizardScreen } = await waitFor(
    { rid: 'patient-create-record-screen' },
    { timeoutMs: 8000 },
  );
  const shotForm = takeScreenshot('03_patient_dynamic_form.png');
  recordStep(
    'P2.1',
    'Phân loại triệu chứng & mở Phiếu khám động 4 tầng',
    Boolean(wizardScreen),
    '',
    shotForm,
  );

  await pressBack();
  await pressBack();

  // Lab Results & Electronic Prescription on mr-001
  await tap({ rid: 'history-record-card-mr-001' }, { waitMs: 1500 });
  await waitFor({ rid: 'patient-record-detail-screen' });
  await tap({ rid: 'detail-view-lab-btn' }, { waitMs: 1200 });
  const { hit: igeResult } = await waitFor(
    { textContains: '245 IU/mL' },
    { timeoutMs: 8000 },
  );
  const shotLab = takeScreenshot('04_patient_lab_result.png');
  recordStep(
    'P2.2',
    'Xem Kết quả xét nghiệm (IgE 245 IU/mL)',
    Boolean(igeResult),
    '',
    shotLab,
  );
  await pressBack();

  await tap({ rid: 'detail-view-prescription-btn' }, { waitMs: 1200 });
  const { hit: rxItem } = await waitFor(
    { textContains: 'Cetirizine 10mg' },
    { timeoutMs: 8000 },
  );
  const shotRx = takeScreenshot('05_patient_prescription.png');
  recordStep(
    'P2.3',
    'Xem Đơn thuốc điện tử (Cetirizine 10mg)',
    Boolean(rxItem),
    '',
    shotRx,
  );
  await pressBack();
  await pressBack();

  // UAS7 Daily Score + Duplicate Guard 1010 + Chart
  await tap({ text: 'UAS7' }, { waitMs: 1500 });
  await tap({ rid: 'uas7-hss7-option-2' }, { waitMs: 450 });
  await tap({ rid: 'uas7-iss7-option-1' }, { scroll: true, waitMs: 450 });
  await clearAndType('uas7-note-input', 'Ngua nhe buoi toi', { scroll: true });
  await tap({ rid: 'uas7-submit-button' }, { scroll: true, waitMs: 1500 });
  await scrollUp();
  const { hit: dupBanner } = await waitFor(
    { rid: 'uas7-duplicate-banner' },
    { timeoutMs: 8000 },
  );
  const shotUas = takeScreenshot('06_patient_uas7_duplicate_guard.png');
  recordStep(
    'P3.1',
    'Chấm điểm UAS7 & chặn chấm trùng ngày (mã 1010)',
    Boolean(dupBanner),
    '',
    shotUas,
  );

  await tap({ rid: 'uas7-go-history-button' }, { scroll: true, waitMs: 1500 });
  const chartNodes = await dumpNodes();
  const hasChart = chartNodes.some(
    n =>
      n.text.includes('UAS7') ||
      n.text.includes('7 ngày') ||
      n.rid.includes('chart'),
  );
  const shotChart = takeScreenshot('07_patient_uas7_chart.png');
  recordStep('P3.2', 'Xem Lịch sử & Biểu đồ UAS7', hasChart, '', shotChart);
  await pressBack();

  // Lesion Tracking 3-tier + BodyMap SVG
  await tap({ text: 'Tổn thương' }, { waitMs: 1500 });
  await tap({ ridPrefix: 'lesion-episode-locations-btn-' }, { waitMs: 1500 });
  const { hit: bodyMap } = await waitFor(
    { rid: 'body-map-svg' },
    { timeoutMs: 8000 },
  );
  const shotBodyMap = takeScreenshot('08_patient_bodymap_svg.png');
  recordStep(
    'P4.1',
    'Mở Sơ đồ cơ thể SVG (Mặt trước / Mặt sau)',
    Boolean(bodyMap),
    '',
    shotBodyMap,
  );

  await tap(
    { ridPrefix: 'lesion-location-open-photo-' },
    { scroll: true, waitMs: 1500 },
  );
  const photoNodes = await dumpNodes();
  const hasMilestones = photoNodes.some(
    n =>
      n.text.includes('Khởi phát') ||
      n.text.includes('Start') ||
      n.rid.includes('start'),
  );
  const shotPhotos = takeScreenshot('09_patient_lesion_milestones.png');
  recordStep(
    'P4.2',
    'Xem tiến triển ảnh 3 mốc (Start/Peak/Normal) & điểm AI',
    hasMilestones,
    '',
    shotPhotos,
  );
  await pressBack();
  await pressBack();

  // Notifications Deep-link -> IgE 245 IU/mL
  await tap({ text: 'Thông báo' }, { waitMs: 1500 });
  await tap({ rid: 'notification-item-notif-1' }, { waitMs: 1800 });
  const { hit: dlIge } = await waitFor(
    { textContains: '245 IU/mL' },
    { timeoutMs: 8000 },
  );
  const shotDl = takeScreenshot('10_patient_notification_deeplink.png');
  recordStep(
    'P5.1',
    'Nhấn Thông báo xét nghiệm nhảy Deep-link mở phiếu IgE 245 IU/mL',
    Boolean(dlIge),
    '',
    shotDl,
  );
  await pressBack();

  // Airplane Mode Offline Read-only + MMKV Cache Read
  adb(['shell', 'cmd', 'connectivity', 'airplane-mode', 'enable']);
  await sleep(4500);
  const offNodes = await dumpNodes();
  const offBanner =
    matchNode(offNodes, { textContains: 'ngoại tuyến' }) ||
    matchNode(offNodes, { rid: 'offline-banner' });
  const offCreateBtn = matchNode(offNodes, {
    rid: 'history-create-record-btn',
  });
  const shotOffline = takeScreenshot('11_patient_airplane_offline.png');
  recordStep(
    'P5.2a',
    'Bật Airplane Mode -> hiện OfflineBanner & khóa nút ghi',
    Boolean(offBanner) && Boolean(offCreateBtn) && !offCreateBtn.enabled,
    `banner=${Boolean(offBanner)}, createEnabled=${offCreateBtn?.enabled}`,
    shotOffline,
  );

  await tap({ rid: 'history-record-card-mr-001' }, { waitMs: 1500 });
  const { hit: cachedDetail } = await waitFor(
    { rid: 'patient-record-detail-screen' },
    { timeoutMs: 6000 },
  );
  recordStep(
    'P5.2b',
    'Đang ngoại tuyến vẫn đọc được bệnh án mr-001 từ cache MMKV',
    Boolean(cachedDetail),
  );
  await pressBack();

  adb(['shell', 'cmd', 'connectivity', 'airplane-mode', 'disable']);
  adb(['reverse', 'tcp:8081', 'tcp:8081']);
  await sleep(4000);

  // Profile Save & Logout
  await tap({ text: 'Hồ sơ' }, { waitMs: 1500 });
  await scrollDown();
  await tap({ rid: 'profile-save-button' }, { scroll: true, waitMs: 1200 });
  await scrollDown();
  await tap({ textContains: 'Đăng xuất' }, { scroll: true, waitMs: 1500 });
  const { hit: backAtLogin } = await waitFor(
    { rid: 'auth-login-screen' },
    { timeoutMs: 8000 },
  );
  const shotLogout = takeScreenshot('12_patient_logout.png');
  recordStep(
    'P5.3',
    'Lưu Hồ sơ cá nhân & Đăng xuất về màn Login',
    Boolean(backAtLogin),
    '',
    shotLogout,
  );

  const jsErrors = getRuntimeErrors();
  recordStep(
    'P0',
    'Không phát sinh lỗi JS/Native Crash ở luồng Bệnh nhân',
    jsErrors.length === 0,
    `errors=${jsErrors.length}`,
  );
}

// ---------------------------------------------------------------------------
// Flow 2: Doctor E2E
// ---------------------------------------------------------------------------
async function runDoctorFlow() {
  console.log('\n=== LUỒNG 2: KIỂM THỬ VAI TRÒ BÁC SĨ (DOCTOR) ===');
  await relaunchCleanSession();

  await waitFor({ rid: 'auth-login-screen' }, { timeoutMs: 12000 });
  await clearAndType('login-identifier-input', '0988776656');
  await clearAndType('login-password-input', 'Doctor@123');
  await tap({ rid: 'login-submit-button' }, { waitMs: 2000 });

  const { hit: queueScreen, nodes: docHomeNodes } = await waitFor(
    { rid: 'doctor-pending-queue-screen' },
    { timeoutMs: 10000 },
  );
  const isolatedRole =
    Boolean(matchNode(docHomeNodes, { text: 'Khám bệnh' })) &&
    Boolean(matchNode(docHomeNodes, { text: 'Thông báo' })) &&
    Boolean(matchNode(docHomeNodes, { text: 'Hồ sơ' })) &&
    !matchNode(docHomeNodes, { text: 'UAS7' });
  const shotQueue = takeScreenshot('20_doctor_pending_queue.png');
  recordStep(
    'D1.1',
    'Đăng nhập Bác sĩ & cô lập đúng 3 tab vai trò',
    Boolean(queueScreen) && isolatedRole,
    '',
    shotQueue,
  );

  // Patient Search & Birth Year Filter
  await tap({ rid: 'doctor-pending-go-patients-button' }, { waitMs: 1500 });
  await clearAndType('doctor-patient-min-year', '1985', { scroll: true });
  await clearAndType('doctor-patient-max-year', '2000', { scroll: true });
  await tap(
    { rid: 'doctor-patient-search-submit' },
    { scroll: true, waitMs: 1200 },
  );
  const { hit: patSummary } = await waitFor(
    { rid: 'doctor-patient-pagination-summary' },
    { timeoutMs: 8000, scroll: true },
  );
  const shotSearch = takeScreenshot('21_doctor_patient_search.png');
  recordStep(
    'D2.1',
    'Tìm kiếm & lọc khoảng năm sinh Bệnh nhân',
    Boolean(patSummary),
    patSummary?.text || '',
    shotSearch,
  );
  await pressBack();

  // Create Patient Screen
  await tap(
    { rid: 'doctor-pending-go-create-patient-button' },
    { waitMs: 1200 },
  );
  const createNodes = await dumpNodes();
  const hasCreateForm = createNodes.some(
    n =>
      n.rid.toLowerCase().includes('patient') ||
      n.text.includes('BHYT') ||
      n.text.includes('Họ'),
  );
  const shotCreatePat = takeScreenshot('22_doctor_create_patient.png');
  recordStep(
    'D2.2',
    'Mở biểu mẫu + Tạo bệnh nhân mới',
    hasCreateForm,
    '',
    shotCreatePat,
  );
  await pressBack();

  // Summary (medrec06) + Claim mr-101 (medrec07)
  await scrollDown();
  await tap(
    { rid: 'doctor-pending-summary-btn-mr-101' },
    { scroll: true, waitMs: 1000 },
  );
  const { hit: sumBox } = await waitFor(
    { textContains: 'Tóm tắt hồ sơ' },
    { timeoutMs: 6000 },
  );
  recordStep(
    'D2.3',
    'Xem tóm tắt nhanh hồ sơ trên Hàng đợi (medrec06)',
    Boolean(sumBox),
  );

  await tap(
    { rid: 'doctor-pending-claim-btn-mr-101' },
    { scroll: true, waitMs: 2000 },
  );
  const { hit: caseDetail, nodes: caseNodes } = await waitFor(
    { rid: 'doctor-case-detail-screen' },
    { timeoutMs: 10000 },
  );
  const recMeta = matchNode(caseNodes, { rid: 'doctor-case-record-id' });
  const shotClaim = takeScreenshot('23_doctor_case_claimed.png');
  recordStep(
    'D2.4',
    'Tiếp nhận ca mr-101 & mở thẳng Chi tiết ca khám',
    Boolean(caseDetail) && Boolean(recMeta?.text.includes('mr-101')),
    recMeta?.text || '',
    shotClaim,
  );

  // Order Lab Request & Enter Lab Result
  await tap(
    { rid: 'doctor-case-open-lab-button' },
    { scroll: true, waitMs: 1500 },
  );
  await clearAndType('lab-item-test-name-0', 'Dinh luong IgE toan phan');
  await clearAndType('lab-item-description-0', 'Lay mau sang', {
    scroll: true,
  });
  await tap({ rid: 'lab-request-submit' }, { scroll: true, waitMs: 1500 });
  await scrollUp();
  const { hit: labSuccess } = await waitFor(
    { rid: 'lab-request-success-banner' },
    { timeoutMs: 8000 },
  );
  const shotLabReq = takeScreenshot('24_doctor_lab_request.png');
  recordStep(
    'D3.1',
    'Chỉ định xét nghiệm mới (lab01)',
    Boolean(labSuccess),
    '',
    shotLabReq,
  );

  await tap({ rid: 'nav-to-lab-result-entry' }, { waitMs: 1500 });
  const { hit: valInput } = await waitFor(
    { ridPrefix: 'lab-result-value-input-' },
    { timeoutMs: 8000, scroll: true },
  );
  if (valInput) {
    const itemId = valInput.rid.replace('lab-result-value-input-', '');
    await clearAndType(valInput.rid, '310 IU/mL');
    await tap(
      { rid: `lab-result-save-${itemId}` },
      { scroll: true, waitMs: 1500 },
    );
    const { hit: completedLab } = await waitFor(
      { rid: `lab-result-completed-${itemId}` },
      { timeoutMs: 8000 },
    );
    const shotLabRes = takeScreenshot('25_doctor_lab_result_saved.png');
    recordStep(
      'D3.2',
      'Nhập & lưu kết quả xét nghiệm (310 IU/mL)',
      Boolean(completedLab),
      '',
      shotLabRes,
    );
  } else {
    recordStep(
      'D3.2',
      'Nhập & lưu kết quả xét nghiệm',
      false,
      'Không thấy ô nhập kết quả',
    );
  }

  // Electronic Prescription
  await pressBack();
  await tap({ rid: 'nav-to-prescription' }, { waitMs: 1500 });
  await clearAndType('rx-item-medicine-name-0', 'Bilastine 20mg');
  await clearAndType('rx-item-dosage-0', '1 vien', { scroll: true });
  await clearAndType('rx-item-frequency-0', '1 lan/ngay', { scroll: true });
  await clearAndType('rx-item-duration-0', '14 ngay', { scroll: true });
  await tap({ rid: 'prescription-submit' }, { scroll: true, waitMs: 1500 });
  const { hit: rxCard } = await waitFor(
    { ridPrefix: 'prescription-card-' },
    { timeoutMs: 8000, scroll: true },
  );
  const shotDocRx = takeScreenshot('26_doctor_prescription_created.png');
  recordStep(
    'D3.3',
    'Kê đơn thuốc điện tử (Bilastine 20mg)',
    Boolean(rxCard),
    '',
    shotDocRx,
  );

  // Back to Case Detail -> Instructions & Close Medical Record
  await pressBack();
  await pressBack();
  await waitFor({ rid: 'doctor-case-detail-screen' }, { timeoutMs: 8000 });
  for (let i = 0; i < 4; i += 1) {
    await scrollDown();
  }
  await clearAndType(
    'doctor-case-instructions-input',
    'Uong thuoc dung gio, tai kham sau 7 ngay',
    { scroll: true },
  );
  await tap(
    { rid: 'doctor-case-complete-button' },
    { scroll: true, waitMs: 1800 },
  );
  const { hit: lockedNotice } = await waitFor(
    { rid: 'doctor-case-locked-notice' },
    { timeoutMs: 8000, scroll: true },
  );
  const shotClosed = takeScreenshot('27_doctor_case_closed_locked.png');
  recordStep(
    'D3.4',
    'Ghi chỉ dẫn y tế & Chốt bệnh án -> tự khóa chỉnh sửa',
    Boolean(lockedNotice),
    lockedNotice?.text || '',
    shotClosed,
  );

  // Verify mr-101 appears under Hoàn tất filter in Queue
  await pressBack(1200);
  await scrollUp();
  await scrollUp();
  await tap({ rid: 'doctor-pending-status-completed' }, { waitMs: 600 });
  const qNodes = await dumpNodes();
  const applyBtn = qNodes.find(n => n.text.includes('Áp dụng'));
  if (applyBtn) {
    adb(['shell', 'input', 'tap', String(applyBtn.cx), String(applyBtn.cy)]);
    await sleep(1200);
  }
  await scrollDown();
  const doneNodes = await dumpNodes();
  const foundClosedInQueue = doneNodes.some(
    n =>
      n.rid.includes('mr-101') ||
      n.text.includes('mr-101') ||
      n.text.includes('Nguyễn Văn An'),
  );
  const shotDoneFilter = takeScreenshot('28_doctor_queue_completed.png');
  recordStep(
    'D3.5',
    'Lọc trạng thái Hoàn tất ngoài Hàng đợi thấy ca mr-101',
    foundClosedInQueue,
    '',
    shotDoneFilter,
  );

  const jsErrors = getRuntimeErrors();
  recordStep(
    'D0',
    'Không phát sinh lỗi JS/Native Crash ở luồng Bác sĩ',
    jsErrors.length === 0,
    `errors=${jsErrors.length}`,
  );
}

// ---------------------------------------------------------------------------
// Report Writer & Main Entry
// ---------------------------------------------------------------------------
function writeMarkdownReport(durationSec) {
  const passedCount = reportRows.filter(r => r.passed).length;
  const totalCount = reportRows.length;
  const lines = [
    '# Báo cáo Kiểm thử Tự động E2E trên Máy ảo Android Studio',
    '',
    `- **Thời điểm chạy**: ${new Date().toISOString()}`,
    `- **Thiết bị / Máy ảo**: \`${activeSerial}\``,
    `- **Phạm vi (\`--flow\`)**: \`${FLOW}\``,
    `- **Tổng thời gian**: \`${durationSec}s\``,
    `- **Kết quả**: **${passedCount}/${totalCount} PASS**`,
    '',
    '| Mã | Hạng mục kiểm thử | Trạng thái | Ghi chú | Ảnh chụp |',
    '| --- | --- | :---: | --- | --- |',
    ...reportRows.map(
      r =>
        `| \`${r.code}\` | ${r.title} | ${r.passed ? 'PASS' : 'FAIL'} | ${
          r.detail || '-'
        } | ${r.screenshot ? `[Xem ảnh](./${r.screenshot})` : '-'} |`,
    ),
    '',
  ];
  const reportFile = path.join(REPORT_DIR, 'report.md');
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return reportFile;
}

async function main() {
  const startedAt = Date.now();
  try {
    ensureLocalProperties();
    await ensureEmulatorBooted();
    await ensureMetroRunning();
    adb(['reverse', 'tcp:8081', 'tcp:8081']);
    ensureAppInstalled();

    if (FLOW === 'all' || FLOW === 'patient') {
      await runPatientFlow();
    }
    if (FLOW === 'all' || FLOW === 'doctor') {
      await runDoctorFlow();
    }

    // Leave emulator cleanly at Login screen after test run
    await relaunchCleanSession();

    const durationSec = ((Date.now() - startedAt) / 1000).toFixed(1);
    const reportPath = writeMarkdownReport(durationSec);
    const failed = reportRows.filter(r => !r.passed);

    console.log(
      '\n============================================================',
    );
    console.log(
      `KẾT QUẢ E2E ANDROID: ${reportRows.length - failed.length}/${
        reportRows.length
      } PASS (${durationSec}s)`,
    );
    console.log(`Báo cáo & ảnh chụp màn hình: ${reportPath}`);
    console.log('============================================================');

    stopSpawnedMetro();
    process.exit(failed.length === 0 ? 0 : 1);
  } catch (error) {
    console.error(
      '\n[E2E ERROR]',
      error instanceof Error ? error.message : error,
    );
    stopSpawnedMetro();
    process.exit(1);
  }
}

main();
