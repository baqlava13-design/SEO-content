import React,{useEffect,useState} from 'react';
import {FolderOpen,Plus,Trash2,Pencil,ArrowRight,LoaderCircle,CheckCircle2} from 'lucide-react';
const API=(import.meta.env.VITE_API_URL||'').replace(/\/$/,'');
async function request(path,opts={}){const r=await fetch(API+path,opts);const x=await r.json();if(!r.ok)throw Error(x.error||'Request failed');return x}
const json=(method,body,key)=>({method,headers:{'Content-Type':'application/json',...(key?{'x-admin-key':key}:{})},body:JSON.stringify(body)});
export default function Workspace({openProject,admin}){
 const[projects,setProjects]=useState([]),[type,setType]=useState('existing'),[name,setName]=useState(''),[website,setWebsite]=useState(''),[description,setDescription]=useState(''),[market,setMarket]=useState('Netherlands / Dutch'),[audience,setAudience]=useState(''),[task,setTask]=useState(null),[error,setError]=useState(''),[confirmId,setConfirmId]=useState(''),[resetBackup,setResetBackup]=useState(null),[typedName,setTypedName]=useState(''),[resetBusy,setResetBusy]=useState(false),[renameId,setRenameId]=useState(''),[renameValue,setRenameValue]=useState('');
 const refresh=async()=>{try{setProjects(await request('/api/growth/projects'))}catch(e){setError(e.message)}};
 useEffect(()=>{refresh()},[]);
 useEffect(()=>{if(!task)return;let active=true;const timer=setInterval(async()=>{try{const x=await request('/api/tasks/'+task.id);if(!active)return;if(x.status==='complete'){clearInterval(timer);setTask(null);await refresh();openProject(x.project.id)}else if(x.status==='error'){clearInterval(timer);setTask(null);setError(x.error)}else setTask(x)}catch(e){setTask(null);setError(e.message)}},1800);return()=>{active=false;clearInterval(timer)}},[task?.id]);
 async function create(e){e.preventDefault();setError('');try{const x=await request('/api/workspace/projects',json('POST',{projectType:type,name,website,businessDescription:description,market,audience}));await refresh();openProject(x.project.id)}catch(e){setError(e.message)}}
 async function backupForReset(p){setError('');setResetBusy(true);try{
  if(!admin?.trim())throw Error('Verify your Admin key first.');
  const data=await request('/api/growth/projects/'+encodeURIComponent(p.id)+'/reset-backup',json('POST',{},admin));
  if(data.format!=='seo-content-project-backup-v1'||data.project?.id!==p.id||!data.resetToken)throw Error('Invalid project backup.');
  const blob=new Blob([JSON.stringify({format:data.format,createdAt:data.createdAt,project:data.project},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='seo-project-backup-'+p.id+'-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  setResetBackup({id:p.id,token:data.resetToken,name:p.name||p.website||p.id});setTypedName('');
 }catch(e){setError(e.message)}finally{setResetBusy(false)}}
 async function remove(p){setError('');setResetBusy(true);try{
  if(resetBackup?.id!==p.id)throw Error('Download the project backup first.');
  await request('/api/growth/projects/'+encodeURIComponent(p.id),json('DELETE',{resetToken:resetBackup.token,confirmName:typedName},admin));
  setConfirmId('');setResetBackup(null);setTypedName('');
  if(sessionStorage.getItem('v34-project-id')===p.id)sessionStorage.removeItem('v34-project-id');
  await refresh();
 }catch(e){setError(e.message)}finally{setResetBusy(false)}}
 async function rename(id){setError('');try{await request('/api/growth/projects/'+encodeURIComponent(id)+'/name',json('PATCH',{name:renameValue},admin));setRenameId('');await refresh()}catch(e){setError(e.message)}}
 const groups=Object.groupBy?Object.groupBy(projects,p=>p.website||p.name):projects.reduce((a,p)=>{const k=p.website||p.name;(a[k]??=[]).push(p);return a},{});
 return <>
 <section className="panel"><div className="panelhead"><span className="step"><Plus size={19}/></span><div><h2>Start an SEO project</h2><p>Enter your website and market once. Research and topical-map generation happen in the project workspace.</p></div></div>
 <form onSubmit={create} className="v34form"><div className="actions"><label><input type="radio" checked={type==='existing'} onChange={()=>setType('existing')}/> Existing website</label><label><input type="radio" checked={type==='new'} onChange={()=>setType('new')}/> New website</label></div>
 <label>Project name (optional)<input value={name} onChange={e=>setName(e.target.value)} placeholder="Client or brand name"/></label>
 <label>Website URL {type==='new'?'(optional — planned domain)':'(required)'}<input type="url" required={type==='existing'} value={website} onChange={e=>setWebsite(e.target.value)} placeholder="https://example.com"/></label>{type==='new'&&<label>Business, products and services<textarea required minLength={15} rows={3} value={description} onChange={e=>setDescription(e.target.value)} placeholder="What does this business offer? What makes it different?"/></label>}
 <div className="growth-grid"><label>Target market<input value={market} onChange={e=>setMarket(e.target.value)}/></label><label>Target customers<input value={audience} onChange={e=>setAudience(e.target.value)} placeholder="Who buys these services?"/></label></div>
 <p className="hint">Creating a project saves its context without generating unverified topics or using paid AI calls. Existing websites reopen their saved project.</p>
 <button className="primary" disabled={!!task}>{task?<><LoaderCircle size={16} className="spin"/> {task.step}</>:<>Create project & continue <ArrowRight size={16}/></>}</button></form></section>
 <section className="panel"><div className="panelhead"><span className="step"><FolderOpen size={19}/></span><div><h2>Website portfolio</h2><p>Saved growth analyses grouped by website. Rename or delete individual analyses.</p></div></div>
 <p className="hint">Rename and delete use the shared Admin key in the sticky header. Enter it once and click Verify key. It is not stored permanently.</p>
 {Object.entries(groups).map(([domain,items])=><div key={domain} className="v34group"><h3>{domain}</h3>{items.map(p=><div className="v34project" key={p.id}><div><b>{p.name||p.website||p.id}</b><small>{p.pages} pages · {p.updatedAt?new Date(p.updatedAt).toLocaleDateString():''} · {p.projectType||'existing'}</small></div><div className="actions"><button className="secondary" onClick={()=>openProject(p.id)}>Open</button><button className="secondary" title="Rename analysis" onClick={()=>{setRenameId(p.id);setRenameValue(p.name||p.website||'')}}><Pencil size={15}/></button><button className="secondary" title="Delete analysis" onClick={()=>{setConfirmId(p.id);setResetBackup(null);setTypedName('')}}><Trash2 size={15}/></button></div>
 {renameId===p.id&&<div className="v34confirm"><input value={renameValue} onChange={e=>setRenameValue(e.target.value)}/><button className="primary" disabled={!admin?.trim()||!renameValue.trim()} onClick={()=>rename(p.id)}>Save</button><button className="secondary" onClick={()=>setRenameId('')}>Cancel</button></div>}
 {confirmId===p.id&&<div className="v34confirm" style={{display:'block',padding:16}}>
 <p><b>Reset selected project only</b> — removes its topical map, briefs stored inside the project, drafts, roadmap and research. Other projects and Google connections remain unchanged.</p>
 <p>Step 1: download the complete project JSON backup. A recovery copy will also be saved on the server when deletion succeeds.</p>
 <button type="button" className="secondary" disabled={!admin?.trim()||resetBusy} onClick={()=>backupForReset(p)}>{resetBusy?'Working...':'1. Download project backup'}</button>
 {resetBackup?.id===p.id&&<div style={{marginTop:12}}><p>Step 2: check that your backup downloaded, then type <b>{resetBackup.name}</b> to confirm.</p>
 <input aria-label="Type project name to confirm deletion" value={typedName} onChange={e=>setTypedName(e.target.value)} placeholder="Exact project name" style={{width:'100%',marginBottom:8}}/>
 <button type="button" className="primary" disabled={resetBusy||typedName!==resetBackup.name} onClick={()=>remove(p)}>2. Permanently delete this project</button></div>}
 <button type="button" className="secondary" onClick={()=>{setConfirmId('');setResetBackup(null);setTypedName('')}}>Cancel</button>
 </div>}
 </div>)}</div>)}{projects.length===0&&<p>No saved projects yet.</p>}</section>{error&&<div className="notice error">{error}</div>}
 </>;
}
