
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "out", "poster-pages");
const remote = "https://github.com/Mehran7697/canva-source-code.git";
const publicRoot = "https://mehran7697.github.io/canva-source-code/";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  /^(?:PATH|PATHEXT|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|SYSTEMROOT|SYSTEMDRIVE|WINDIR|COMSPEC|TEMP|TMP|XDG_CONFIG_HOME|GH_CONFIG_DIR|LANG|LC_ALL)$/i.test(name)));
Object.assign(gitEnv, {GIT_TERMINAL_PROMPT:"0", GCM_INTERACTIVE:"Never"});

export function posterSubpath(id) {
  if (!uuid.test(id)) throw new Error("Invalid poster id");
  return "posters/p-" + id.toLowerCase().replaceAll("-", "");
}

function digest(value) { return createHash("sha256").update(value).digest("hex"); }

export async function installSnapshot(source, target, subpath) {
  if (!/^posters\/p-[0-9a-f]{32}$/.test(subpath)) throw new Error("Invalid public path.");
  const files = (await readdir(join(source,"assets"),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,"en"));
  if (!files.length || files.some(x=>!x.isFile() || !/^[\w.-]+\.(?:js|css|woff2?|ttf|svg|png|jpe?g|webp|gif)$/i.test(x.name))) throw new Error("Unexpected poster assets.");
  const licenses = (await readdir(join(source,"licenses"),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,"en"));
  if (!licenses.length || licenses.some(x=>!x.isFile() || !/^[\w.-]+\.txt$/.test(x.name))) throw new Error("Unexpected poster licenses.");
  const runtimeFiles = await Promise.all([...files.map(({name})=>"assets/"+name),...licenses.map(({name})=>"licenses/"+name)].map(async path=>[path,await readFile(join(source,path))]));
  const manifest = runtimeFiles.map(([path,bytes])=>path+" "+digest(bytes)).join("\n");
  const runtime="poster-runtime/"+digest(manifest).slice(0,20);
  const html=await readFile(join(source,"index.html"),"utf8");
  const localRefs = [...html.matchAll(/(?:src|href)="\.\/assets\/([^"]+)"/g)];
  if (localRefs.length < 2 || localRefs.some(([,name])=>!files.some(f=>f.name===name))) throw new Error("Poster runtime references missing assets.");
  const entry=html.replaceAll('"./assets/','"../../'+runtime+'/assets/');
  const data=await readFile(join(source,"poster.json"));
  if (!data.length || data.length>25*1024*1024) throw new Error("Poster must be smaller than 25 MB.");
  const {title,doc}=JSON.parse(data);
  if (typeof title!=="string"||!Array.isArray(doc?.pages)||!doc.pages.length) throw new Error("Invalid poster snapshot.");
  // A new release may only add a versioned runtime and this poster's two files.
  await mkdir(join(target,subpath),{recursive:true});
  await mkdir(join(target,runtime,"assets"),{recursive:true});
  await mkdir(join(target,runtime,"licenses"),{recursive:true});
  for (const [path,bytes] of runtimeFiles) {
    const dest=join(target,runtime,path);
    try {
      const current=await readFile(dest);
      if (!current.equals(bytes) && (!/\.(?:js|css|txt)$/.test(path) ||
          current.toString().replaceAll("\r\n","\n")!==bytes.toString().replaceAll("\r\n","\n"))) throw new Error("Runtime collision.");
    } catch (error) {
      if (error.code!=="ENOENT") throw error;
      await copyFile(join(source,path),dest);
    }
  }
  await writeFile(join(target,subpath,"index.html"),entry);
  await writeFile(join(target,subpath,"poster.json"),data);
  return {runtime, sha:digest(data)};
}

async function cleanStage(path) {
  const parent = await realpath(out);
  const actual = await realpath(path).catch(()=>null);
  if (actual && relative(parent,actual).startsWith("publish-") && dirname(actual)===parent) {
    await rm(actual,{recursive:true,force:true,maxRetries:3});
  }
}

async function publish(id, sourceArg, owner, revision) {
  const subpath=posterSubpath(id);
  if (sourceArg!=="--owned" && sourceArg!=="--existing-public") throw new Error("Choose one publish mode.");
  await mkdir(out,{recursive:true});
  const tmp=await mkdtemp(join(out,"publish-"));
  const stage=join(tmp,"checkout");
  const hooks=join(tmp,"no-hooks");
  await mkdir(hooks);
  const git=(args,cwd=stage)=>exec("git",["-c","core.hooksPath="+hooks,...args],{cwd,env:gitEnv,windowsHide:true,timeout:80_000,maxBuffer:2_000_000});
  try {
    let source;
    if (sourceArg==="--owned") {
      if (!uuid.test(owner??"") || !/^\d+$/.test(revision??"")) throw new Error("A saved poster and owner are required.");
      const done=await exec(process.execPath,[join(root,"scripts","poster-pages","build.mjs"),id,owner,revision],{cwd:root,env:process.env,windowsHide:true,timeout:90_000,maxBuffer:4_000_000});
      const result=done.stdout.match(/^PAGES_SITE=(.+)$/m);
      source=result ? resolve(result[1].trim()) : "";
      if (dirname(source)!==out || !relative(out,source).startsWith("release-")) throw new Error("Build did not return a poster snapshot.");
    }
    await git(["clone","--depth=1","--single-branch","--branch","gh-pages",remote,stage],tmp);
    await readFile(join(stage,".nojekyll"));
    // The sample alias copies exactly the already-public poster, never the latest local draft.
    if (!source && id!=="6199e947-a38a-48cc-8cae-3f51a57400a4") throw new Error("Only the existing public poster may be aliased.");
    let runtime, sha;
    if (source) {
      ({runtime,sha}=await installSnapshot(source,stage,subpath));
    } else {
      const index=await readFile(join(stage,"index.html"),"utf8");
      const refs=[...index.matchAll(/(?:src|href)="\.\/assets\/([\w.-]+)"/g)];
      if (refs.length<2) throw new Error("Missing public runtime.");
      await Promise.all(refs.map(([,name])=>readFile(join(stage,"assets",name))));
      const snapshot=await readFile(join(stage,"poster.json"));
      await mkdir(join(stage,subpath),{recursive:true});
      await writeFile(join(stage,subpath,"index.html"),index.replaceAll('"./assets/','"../../assets/'));
      await writeFile(join(stage,subpath,"poster.json"),snapshot);
      sha=digest(snapshot);
    }
    await git(["add","--",subpath,...(runtime?[runtime]:[])]);
    const {stdout}=await git(["diff","--cached","--name-only"]);
    const paths=stdout.trim().split(/\r?\n/).filter(Boolean);
    if (paths.some(p=>!(p===subpath+"/index.html"||p===subpath+"/poster.json"||(runtime&&p.startsWith(runtime+"/"))))) throw new Error("Unexpected public changes.");
    if (paths.length) {
      await git(["-c","user.name=Mehran7697","-c","user.email=349194368+Mehran7697@users.noreply.github.com","commit","-m","Publish poster "+subpath.split("/").at(-1)]);
      await git(["push","origin","HEAD:refs/heads/gh-pages"]);
    }
    console.log(JSON.stringify({url:new URL(subpath+"/",publicRoot).href,sha,changed:Boolean(paths.length)}));
  } finally { await cleanStage(tmp); }
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  publish(...process.argv.slice(2)).catch(error=>{
    const cause=String(error?.stderr??"");
    // Don't print unresolved process details or credentials to a browser.
    if (/non-fast-forward|fetch first|\[rejected\]/i.test(cause)) console.error("PAGES_CONFLICT");
    else if (/revision mismatch/i.test(cause)) console.error("PAGES_REVISION");
    else if (/credentials|authentication failed|could not read Username|permission.*denied|403/i.test(cause)) console.error("PAGES_AUTH");
    else if (/poster image|nonportable image/i.test(cause)) console.error("PAGES_IMAGE");
    else console.error("PAGES_FAILED");
    process.exitCode=1;
  });
}
