#!/usr/bin/env node
// 通用账号删除页生成器：根据配置文件渲染 _template/delete-account.html 到 <slug>/delete-account.html
// 用法：node _scripts/generate-delete-account.mjs <配置文件.json> [--out <输出目录>]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const configPath = args.find((arg) => !arg.startsWith('--'));
if (!configPath) {
  console.error('用法: node _scripts/generate-delete-account.mjs <配置文件.json> [--out <输出目录>]');
  process.exit(1);
}
const outIndex = args.indexOf('--out');
const outRoot = outIndex >= 0 && args[outIndex + 1] ? resolve(args[outIndex + 1]) : root;

const config = JSON.parse(await readFile(resolve(configPath), 'utf8'));
const required = [
  'slug', 'appNameZh', 'appNameEn', 'developer', 'supportEmail',
  'inAppStepsZh', 'inAppStepsEn', 'deletedDataZh', 'deletedDataEn',
  'retainedDataZh', 'retainedDataEn',
];
const missing = required.filter((key) => {
  const value = config[key];
  return value === undefined || value === null || (Array.isArray(value) ? value.length === 0 : String(value).trim() === '');
});
if (missing.length > 0) {
  console.error(`配置缺少必填字段: ${missing.join(', ')}`);
  process.exit(1);
}
if (!/^[a-z0-9-]+$/.test(config.slug)) {
  console.error('slug 只能包含小写字母、数字和连字符');
  process.exit(1);
}

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');
const list = (items) => (items || []).map((item) => `      <li>${escapeHtml(item)}</li>`).join('\n');
const paragraph = (text) => (text && String(text).trim() ? `    <p>${escapeHtml(text)}</p>` : '');

const mailSubject = encodeURIComponent(`${config.appNameZh} 账号删除请求 / Account Deletion Request`);
const mailBody = encodeURIComponent(
  `请删除我的 ${config.appNameZh} 账号及相关数据。\n注册邮箱 / Registered email：\n\n`
  + `Please delete my ${config.appNameEn} account and related data.\nRegistered email:`,
);

const replacements = {
  SLUG: config.slug,
  APP_NAME_ZH: escapeHtml(config.appNameZh),
  APP_NAME_EN: escapeHtml(config.appNameEn),
  DEVELOPER: escapeHtml(config.developer),
  ACCENT: config.accent || '#5b6cff',
  ACCENT_DARK: config.accentDark || '#8b9bff',
  EFFECTIVE_DATE: escapeHtml(config.effectiveDate || '2026 年 12 月 20 日'),
  SUPPORT_EMAIL: escapeHtml(config.supportEmail),
  MAIL_SUBJECT: mailSubject,
  MAIL_BODY: mailBody,
  IN_APP_STEPS_ZH: list(config.inAppStepsZh),
  IN_APP_STEPS_EN: list(config.inAppStepsEn),
  DELETED_DATA_ZH: list(config.deletedDataZh),
  DELETED_DATA_EN: list(config.deletedDataEn),
  RETAINED_DATA_ZH: list(config.retainedDataZh),
  RETAINED_DATA_EN: list(config.retainedDataEn),
  EXTRA_NOTE_ZH: paragraph(config.extraNoteZh),
  EXTRA_NOTE_EN: paragraph(config.extraNoteEn),
};

let html = await readFile(join(root, '_template', 'delete-account.html'), 'utf8');
for (const [key, value] of Object.entries(replacements)) {
  html = html.replaceAll(`{{${key}}}`, value);
}
const leftover = html.match(/\{\{[A-Z0-9_]+\}\}/g);
if (leftover) {
  console.error(`模板存在未替换占位符: ${[...new Set(leftover)].join(', ')}`);
  process.exit(1);
}

const targetDir = join(outRoot, config.slug);
await mkdir(targetDir, { recursive: true });
const outputPath = join(targetDir, 'delete-account.html');
await writeFile(outputPath, html, 'utf8');
console.log(`已生成: ${outputPath}`);
console.log(`Google Play 账号删除网址: https://lexluthors.github.io/app-policies/${config.slug}/delete-account.html`);
