import React,{useEffect,useState} from 'react';
const API=(import.meta.env.VITE_API_URL||'').replace(/\/$/,'');
export default function GoogleIntegrations({adminKey}){
 const [accounts,setAccounts]=useState([]),[status,setStatus]=useState(null),[checks,setChecks]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function request(path){const r=await fetch(API+path,{headers:{'x-admin-key':adminKey||''},cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d}
 async function refresh(){setBusy(true);setError('');try{const [s,a]=await Promise.all([request('/api/google/status'),request('/api/google/accounts')]);setStatus(s);setAccounts(a);setChecks({})}catch(e){setError(e.message)}finally{setBusy(false)}}
 useEffect(()=>{if(adminKey)refresh()},[adminKey]);
 async function check(a){setChecks(v=>({...v,[a.id]:{status:'checking'}}));try{const x=await request('/api/google/accounts/'+encodeURIComponent(a.id)+'/health');setChecks(v=>({...v,[a.id]:x}))}catch(e){setChecks(v=>({...v,[a.id]:{status:/expired|revoked/i.test(e.message)?'expired':'error',error:e.message}}))}}
 async function connect(){setError('');setMessage('');try{const x=await request('/api/google/connect');if(!x.url?.startsWith('https://accounts.google.com/'))throw Error('Invalid Google authorization URL');window.location.assign(x.url)}catch(e){setError(e.message)}}
 return <section className="panel"><div className="panelhead"><span className="step">G</span><div><h2>Google Integrations</h2><p>Reconnect expired OAuth credentials and verify real Search Console access. Existing project assignments are preserved when you reconnect the same Google account.</p></div></div>
 {!adminKey&&<p className="notice">Enter and verify the Admin key above first.</p>}
 <div className="actions"><button className="primary" disabled={!adminKey||busy||status?.configured===false} onClick={connect}>Connect / Reconnect Google</button><button className="secondary" disabled={!adminKey||busy} onClick={refresh}>{busy?'Loading…':'Refresh accounts'}</button></div>
 {status?.configured===false&&<p className="notice error">Google OAuth is not configured in Railway. Check the existing environment variables; do not generate new credentials unnecessarily.</p>}
 {error&&<p role="alert" className="notice error">{error}</p>}{message&&<p className="hint">{message}</p>}
 {accounts.length===0&&<p className="hint">No saved Google accounts. Connect your Google account to enable Search Console.</p>}
 {accounts.map(a=><div key={a.id} className="v3report"><b>{a.email}</b><p className="hint">Saved account — connection health has not been verified yet.</p><div className="actions"><button className="secondary" disabled={!adminKey||checks[a.id]?.status==='checking'} onClick={()=>check(a)}>Test GSC access</button><span role="status">{checks[a.id]?.status==='connected'?`Connected · ${checks[a.id].propertyCount} accessible properties · checked ${new Date(checks[a.id].checkedAt).toLocaleString()}`:checks[a.id]?.status==='checking'?'Checking Google…':checks[a.id]?.status==='expired'?'Expired — reconnect above':checks[a.id]?.error||'Not checked'}</span></div></div>)}
 <p className="hint">After reconnecting, return to Topical Growth → Google Account Manager to confirm the project property and load GSC data. Google Search Console is optional for SERP research.</p>
 </section>
}
