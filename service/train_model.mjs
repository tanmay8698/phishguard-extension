// Train a URL-only logistic classifier on the UCI PhiUSIIL CSV.
// Split by hostname hash to reduce same-domain leakage between train and test.
import fs from "node:fs";
import { features } from "./ml.js";

const input = process.argv[2];
const output = process.argv[3] || "model.json";
if (!input) throw new Error("Usage: node train_model.mjs <PhiUSIIL CSV> [output JSON]");

function cells(line) {
  const out = []; let field = ""; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (c === "," && !quoted) { out.push(field); field = ""; }
    else field += c;
  }
  out.push(field); return out;
}
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function hostname(url) { try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return url; } }
const lines = fs.readFileSync(input, "utf8").split(/\r?\n/);
const header = cells(lines.shift());
const urlIndex = header.indexOf("URL"), labelIndex = header.indexOf("label");
if (urlIndex < 0 || labelIndex < 0) throw new Error("CSV must contain URL and label columns.");
const train = [], test = [];
for (const line of lines) {
  if (!line) continue;
  const row = cells(line), url = row[urlIndex], label = Number(row[labelIndex]);
  if (!url || ![0, 1].includes(label)) continue;
  const sample = { x: features(url), y: label === 0 ? 1 : 0 };
  (hash(hostname(url)) % 5 === 0 ? test : train).push(sample);
}
if (train.length < 1000 || test.length < 100) throw new Error("Not enough labeled rows to train.");

const n = train[0].x.length;
const mean = new Array(n).fill(0), scale = new Array(n).fill(0);
for (const row of train) for (let j = 0; j < n; j++) mean[j] += row.x[j] / train.length;
for (const row of train) for (let j = 0; j < n; j++) scale[j] += (row.x[j] - mean[j]) ** 2 / train.length;
for (let j = 0; j < n; j++) scale[j] = Math.sqrt(scale[j]) || 1;
const weights = new Array(n).fill(0); let bias = 0; const epochs = 12, rate = 0.06, l2 = 0.0005;
let seed = 8128; const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
for (let epoch = 0; epoch < epochs; epoch++) {
  for (let i = train.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [train[i], train[j]] = [train[j], train[i]]; }
  const eta = rate / (1 + epoch * 0.18);
  for (const row of train) {
    let z = bias; for (let j = 0; j < n; j++) z += ((row.x[j] - mean[j]) / scale[j]) * weights[j];
    const p = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
    const error = p - row.y; bias -= eta * error;
    for (let j = 0; j < n; j++) weights[j] -= eta * (error * ((row.x[j] - mean[j]) / scale[j]) + l2 * weights[j]);
  }
}

const cm = { tp: 0, fp: 0, tn: 0, fn: 0 };
for (const row of test) {
  let z = bias; for (let j = 0; j < n; j++) z += ((row.x[j] - mean[j]) / scale[j]) * weights[j];
  const pred = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z)))) >= 0.5;
  if (pred && row.y) cm.tp++; else if (pred) cm.fp++; else if (row.y) cm.fn++; else cm.tn++;
}
const precision = cm.tp / (cm.tp + cm.fp || 1), recall = cm.tp / (cm.tp + cm.fn || 1);
const report = { algorithm: "standardized logistic regression", dataset: "UCI PhiUSIIL Phishing URL Dataset", datasetCitation: "Prasad & Chandra, 2024, https://doi.org/10.1016/j.cose.2023.103545", target: "phishing=label 0; legitimate=label 1", split: "20% held out by hostname hash", trainRows: train.length, testRows: test.length, epochs, threshold: 0.5, metrics: { accuracy: (cm.tp + cm.tn) / test.length, precision, recall, f1: 2 * precision * recall / (precision + recall || 1), falsePositiveRate: cm.fp / (cm.fp + cm.tn || 1), confusion: cm } };
const model = { version: 1, mean, scale, weights, bias, report };
fs.writeFileSync(output, JSON.stringify(model));
console.log(JSON.stringify(report, null, 2));
