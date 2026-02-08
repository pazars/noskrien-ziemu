import fs from "fs";
import path from "path";

// Usage: npx tsx scripts/parse-preliminary.ts <input.txt> <Tautas|Sporta> <km> [link]
// Example: npx tsx scripts/parse-preliminary.ts data/temp/laudona.txt Tautas 9.8 https://example.com/results

const inputFile = process.argv[2];
const distance = process.argv[3]; // "Tautas" or "Sporta"
const km = process.argv[4];
const link = process.argv[5] || "";

if (!inputFile || !distance || !km) {
  console.error("Usage: npx tsx scripts/parse-preliminary.ts <input.txt> <Tautas|Sporta> <km> [link]");
  process.exit(1);
}

if (distance !== "Tautas" && distance !== "Sporta") {
  console.error('Distance must be "Tautas" or "Sporta"');
  process.exit(1);
}

const DATE = "2026-02-08";
const LOCATION = "Ļaudona";
const SEASON_DIR = "2025-2026";

interface Race {
  Datums: string;
  Rezultāts: string;
  km: string;
  Vieta: string;
  preliminary: boolean;
}

interface Participant {
  name: string;
  link: string;
  races: Race[];
}

// Normalize time to match existing convention:
// "00:39:54" → "39:54" (sub-hour: strip "00:")
// "01:40:50" → "1:40:50" (over-hour: strip leading zero)
function normalizeTime(time: string): string {
  if (time.startsWith("00:")) return time.slice(3);
  if (time.startsWith("0") && time.length > 5) return time.slice(1);
  return time;
}

// Parse the tab-separated results file
const content = fs.readFileSync(inputFile, "utf-8");
const lines = content.split("\n");

const men: Participant[] = [];
const women: Participant[] = [];

const ordinalRegex = /^(\d+)(st|nd|rd|th)=?\t/;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (!ordinalRegex.test(line)) continue;

  const posParts = line.split("\t");

  // Race number must be a pure integer to distinguish from split time lines
  const raceNumber = posParts[1]?.trim();
  if (!raceNumber || !/^\d+$/.test(raceNumber)) continue;

  const name = posParts[2]?.trim();
  if (!name) continue;

  // Next line: Class\tTime\tBehind\t...
  const dataLine = lines[i + 1];
  if (!dataLine) continue;

  const dataParts = dataLine.split("\t");
  const classCode = dataParts[0]?.trim();
  const time = dataParts[1]?.trim();
  if (!classCode || !time) continue;

  const entry: Participant = {
    name,
    link,
    races: [
      {
        Datums: DATE,
        Rezultāts: normalizeTime(time),
        km,
        Vieta: LOCATION,
        preliminary: true,
      },
    ],
  };

  // Class format: VT-30, ST-20, VS-30, SS-40
  // First char: V = men (vīrieši), S = women (sievietes)
  if (classCode.startsWith("V")) {
    men.push(entry);
  } else if (classCode.startsWith("S")) {
    women.push(entry);
  } else {
    console.warn(`Unknown class "${classCode}" for ${name}, skipping`);
  }
}

// Append to existing season data files
const dataDir = path.join("data", SEASON_DIR, distance);

function appendToFile(filePath: string, newEntries: Participant[]) {
  if (newEntries.length === 0) return;

  let existing: Participant[] = [];
  if (fs.existsSync(filePath)) {
    existing = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  }

  existing.push(...newEntries);
  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), "utf-8");
  console.log(`  ${path.basename(filePath)}: appended ${newEntries.length} (total ${existing.length})`);
}

console.log(`Parsed ${men.length} men, ${women.length} women (${men.length + women.length} total) from ${inputFile}`);
console.log(`Appending to ${dataDir}/:`);

appendToFile(path.join(dataDir, "results_men.json"), men);
appendToFile(path.join(dataDir, "results_women.json"), women);
