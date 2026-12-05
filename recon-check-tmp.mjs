import fs from "node:fs";

const dir = process.argv[2] ?? "src/components/home";
const en = JSON.parse(fs.readFileSync("public/locales/en/home.json", "utf8"));

const flat = (o, p = "") =>
  Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === "object" ? flat(v, p + k + ".") : [p + k],
  );
const EN = flat(en);

const used = new Set();
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") && !f.includes(".test."))) {
  const src = fs.readFileSync(`${dir}/${f}`, "utf8");
  for (const m of src.matchAll(/t\(\s*[`"']([a-zA-Z0-9_.${}]+)[`"']/g)) used.add(m[1]);
}

const missing = [];
for (const raw of used) {
  const key = raw.replace(/^home\./, "");
  const i = key.indexOf("${");
  const probe = i === -1 ? key : key.slice(0, i);
  const ok = EN.some((k) => (i === -1 ? k === probe : k.startsWith(probe)));
  if (!ok) missing.push(raw);
}

console.log("distinct keys used:", used.size);
console.log("missing from en/home.json:", missing);
