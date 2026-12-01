// Lightweight, offline checks of canonical docs; historical CR/source prose is not linted.
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = process.argv[2] ? resolve(process.argv[2]) : resolve(dirname(fileURLToPath(import.meta.url)), '..')
const docs = ['CONTEXT.md','AGENTS.md','README.md','docs/PROJECT_CONTEXT.md','docs/PRD.md','docs/TASKS.md','docs/HANDOVER.md','docs/ARCHITECTURE.md','docs/ROADMAP.md','docs/DECISIONS.md','docs/DEPLOYMENT.md','docs/TEST_CASES.md','docs/FEASIBILITY.md','docs/WORKFLOW_VALIDATION.md','docs/changes/INDEX.md','docs/changes/TEMPLATE.md']
const errors = []
function read(p) { try { return readFileSync(resolve(root,p),'utf8') } catch { errors.push(`Missing ${p}`); return '' } }
const content = new Map(docs.map(p=>[p,read(p)]))
for (const [p,s] of content) {
  const prose=s.replace(/^\s*```[^\n]*\n[\s\S]*?^\s*```[^\n]*$/gm,'')
  for(const m of prose.matchAll(/\]\(([^)\s]+)\)/g)) {
    const raw=m[1]; if (/^(?:[a-z][a-z\d+.-]*:|#)/i.test(raw)) continue
    const path=resolve(root,dirname(p),decodeURIComponent(raw.split('#')[0]))
    const rel=relative(root,path)
    if(rel==='..'||rel.startsWith('..'+sep)||!existsSync(path)) errors.push(`${p}: broken or external local path ${raw}`)
  }
}
const rows=(s,pattern)=>s.split('\n').map(line=>line.match(pattern)).filter(Boolean)
const cr=rows(content.get('docs/changes/INDEX.md'),/^\| (CR-\d+) \| \[[^\]]+\]\(([^)]+)\) \| [^|]+ \| (\w+) \|/)
const tasks=rows(content.get('docs/TASKS.md'),/^\| ([A-Z][A-Z0-9-]+) \| P[012] \| [^|]+ \| (\w+) \|/)
function checkUnique(list,label,states,index){const seen=new Set(); for(const row of list){if(seen.has(row[1]))errors.push(`Duplicate ${label}: ${row[1]}`);seen.add(row[1]);if(!states.includes(row[index]))errors.push(`Invalid ${label} state: ${row[index]}`)} if(!list.length)errors.push(`No ${label} rows`);return seen}
const taskIds=checkUnique(tasks,'task',['TODO','IN_PROGRESS','BLOCKED','IMPLEMENTED','VERIFIED','RELEASED'],2)
checkUnique(cr,'CR',['PROPOSED','APPROVED','REJECTED','DEFERRED','SUPERSEDED'],3)
for(const row of cr){const text=read('docs/changes/'+row[2]);if(!text.trim())errors.push(`Empty CR ${row[1]}`)}
for(const line of content.get('docs/changes/INDEX.md').split('\n').filter(x=>/^\| CR-\d+ /.test(x))){const cell=line.split('|').at(-2)?.trim()??'';const id=cell.match(/^([A-Z][A-Z0-9-]+)/)?.[1];if(!id||!taskIds.has(id))errors.push(`Missing CR task ${id??cell}`)}
if(errors.length){console.error(errors.join('\n'));process.exitCode=1}else{console.log(`PASS: ${docs.length} canonical documents, ${cr.length} CRs, ${tasks.length} task rows; local links checked. Semantic approval and test evidence require human review.`)}
