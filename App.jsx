import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Plus, Trash2, MessageCircle, History, Wallet, ChefHat, X, Send, RefreshCw, Sparkles, Pencil, Check, AlertCircle, Users, CircleDollarSign } from 'lucide-react';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key) : null;
const CATEGORIES = ['Салаты','Закуски','Мясо и горячее','Гарниры','Напитки','Десерты','Другое'];
const money = n => new Intl.NumberFormat('uk-UA', {maximumFractionDigits: 0}).format(Number(n || 0)) + ' ₴';
const PEOPLE = ['Олег','Ваня','Артемій','Даніїл','Настя','Ліза','Яна','Рома','Ян','Денис','Аня','Варвара','Андрій','Ігор'];

export default function App() {
  const [dishes,setDishes] = useState([]);
  const [comments,setComments] = useState([]);
  const [activity,setActivity] = useState([]);
  const [participants,setParticipants] = useState([]);
  const [budget,setBudget] = useState(14000);
  const [guestName,setGuestName] = useState(localStorage.getItem('ny-name') || '');
  const [showAdd,setShowAdd] = useState(false);
  const [editing,setEditing] = useState(null);
  const [activeComments,setActiveComments] = useState(null);
  const [showHistory,setShowHistory] = useState(false);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [form,setForm] = useState({name:'',category:'Закуски',quantity:'',price:'',notes:''});

  const total = useMemo(()=>dishes.reduce((s,d)=>s+Number(d.price||0),0),[dishes]);
  const collected = useMemo(()=>participants.filter(p=>p.paid).reduce((s,p)=>s+Number(p.contribution||0),0),[participants]);
  const unpaid = participants.length - participants.filter(p=>p.paid).length;
  const remaining = collected-total;
  const ready = !!supabase;

  async function loadAll() {
    if (!supabase) { setLoading(false); return; }
    setError('');
    const [d,c,a,p,s] = await Promise.all([
      supabase.from('dishes').select('*').order('created_at',{ascending:true}),
      supabase.from('comments').select('*').order('created_at',{ascending:true}),
      supabase.from('activity').select('*').order('created_at',{ascending:false}).limit(100),
      supabase.from('participants').select('*').order('created_at',{ascending:true}),
      supabase.from('settings').select('*').eq('id',true).maybeSingle()
    ]);
    const firstError=d.error||c.error||a.error||p.error||s.error;
    if (firstError) setError(firstError.message);
    else {
      setDishes(d.data||[]); setComments(c.data||[]); setActivity(a.data||[]);
      setParticipants(p.data||[]);
      if(s.data) setBudget(Number(s.data.planned_budget||14000));
    }
    setLoading(false);
  }
  useEffect(()=>{
    loadAll();
    if (!supabase) return;
    const channel = supabase.channel('newyear-menu-live')
      .on('postgres_changes',{event:'*',schema:'public',table:'dishes'},loadAll)
      .on('postgres_changes',{event:'*',schema:'public',table:'comments'},loadAll)
      .on('postgres_changes',{event:'*',schema:'public',table:'activity'},loadAll)
      .on('postgres_changes',{event:'*',schema:'public',table:'participants'},loadAll)
      .on('postgres_changes',{event:'*',schema:'public',table:'settings'},loadAll)
      .subscribe();
    return ()=>{supabase.removeChannel(channel)};
  },[]);

  async function log(action,details) {
    if (!supabase) return;
    await supabase.from('activity').insert({action,details});
  }
  function author() { return guestName.trim() || 'Гость'; }
  function rememberName(v) { setGuestName(v); localStorage.setItem('ny-name',v); }
  function resetForm(){setForm({name:'',category:'Закуски',quantity:'',price:'',notes:''});setEditing(null);setShowAdd(false);}
  async function saveDish(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload={name:form.name.trim(),category:form.category,quantity:form.quantity.trim(),price:Number(form.price||0),notes:form.notes.trim(),updated_at:new Date().toISOString()};
    const result=editing?await supabase.from('dishes').update(payload).eq('id',editing.id):await supabase.from('dishes').insert(payload);
    if(result.error){setError(result.error.message);return;}
    await log(editing?'Изменение блюда':'Добавление блюда',`${author()}: ${payload.name}`);
    resetForm(); loadAll();
  }
  function startEdit(d){setEditing(d);setForm({name:d.name,category:d.category,quantity:d.quantity||'',price:String(d.price||''),notes:d.notes||''});setShowAdd(true);}
  async function removeDish(d){
    if(!confirm(`Удалить «${d.name}»?`)) return;
    const {error}=await supabase.from('dishes').delete().eq('id',d.id);
    if(error){setError(error.message);return;}
    await log('Удаление блюда',`${author()}: ${d.name}`); loadAll();
  }
  async function addComment(e){
    e.preventDefault(); const body=e.target.comment.value.trim(); if(!body)return;
    const {error}=await supabase.from('comments').insert({dish_id:activeComments.id,author:author(),body});
    if(error){setError(error.message);return;}
    await log('Новый комментарий',`${author()} прокомментировал(а): ${activeComments.name}`);
    e.target.reset(); loadAll();
  }
  async function togglePaid(person) {
    const next=!person.paid;
    const actor=author();
    const patch={paid:next,paid_by:next?actor:null,paid_at:next?new Date().toISOString():null};
    const {error}=await supabase.from('participants').update(patch).eq('id',person.id);
    if(error){setError(error.message);return;}
    await log(next?'Отмечен взнос':'Снята отметка о взносе',`${person.name}: ${money(person.contribution)} · отметил(а): ${actor}`);
    loadAll();
  }
  async function changeBudget(value) {
    const n=Math.max(0,Number(value||0));
    setBudget(n);
    const {error}=await supabase.from('settings').update({planned_budget:n}).eq('id',true);
    if(error)setError(error.message);
    else await log('Изменён плановый бюджет',`${author()}: ${money(n)}`);
  }
  const grouped=CATEGORIES.map(category=>({category,items:dishes.filter(d=>d.category===category)})).filter(g=>g.items.length);
  const commentCount=id=>comments.filter(c=>c.dish_id===id).length;
  const dateTime=s=>new Date(s).toLocaleString('ru-RU',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});

  if(!ready) return <main className="setup"><div className="setup-card"><Sparkles size={34}/><h1>Почти готово!</h1><p>Добавьте ключи Supabase в файл <code>.env</code>. Инструкция находится в README.md внутри архива.</p><pre>VITE_SUPABASE_URL=...{"\\n"}VITE_SUPABASE_ANON_KEY=...</pre></div></main>;

  return <div className="app-shell">
    <header className="hero"><div className="snow snow-a">✳</div><div className="snow snow-b">❄</div><div className="snow snow-c">✦</div><div className="hero-inner">
      <div className="eyebrow"><Sparkles size={14}/> 31 ДЕКАБРЯ · ОБЩЕЕ МЕНЮ</div>
      <h1>Новогодний<br/><em>стол 2027</em></h1>
      <p className="hero-sub">Собираем вкусный вечер вместе</p>
      <div className="hero-meta"><span>🎄 14 гостей</span><span>🥂 Одна большая команда</span></div>
    </div></header>
    <main className="content">
      <section className="stats">
        <div className="stat-card"><div className="stat-icon"><Wallet size={19}/></div><span className="stat-label">ПЛАНОВЫЙ БЮДЖЕТ</span><strong>{money(budget)}</strong><small>План расходов</small><label className="budget-edit">Изменить <input aria-label="Плановый бюджет" type="number" min="0" value={budget} onChange={e=>changeBudget(e.target.value)}/></label></div>
        <div className="stat-card"><div className="stat-icon"><CircleDollarSign size={19}/></div><span className="stat-label">СОБРАНО ВЗНОСАМИ</span><strong>{money(collected)}</strong><small>{participants.filter(p=>p.paid).length} из {participants.length} оплатили</small><div className="progress"><i style={{width:`${participants.length?participants.filter(p=>p.paid).length/participants.length*100:0}%`}}/></div></div>
        <div className="stat-card remaining"><span className="stat-label">ОСТАТОК ПОСЛЕ БЛЮД</span><strong className={remaining<0?'over':''}>{money(remaining)}</strong><small>{remaining<0?'Расходы выше сборов':'Сборы минус стоимость меню'}</small></div>
      </section>

      <section className="participants-panel">
        <div className="section-heading"><div><h2><Users size={20}/> Взносы участников</h2><p>Каждый скидывается по 1 000 ₴. Отметьте оплату после перевода.</p></div><div className="paid-counter">{participants.filter(p=>p.paid).length}/{participants.length}</div></div>
        <div className="people-grid">{participants.map(p=><label className={`person ${p.paid?'is-paid':''}`} key={p.id}>
          <input type="checkbox" checked={p.paid} onChange={()=>togglePaid(p)}/>
          <span className="checkmark">{p.paid?<Check size={14}/>:null}</span>
          <span className="person-name">{p.name}</span>
          <span className="person-amount">{money(p.contribution)}</span>
        </label>)}</div>
        <div className="contribution-foot"><span><b>{money(collected)}</b> собрано</span><span>{unpaid} ещё не отметили</span></div>
        <div className="name-setter"><label>Кто вы? <select value={guestName} onChange={e=>rememberName(e.target.value)}><option value="">Выберите имя</option>{PEOPLE.map(n=><option key={n}>{n}</option>)}</select></label><small>Имя записывается в историю действий.</small></div>
      </section>

      <div className="toolbar"><div><h2>Наше меню</h2><p>Добавляйте блюда, цены и обсуждайте позиции</p></div><button className="primary-btn" onClick={()=>{setEditing(null);setForm({name:'',category:'Закуски',quantity:'',price:'',notes:''});setShowAdd(true)}}><Plus size={18}/> Добавить блюдо</button></div>
      {error&&<div className="error"><AlertCircle size={17}/>{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}
      <section className="menu">
        {loading?<div className="empty"><RefreshCw className="spin"/> Загружаем меню…</div>:grouped.length===0?<div className="empty"><span>🥟</span><h3>Пока меню пустое</h3><p>Добавьте первое блюдо, и новогодний план начнёт обретать форму.</p><button className="primary-btn" onClick={()=>setShowAdd(true)}><Plus size={17}/> Добавить первое блюдо</button></div>:grouped.map(group=><div className="category" key={group.category}><h3><span className="category-dot"/>{group.category}<small>{group.items.length}</small></h3><div className="dish-list">{group.items.map(d=><article className="dish" key={d.id}><div className="dish-main"><div className="dish-title">{d.name}</div><div className="dish-meta">{d.quantity&&<span>{d.quantity}</span>}{d.notes&&<span>{d.notes}</span>}</div></div><div className="dish-price">{money(d.price)}</div><div className="dish-actions"><button title="Комментарии" onClick={()=>setActiveComments(d)} className="icon-btn"><MessageCircle size={17}/><small>{commentCount(d.id)}</small></button><button title="Редактировать" onClick={()=>startEdit(d)} className="icon-btn"><Pencil size={16}/></button><button title="Удалить" onClick={()=>removeDish(d)} className="icon-btn danger"><Trash2 size={16}/></button></div></article>)}</div></div>)}
      </section>
      <div className="bottom-actions"><button className="secondary-btn" onClick={()=>setShowHistory(true)}><History size={17}/> История изменений <span>{activity.length}</span></button><button className="secondary-btn" onClick={loadAll}><RefreshCw size={16}/> Обновить</button></div>
      <footer>Сделано для вкусного Нового года <span>✦</span></footer>
    </main>

    {showAdd&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&resetForm()}><div className="modal"><div className="modal-head"><div><span className="eyebrow dark">НОВАЯ ПОЗИЦИЯ</span><h2>{editing?'Редактировать блюдо':'Добавить блюдо'}</h2></div><button className="icon-btn" onClick={resetForm}><X/></button></div><form onSubmit={saveDish} className="form"><label>Название блюда<input autoFocus required maxLength="120" placeholder="Например, крабовый салат" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Категория<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label><div className="form-row"><label>Количество / объём<input placeholder="2 кг, 3 шт." value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})}/></label><label>Стоимость, ₴<input type="number" min="0" step="0.01" placeholder="0" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label></div><label>Примечание<textarea rows="2" placeholder="Состав, детали…" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label><div className="form-actions"><button type="button" className="secondary-btn" onClick={resetForm}>Отмена</button><button className="primary-btn" type="submit"><Check size={17}/> Сохранить</button></div></form></div></div>}

    {activeComments&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setActiveComments(null)}><div className="modal"><div className="modal-head"><div><span className="eyebrow dark">ОБСУЖДЕНИЕ</span><h2>{activeComments.name}</h2></div><button className="icon-btn" onClick={()=>setActiveComments(null)}><X/></button></div><div className="comments">{comments.filter(c=>c.dish_id===activeComments.id).map(c=><div className="comment" key={c.id}><div><b>{c.author}</b><time>{dateTime(c.created_at)}</time></div><p>{c.body}</p></div>)}{!comments.some(c=>c.dish_id===activeComments.id)&&<p className="muted">Комментариев пока нет. Начните обсуждение.</p>}</div><form className="comment-form" onSubmit={addComment}><input name="comment" maxLength="1000" required placeholder="Написать комментарий…"/><button className="primary-btn" aria-label="Отправить"><Send size={17}/></button></form><label className="name-label">Ваше имя <input value={guestName} onChange={e=>rememberName(e.target.value)} placeholder="Выберите имя выше"/></label></div></div>}

    {showHistory&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setShowHistory(false)}><div className="modal"><div className="modal-head"><div><span className="eyebrow dark">ВСЁ ПОД КОНТРОЛЕМ</span><h2>История изменений</h2></div><button className="icon-btn" onClick={()=>setShowHistory(false)}><X/></button></div><div className="history">{activity.length?activity.map(a=><div className="history-item" key={a.id}><span className="history-dot"/><div><b>{a.action}</b><p>{a.details}</p><time>{dateTime(a.created_at)}</time></div></div>):<p className="muted">Изменений пока нет.</p>}</div></div></div>}
  </div>;
}
