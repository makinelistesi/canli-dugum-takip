import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Bu iki değer proje bilgilerinle doldurulmuştur.
const SUPABASE_URL = 'https://pgaqufqkxptoxrgtlrxv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_hxb7BDh7sjAwoBDt4UjG1w_Tu6oAwO2';
const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = id => document.getElementById(id);
const today = new Date();
const localDate = new Date(today.getTime() - today.getTimezoneOffset()*60000).toISOString().slice(0,10);
$('date').value = localDate;
let machines = [];
let records = [];
const ADMIN_USER_ID = '41f944e4-0cc2-498c-8b90-f5a30df787d6';
let isAdmin = false;

function number(v){ return Number(v || 0); }
function fmt(v){ return new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2}).format(v); }
function status(t){ $('status').textContent=t; }

async function loadMachines(){
  const {data,error}=await sb.from('makine_listesi').select('deger').eq('id',1).maybeSingle();
  if(error) throw error;
  const arr=data?.deger?.machines;
  if(!Array.isArray(arr)) throw new Error('makine_listesi içindeki machines listesi bulunamadı.');
  machines=arr.filter(m=>m.included!==false && m.status!=='inactive').map(m=>m.name).filter(Boolean);
}

async function loadRecords(){
  status('Kayıtlar yükleniyor…');
  const {data,error}=await sb.from('uretim_kayitlari').select('*').eq('tarih',$('date').value);
  if(error) throw error;
  records=data||[];
  render();
  status(`${machines.length} makine listelendi.`);
}

function render(){
  const map=new Map(records.map(r=>[r.makine_adi,r]));
  let aTotal=0,bTotal=0,grand=0;
  $('rows').innerHTML='';
  machines.forEach(name=>{
    const rec=map.get(name);
    const a=number(rec?.a),b=number(rec?.b),total=a+b;
    aTotal+=a;bTotal+=b;grand+=total;
    const tr=document.createElement('tr');
    const nameTd=document.createElement('th');nameTd.textContent=name;tr.append(nameTd);
    if(isAdmin){
      tr.append(inputCell('a',name,a,rec),inputCell('b',name,b,rec));
      const totalTd=document.createElement('td');totalTd.className='total';totalTd.textContent=fmt(total);tr.append(totalTd);
      const act=document.createElement('td');act.className='actions';
      const save=document.createElement('button');save.textContent=rec?'Kaydet':'Ekle';save.onclick=()=>saveRecord(name,rec?.id,tr);act.append(save);
      if(rec){const del=document.createElement('button');del.textContent='Sil';del.className='secondary';del.style.marginLeft='6px';del.onclick=()=>deleteRecord(rec.id);act.append(del);}
      tr.append(act);
    } else {
      const ca=document.createElement('td');ca.textContent=rec?fmt(a):'—';tr.append(ca);
      const cb=document.createElement('td');cb.textContent=rec?fmt(b):'—';tr.append(cb);
      const ct=document.createElement('td');ct.className='total';ct.textContent=rec?fmt(total):'—';tr.append(ct);
    }
    $('rows').append(tr);
  });
  $('machineCount').textContent=machines.length;
  $('sumA').textContent=$('footA').textContent=fmt(aTotal);
  $('sumB').textContent=$('footB').textContent=fmt(bTotal);
  $('grandTotal').textContent=$('footTotal').textContent=fmt(grand);
  $('actionHead').hidden=!isAdmin;
}
function inputCell(field,name,value,rec){
  const td=document.createElement('td'),input=document.createElement('input');
  input.type='number';input.min='0';input.step='0.01';input.value=rec?value:'';
  input.placeholder='0';input.dataset[field+'-'+name]=field;td.append(input);return td;
}
async function saveRecord(name,id,tr){
  const a=number(tr.querySelector(`[data-a-${CSS.escape(name)}]`)?.value);
  const b=number(tr.querySelector(`[data-b-${CSS.escape(name)}]`)?.value);
  if(a<0||b<0){alert('Negatif değer girilemez.');return;}
  const {data:{user}}=await sb.auth.getUser();
  const payload={tarih:$('date').value,makine_adi:name,a,b,created_by:user.id};
  let q=id?sb.from('uretim_kayitlari').update({a,b}).eq('id',id):sb.from('uretim_kayitlari').insert(payload);
  const {error}=await q;
  if(error){alert('Kayıt hatası: '+error.message);return;}
  await loadRecords();
}
async function deleteRecord(id){
  if(!confirm('Bu makinenin kaydı silinsin mi?'))return;
  const {error}=await sb.from('uretim_kayitlari').delete().eq('id',id);
  if(error){alert('Silme hatası: '+error.message);return;}
  await loadRecords();
}
async function refreshAuth(){
  const {data:{session}}=await sb.auth.getSession();
  isAdmin=session?.user?.id===ADMIN_USER_ID;
  $('loginOpen').textContent=isAdmin?'Hesap':'Yetkili girişi';
  $('logout').hidden=!isAdmin;
  $('login').hidden=isAdmin;
  $('email').hidden=isAdmin;$('password').hidden=isAdmin;
  $('actionHead').hidden=!isAdmin;
  await loadRecords();
}
$('refresh').onclick=()=>loadRecords().catch(e=>status(e.message));
$('date').onchange=()=>loadRecords().catch(e=>status(e.message));
$('loginOpen').onclick=()=>{$('loginPanel').hidden=false;};
$('loginClose').onclick=()=>{$('loginPanel').hidden=true;};
$('login').onclick=async()=>{
  $('authStatus').textContent='Giriş yapılıyor…';
  const {error}=await sb.auth.signInWithPassword({email:$('email').value,password:$('password').value});
  $('authStatus').textContent=error?error.message:'Giriş başarılı.';
  if(!error){await refreshAuth();$('loginPanel').hidden=true;}
};
$('logout').onclick=async()=>{await sb.auth.signOut();await refreshAuth();};
sb.auth.onAuthStateChange(()=>{refreshAuth().catch(e=>status(e.message));});
(async()=>{try{await loadMachines();await refreshAuth();}catch(e){status(e.message);$('rows').innerHTML=`<tr><td class="empty" colspan="5">${e.message}</td></tr>`;}})();
