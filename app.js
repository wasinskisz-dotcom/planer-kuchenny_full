// Planer Kuchenny - single-file logic (improved)
const STORAGE_KEY = 'planer:data_v2';

let state = {
  recipes: [],
  week: {}, // { 'YYYY-MM-DD': { breakfast: {id,name}, lunch:..., dinner:... } }
  manualItems: []
};

function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function loadState(){ const raw = localStorage.getItem(STORAGE_KEY); if(raw) state = JSON.parse(raw); }

function getWeekDays(){
  const days = [];
  const today = new Date();
  const day = today.getDay();
  const diffToMon = (day + 6) % 7;
  const mon = new Date(today.getFullYear(), today.getMonth(), today.getDate() - diffToMon);
  for(let i=0;i<7;i++){
    const d = new Date(mon); d.setDate(mon.getDate()+i);
    days.push({key: d.toISOString().slice(0,10), label: d.toLocaleDateString('pl-PL', {weekday:'short', day:'numeric', month:'numeric'})});
  }
  return days;
}

function init(){
  loadState();
  loadRecipes();
  renderWeek();
  bindUI();
}

function loadRecipes(){
  fetch('data/recipes.json').then(r=>r.json()).then(defaults=>{
    const saved = state.recipes || [];
    const map = {};
    defaults.forEach(d=>map[d.id]=d);
    saved.forEach(s=>map[s.id]=s);
    state.recipes = Object.values(map);
    saveState(); renderRecipes();
  }).catch(err=>{ console.error(err); state.recipes = state.recipes || []; renderRecipes(); });
}

function bindUI(){
  document.getElementById('open-recipes').onclick = ()=>toggle('recipes');
  document.getElementById('open-shopping').onclick = ()=>{ toggle('shopping'); renderShopping(); };
  document.getElementById('close-recipes').onclick = ()=>toggle('recipes');
  document.getElementById('close-shopping').onclick = ()=>toggle('shopping');
  document.getElementById('add-recipe-btn').onclick = ()=>openEditor();
  document.getElementById('close-modal').onclick = closeModal;
  document.getElementById('close-editor').onclick = closeEditor;
  document.getElementById('save-recipe').onclick = saveRecipeFromEditor;
  document.getElementById('clear-week').onclick = ()=>{ if(confirm('Wyczyścić plan tygodnia?')){ state.week={}; saveState(); renderWeek(); } };
  document.getElementById('clear-shopping').onclick = ()=>{ if(confirm('Wyczyścić listę zakupów?')){ state.manualItems=[]; saveState(); renderShopping(); } };
  document.getElementById('add-manual-btn').onclick = addManualItem;
  document.getElementById('manual-input').addEventListener('keypress', e=>{ if(e.key==='Enter') addManualItem(); });
  document.getElementById('recipe-image').addEventListener('change', handleImageFile);
  document.getElementById('add-to-day-btn').onclick = addCurrentToDay;
  const chooseDay = document.getElementById('choose-day');
  getWeekDays().forEach(d=>{ const opt=document.createElement('option'); opt.value=d.key; opt.textContent=d.label; chooseDay.appendChild(opt); });
}

function toggle(id){ const el=document.getElementById(id); el.classList.toggle('hidden'); }

function renderRecipes(){
  const list = document.getElementById('recipe-list'); list.innerHTML='';
  state.recipes.forEach(r=>{
    const card=document.createElement('div'); card.className='recipe-card';
    const img=document.createElement('img'); img.src=r.image||''; img.alt=r.name;
    const meta=document.createElement('div'); meta.style.flex='1';
    const h=document.createElement('h4'); h.textContent=r.name;
    const p=document.createElement('div'); p.style.fontSize='0.9rem'; p.style.color='#555'; p.textContent = r.ingredients.slice(0,3).join(', ');
    const btns=document.createElement('div');
    const view=document.createElement('button'); view.className='btn small'; view.textContent='Otwórz'; view.onclick=()=>openRecipeModal(r.id);
    const edit=document.createElement('button'); edit.className='btn small'; edit.textContent='Edytuj'; edit.onclick=()=>openEditor(r.id);
    btns.appendChild(view); btns.appendChild(edit);
    meta.appendChild(h); meta.appendChild(p); meta.appendChild(btns);
    card.appendChild(img); card.appendChild(meta);
    list.appendChild(card);
  });
}

function renderWeek(){
  const grid=document.getElementById('week-grid'); grid.innerHTML='';
  const days=getWeekDays();
  days.forEach(d=>{
    const col=document.createElement('div'); col.className='day';
    const h=document.createElement('h4'); h.textContent=d.label; col.appendChild(h);
    ['breakfast','lunch','dinner'].forEach(slot=>{
      const s=document.createElement('div'); s.className='slot';
      const rec = (state.week[d.key] && state.week[d.key][slot]) ? state.week[d.key][slot] : null;
      const title=document.createElement('div'); title.textContent = rec ? rec.name : '—';
      const addBtn=document.createElement('button'); addBtn.textContent= rec ? 'Zmień' : 'Dodaj'; addBtn.onclick=()=>openModalForDay(d.key, slot);
      const rm=document.createElement('button'); rm.textContent='Usuń'; rm.onclick=()=>{ if(state.week[d.key]&&state.week[d.key][slot]){ delete state.week[d.key][slot]; if(Object.keys(state.week[d.key]).length===0) delete state.week[d.key]; saveState(); renderWeek(); } };
      s.appendChild(title); s.appendChild(addBtn); s.appendChild(rm);
      col.appendChild(s);
    });
    grid.appendChild(col);
  });
}

let currentRecipe=null;
function openRecipeModal(id){
  const modal=document.getElementById('modal'); modal.classList.remove('hidden');
  const r=state.recipes.find(x=>x.id===id); currentRecipe=r;
  document.getElementById('rv-title').textContent=r.name;
  document.getElementById('rv-image').src=r.image||'';
  document.getElementById('rv-instructions').textContent=r.instructions;
  const ul=document.getElementById('ing-list'); ul.innerHTML=''; r.ingredients.forEach(i=>{ const li=document.createElement('li'); li.textContent=i; ul.appendChild(li); });
}

let preDay=null, preSlot=null;
function openModalForDay(day,slot){
  // show modal with recipe list to select (open first recipe by default)
  preDay=day; preSlot=slot;
  const modal=document.getElementById('modal'); modal.classList.remove('hidden');
  // default show first recipe
  if(state.recipes.length>0) openRecipeModal(state.recipes[0].id);
  document.getElementById('choose-day').value = day;
  document.getElementById('choose-meal').value = slot;
}

function closeModal(){ document.getElementById('modal').classList.add('hidden'); currentRecipe=null; preDay=null; preSlot=null; }

function openEditor(id){
  document.getElementById('editor').classList.remove('hidden');
  if(id){
    const r=state.recipes.find(x=>x.id===id);
    document.getElementById('recipe-name').value = r.name;
    document.getElementById('recipe-servings').value = r.servings || 1;
    document.getElementById('recipe-ingredients').value = r.ingredients.join('\n');
    document.getElementById('recipe-instructions').value = r.instructions || '';
    document.getElementById('editor').dataset.editId = id;
  } else {
    document.getElementById('recipe-name').value=''; document.getElementById('recipe-servings').value=1;
    document.getElementById('recipe-ingredients').value=''; document.getElementById('recipe-instructions').value='';
    delete document.getElementById('editor').dataset.editId;
  }
}

function closeEditor(){ document.getElementById('editor').classList.add('hidden'); delete document.getElementById('editor').dataset.editId; }

let stagedImage = null;
function handleImageFile(e){
  const f = e.target.files[0]; if(!f) return;
  const reader = new FileReader(); reader.onload = ()=>{ stagedImage = reader.result; }; reader.readAsDataURL(f);
}

function saveRecipeFromEditor(){
  const id = document.getElementById('editor').dataset.editId;
  const name = document.getElementById('recipe-name').value.trim();
  const servings = parseInt(document.getElementById('recipe-servings').value)||1;
  const ingredients = document.getElementById('recipe-ingredients').value.split('\n').map(s=>s.trim()).filter(Boolean);
  const instructions = document.getElementById('recipe-instructions').value.trim();
  if(!name || ingredients.length===0){ alert('Wpisz nazwę i co najmniej jeden składnik'); return; }
  if(id){
    const r = state.recipes.find(x=>x.id===id);
    r.name=name; r.servings=servings; r.ingredients=ingredients; r.instructions=instructions; if(stagedImage) r.image=stagedImage;
  } else {
    const newId = 'r'+Date.now();
    state.recipes.push({id:newId,name,servings,ingredients,instructions,image:stagedImage||''});
  }
  stagedImage=null; saveState(); renderRecipes(); closeEditor();
}

function addCurrentToDay(){
  const day = document.getElementById('choose-day').value;
  const meal = document.getElementById('choose-meal').value;
  if(!day){ alert('Wybierz dzień'); return; }
  if(!currentRecipe){ alert('Wybierz przepis'); return; }
  if(!state.week[day]) state.week[day]={};
  state.week[day][meal] = {id: currentRecipe.id, name: currentRecipe.name};
  saveState(); renderWeek(); closeModal();
}

function parseIngredientLine(line){
  const parts = line.split(' - ');
  if(parts.length===1) return {name: parts[0].trim(), qty: ''};
  return {name: parts[0].trim(), qty: parts[1].trim()};
}

function buildShopping(){
  const map = {};
  Object.keys(state.week||{}).forEach(day=>{
    const slots = state.week[day];
    Object.keys(slots).forEach(slot=>{
      const rid = slots[slot].id;
      const r = state.recipes.find(x=>x.id===rid);
      if(!r) return;
      r.ingredients.forEach(ing=>{
        const p = parseIngredientLine(ing);
        if(!map[p.name]) map[p.name]=[];
        if(p.qty) map[p.name].push(p.qty);
      });
    });
  });
  (state.manualItems||[]).forEach(mi=>{ if(!map[mi]) map[mi]=[]; });
  return map;
}

function renderShopping(){
  const map = buildShopping();
  const listEl = document.getElementById('shopping-list'); listEl.innerHTML='';
  const names = Object.keys(map).sort((a,b)=>a.localeCompare(b,'pl'));
  names.forEach(name=>{
    const div=document.createElement('div'); div.className='recipe-card';
    const left=document.createElement('div'); left.style.flex='1'; left.textContent=name;
    const right=document.createElement('div'); right.style.display='flex'; right.style.alignItems='center'; right.style.gap='0.5rem';
    const qty = (map[name]||[]).filter(Boolean).join(' + ');
    const qtyEl=document.createElement('div'); qtyEl.textContent = qty;
    const chk=document.createElement('input'); chk.type='checkbox';
    right.appendChild(qtyEl); right.appendChild(chk);
    div.appendChild(left); div.appendChild(right);
    listEl.appendChild(div);
  });
}

function addManualItem(){
  const v = document.getElementById('manual-input').value.trim();
  if(!v) return;
  state.manualItems = state.manualItems || [];
  state.manualItems.push(v);
  document.getElementById('manual-input').value='';
  saveState(); renderShopping();
}

window.addEventListener('load', ()=>{ init(); });