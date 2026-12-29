// MT_SUPABASE_AUTH_V1
// Публичный publishable key предназначен для браузера. Секретные/service_role ключи здесь не используются.
const MT_SUPABASE_URL = "https://nshzlyyexvzeilfowyiw.supabase.co";
const MT_SUPABASE_KEY = "sb_publishable_Kq7QK7gzqhrHetcHuu_nAQ_89DNIPb2";
const MT_SESSION_KEY = "math-trainer-auth-session";
const mtScreen = document.getElementById("mt-auth-screen");

const mtDashboard = document.getElementById("mt-dashboard");
let mtCurrentSession = null;
let mtCurrentUserData = null;
let mtSelectedClassId = null;
let mtActiveAssignmentStudentId = null;
let mtAssignmentSubmissionState = 'idle';
let mtTeacherResultsRefreshTimer = null;
function mtOpenFreePractice(){
 if(window.mtAssignmentMode&&!window.mtAssignmentCompleted){mtDashMessage("Сначала заверши назначенное задание и дождись подтверждения отправки результата.",true);return;}
 window.mtAssignmentMode=false;window.mtAssignmentCompleted=false;window.mtAssignmentFinishTriggered=false;mtActiveAssignmentStudentId=null;mtAssignmentSubmissionState="idle";
 document.getElementById("total-tasks-select").disabled=false;
 document.getElementById("mode-select").disabled=false;document.getElementById("topic-select").disabled=false;document.getElementById("new-example-btn").hidden=false;
 document.getElementById("finish-modal").style.display="none";
 mtDashboard.hidden=true;mtApp.style.display="block";window.restartSession();window.scrollTo(0,0);
}
function mtDashMessage(message, error) {
  const el = document.getElementById("mt-dash-message");
  el.textContent = message || "";
  el.style.color = error ? "#b64b4b" : "#34785c";
}
function mtEsc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];});
}
async function mtDb(path, options) {
  options = options || {};
  const requestOptions = Object.assign({}, options, {headers:Object.assign({}, options.headers || {})});
  if (requestOptions.body && typeof requestOptions.body !== "string") requestOptions.body = JSON.stringify(requestOptions.body);
  if ((!mtCurrentSession||!mtCurrentSession.access_token)) throw new Error("Сессия пользователя отсутствует. Войди в аккаунт заново.");
  try {
    return await mtRequest(path, requestOptions, mtCurrentSession.access_token);
  } catch (error) {
    const tokenExpired = error.status === 401 || /jwt expired|invalid jwt|token is expired|invalid claim/i.test(String(error.message || ""));
    if (!tokenExpired || (!mtCurrentSession||!mtCurrentSession.refresh_token)) throw error;
    console.warn("[auth] Access token expired; refreshing the current user's session.");
    const refreshed = await mtRefreshSession(mtCurrentSession);
    if ((!refreshed||!refreshed.access_token)) throw new Error("Не удалось обновить сессию. Войди в аккаунт заново.");
    mtCurrentSession = refreshed;
    mtCurrentUserData = mtCurrentUserData ? Object.assign({}, mtCurrentUserData, {user:refreshed.user || mtCurrentUserData.user}) : mtCurrentUserData;
    return mtRequest(path, requestOptions, mtCurrentSession.access_token);
  }
}
let mtTeacherSecurityNode = null;
let mtTeacherLogoutNode = null;
function mtBuildTeacherNavigation() {
  const content=document.getElementById("mt-dash-content");
  const grid=content.querySelector(".mt-dash-grid");
  if(!grid)return;
  if(!mtTeacherSecurityNode)mtTeacherSecurityNode=document.getElementById("mt-account-security");
  if(!mtTeacherLogoutNode)mtTeacherLogoutNode=document.getElementById("mt-dash-logout");
  const cards=Array.from(grid.children);
  const shell=document.createElement("div");
  const nav=document.createElement("nav");
  nav.className="mt-teacher-nav";
  nav.setAttribute("aria-label","Разделы кабинета учителя");
  const definitions=[
    {id:"students",label:"Ученики",title:"Мониторинг учеников",description:"Смотри, кто выполнил задания и каких результатов достиг.",match:["Результаты учеников"]},
    {id:"classes",label:"Мои ученики",title:"Классы и ученики",description:"Создавай классы, добавляй учеников и просматривай состав.",match:["Мои классы","Добавить ученика","Выбранный класс"]},
    {id:"assignments",label:"Задания",title:"Управление заданиями",description:"Создавай задания, выбирай тему и количество примеров, проверяй назначенные работы.",match:["Создать задание","Мои задания"]},
    {id:"security",label:"Безопасность аккаунта",title:"Безопасность аккаунта",description:"Управляй паролем и завершай сеанс работы.",match:[]}
  ];
  const panels={};
  definitions.forEach(function(def,index){
    const button=document.createElement("button");
    button.type="button";button.className="mt-teacher-tab";button.textContent=def.label;
    button.dataset.teacherTab=def.id;button.setAttribute("aria-selected",index===0?"true":"false");
    nav.appendChild(button);
    const panel=document.createElement("section");
    panel.className="mt-teacher-panel";panel.dataset.teacherPanel=def.id;panel.hidden=index!==0;
    panel.innerHTML='<h2 class="mt-teacher-panel-title">'+def.title+'</h2><p class="mt-teacher-panel-description">'+def.description+'</p><div class="mt-dash-grid"></div>';
    panels[def.id]=panel;shell.appendChild(panel);
  });
  cards.forEach(function(card){
    const headingNode=card.querySelector("h2");const heading=headingNode?headingNode.textContent.trim():"";
    const def=definitions.find(function(item){return item.match.includes(heading);});
    panels[(def||definitions[0]).id].querySelector(".mt-dash-grid").appendChild(card);
  });
  const securityGrid=panels.security.querySelector(".mt-dash-grid");
  if(mtTeacherSecurityNode)securityGrid.appendChild(mtTeacherSecurityNode);
  if(mtTeacherLogoutNode){
    const actions=document.createElement("section");
    actions.className="mt-dash-card";
    actions.innerHTML="<h2>Завершение работы</h2><p style='font-size:12px;color:#718096;margin:0 0 12px'>Выйди из аккаунта, если закончил работу на этом устройстве.</p>";
    actions.appendChild(mtTeacherLogoutNode);securityGrid.appendChild(actions);
  }
  shell.appendChild(nav);
  content.innerHTML="";
  content.appendChild(shell);
  nav.addEventListener("click",function(event){
    const button=event.target.closest("[data-teacher-tab]");
    if(!button)return;
    const selected=button.dataset.teacherTab;
    nav.querySelectorAll("[data-teacher-tab]").forEach(function(tab){tab.setAttribute("aria-selected",tab===button?"true":"false");});
    Object.keys(panels).forEach(function(id){panels[id].hidden=id!==selected;});
    mtDashMessage("");
  });
}
async function mtRenderTeacherDashboard() {
  mtDashMessage("");
  const content = document.getElementById("mt-dash-content");
  content.innerHTML = '<div class="mt-dash-grid"><section class="mt-dash-card"><h2>Мои классы</h2><form class="mt-dash-form" id="mt-class-form"><label>Название класса<input id="mt-class-name" maxlength="100" placeholder="Например, 5А" required></label><button class="mt-dash-btn primary" type="submit">Создать класс</button></form><div class="mt-dash-list" id="mt-class-list" style="margin-top:12px"></div></section><section class="mt-dash-card"><h2>Добавить ученика</h2><form class="mt-dash-form" id="mt-add-student-form"><label>Класс<select id="mt-add-class-select" required></select></label><label>Email ученика<input id="mt-student-email" type="email" placeholder="student@example.com" required></label><button class="mt-dash-btn primary" type="submit">Добавить в класс</button></form><p style="font-size:11px;color:#7a8998;margin-top:9px">Ученик должен самостоятельно зарегистрироваться в тренажёре. После регистрации добавь его в класс по адресу электронной почты.</p></section><section class="mt-dash-card"><h2>Создать задание</h2><form class="mt-dash-form" id="mt-assignment-form"><label>Класс<select id="mt-assignment-class" required></select></label><label>Название задания<input id="mt-assignment-title" maxlength="160" placeholder="Например, дроби: сложение" required></label><label>Тема задания<select id="mt-assignment-topic" required><optgroup label="Обычные вычисления"><option value="arithmetic|add">Сложение</option><option value="arithmetic|sub">Вычитание</option><option value="arithmetic|mul">Умножение</option><option value="arithmetic|div">Деление</option></optgroup><optgroup label="Вычисления с дробями"><option value="calc|addsub">Сложение и вычитание дробей</option><option value="calc|mixed">Смешанные числа</option><option value="calc|brackets">Выражения со скобками</option><option value="calc|worksheet">Примеры из учебника</option></optgroup><optgroup label="Работа с дробями"><option value="fractions|reduce">Сокращение дробей</option><option value="fractions|multiply">Умножение дробей</option><option value="fractions|target">Приведение к заданному знаменателю</option><option value="fractions|common">Общий знаменатель</option><option value="fractions|worksheet">Примеры из учебника</option></optgroup></select></label><label>Количество примеров<input id="mt-assignment-count" type="number" min="1" max="200" value="10" required></label><button class="mt-dash-btn primary" type="submit">Назначить классу</button></form></section><section class="mt-dash-card"><h2>Мои задания</h2><div id="mt-teacher-assignments" class="mt-dash-list"><div class="mt-dash-empty">Загрузка заданий...</div></div></section><section class="mt-dash-card"><h2>Выбранный класс</h2><div id="mt-class-details" class="mt-dash-empty">Выбери класс, чтобы посмотреть учеников.</div></section><section class="mt-dash-card mt-dash-wide"><h2>Результаты учеников</h2><div id="mt-teacher-results" class="mt-dash-empty">Загрузка результатов...</div></section></div>';
  mtBuildTeacherNavigation();
  const classes = await mtDb("/rest/v1/classes?select=id,name,created_at,invite_code&order=created_at.desc");
  const list = document.getElementById("mt-class-list");
  const selects = [document.getElementById("mt-add-class-select"),document.getElementById("mt-assignment-class")];
  if (!classes.length) list.innerHTML = '<div class="mt-dash-empty">Пока нет классов. Создай первый класс.</div>';
  else list.innerHTML = classes.map(function(c){return '<div class="mt-class-row"><button type="button" class="mt-dash-item mt-class-open" data-class-id="'+mtEsc(c.id)+'"><span><strong>'+mtEsc(c.name)+'</strong><small>Код для учеников: <b>'+mtEsc(c.invite_code)+'</b> · Открыть класс</small></span><span class="mt-dash-role">КЛАСС</span></button><button type="button" class="mt-class-delete" data-delete-class-id="'+mtEsc(c.id)+'" aria-label="Удалить класс '+mtEsc(c.name)+'" title="Удалить класс">Удалить</button></div>';}).join("");
  selects.forEach(function(sel){sel.innerHTML = classes.map(function(c){return '<option value="'+mtEsc(c.id)+'">'+mtEsc(c.name)+'</option>';}).join("") || '<option value="">Сначала создай класс</option>';});
  if (classes.length) {
    mtSelectedClassId = mtSelectedClassId && classes.some(function(c){return c.id===mtSelectedClassId;}) ? mtSelectedClassId : classes[0].id;
    document.getElementById("mt-add-class-select").value = mtSelectedClassId;
    document.getElementById("mt-assignment-class").value = mtSelectedClassId;
    await mtRenderTeacherClass(mtSelectedClassId);
  }
  list.querySelectorAll("[data-class-id]").forEach(function(btn){btn.addEventListener("click",async function(){mtSelectedClassId=btn.dataset.classId;document.getElementById("mt-add-class-select").value=mtSelectedClassId;document.getElementById("mt-assignment-class").value=mtSelectedClassId;await mtRenderTeacherClass(mtSelectedClassId);});});
  list.querySelectorAll("[data-delete-class-id]").forEach(function(btn){
    btn.addEventListener("click",async function(){
      const classId=btn.dataset.deleteClassId;
      const item=classes.find(function(c){return c.id===classId;});
      if(!item)return;
      const confirmed=window.confirm('Удалить класс «'+item.name+'»?\n\nБудут удалены участники класса, назначенные в нём задания и результаты по этим заданиям. Аккаунты учеников останутся. Это действие нельзя отменить.');
      if(!confirmed)return;
      btn.disabled=true;
      try{
        await mtDb("/rest/v1/classes?id=eq."+encodeURIComponent(classId),{method:"DELETE",headers:{"Prefer":"return=minimal"}});
        if(mtSelectedClassId===classId)mtSelectedClassId=null;
        await mtRenderTeacherDashboard();
        mtDashMessage("Класс «"+item.name+"» удалён. Аккаунты учеников сохранены.");
      }catch(err){
        btn.disabled=false;
        mtDashMessage("Не удалось удалить класс: "+err.message,true);
      }
    });
  });
  document.getElementById("mt-class-form").addEventListener("submit",async function(e){
    e.preventDefault(); mtDashMessage("");
    try {
      const name=document.getElementById("mt-class-name").value.trim();
      if(!name) throw new Error("Введи название класса.");
      const existingClasses=await mtDb("/rest/v1/classes?select=name&teacher_id=eq."+encodeURIComponent(mtCurrentUserData.user.id));
      const normalizedName=name.toLocaleLowerCase().trim();
      if(existingClasses.some(function(item){return String(item.name||"").trim().toLocaleLowerCase()===normalizedName;})){
        throw new Error("Класс с таким названием уже существует. Выбери другое название.");
      }
      await mtDb("/rest/v1/classes",{method:"POST",headers:{"Prefer":"return=representation"},body:{teacher_id:mtCurrentUserData.user.id,name:name}});
      mtSelectedClassId=null; await mtRenderTeacherDashboard(); mtDashMessage("Класс создан.");
    } catch(err){
      const message=String(err&&err.message||err);
      const duplicateName=message.toLowerCase().includes("classes_teacher_name_normalized_uidx")||message.toLowerCase().includes("duplicate key")||message.toLowerCase().includes("unique constraint");
      mtDashMessage(duplicateName?"Класс с таким названием уже существует. Выбери другое название.":message,true);
    }
  });
  document.getElementById("mt-add-student-form").addEventListener("submit",async function(e){
    e.preventDefault(); mtDashMessage("");
    try {
      const result=await mtDb("/rest/v1/rpc/teacher_add_student_to_class",{method:"POST",body:{p_class_id:document.getElementById("mt-add-class-select").value,p_email:document.getElementById("mt-student-email").value.trim()}});
      document.getElementById("mt-student-email").value="";
      await mtRenderTeacherClass(document.getElementById("mt-add-class-select").value);
      mtDashMessage("Ученик добавлен в класс.");
    } catch(err){mtDashMessage(err.message,true);}
  });
  document.getElementById("mt-assignment-form").addEventListener("submit",async function(e){
    e.preventDefault(); mtDashMessage("");
    try {
      const classId=document.getElementById("mt-assignment-class").value;
      const members=await mtDb("/rest/v1/class_members?class_id=eq."+encodeURIComponent(classId)+"&select=student_id");
      if(!members.length) throw new Error("В этом классе пока нет учеников.");
      const assignmentRows=await mtDb("/rest/v1/assignments",{method:"POST",headers:{"Prefer":"return=representation"},body:{class_id:classId,teacher_id:mtCurrentUserData.user.id,title:document.getElementById("mt-assignment-title").value.trim(),topic:document.getElementById("mt-assignment-topic").value.trim(),question_count:Number(document.getElementById("mt-assignment-count").value)}});
      const assignment=assignmentRows[0];
      await mtDb("/rest/v1/assignment_students",{method:"POST",headers:{"Prefer":"return=minimal"},body:members.map(function(m){return {assignment_id:assignment.id,student_id:m.student_id};})});
      document.getElementById("mt-assignment-title").value="";
      await mtRenderTeacherAssignments();
      mtDashMessage("Задание назначено "+members.length+" ученикам.");
    } catch(err){mtDashMessage(err.message,true);}
  });
  await mtRenderTeacherAssignments();
  await mtRenderTeacherResults();
  if(mtTeacherResultsRefreshTimer!==null)window.clearInterval(mtTeacherResultsRefreshTimer);
  mtTeacherResultsRefreshTimer=window.setInterval(function(){
    if(!mtDashboard.hidden&&document.visibilityState==="visible"&&mtCurrentUserData&&mtCurrentUserData.profile&&mtCurrentUserData.profile.role==="teacher"){
      mtRenderTeacherResults();
    }
  },8000);
}
async function mtRenderTeacherAssignments() {
  const box=document.getElementById("mt-teacher-assignments");
  if(!box) return;
  try {
    const rows=await mtDb("/rest/v1/assignments?select=id,class_id,title,topic,question_count,created_at&order=created_at.desc&limit=100");
    if(!rows.length){box.innerHTML='<div class="mt-dash-empty">Пока нет созданных заданий.</div>';return;}
    const classes=await mtDb("/rest/v1/classes?select=id,name");
    const classNames={};classes.forEach(function(c){classNames[c.id]=c.name;});
    box.innerHTML=rows.map(function(a){return '<div class="mt-dash-item"><span><strong>'+mtEsc(a.title||"Без названия")+'</strong><small>'+mtEsc(classNames[a.class_id]||"Класс")+' · '+mtEsc(({"arithmetic|add":"Обычные вычисления: сложение","arithmetic|sub":"Обычные вычисления: вычитание","arithmetic|mul":"Обычные вычисления: умножение","arithmetic|div":"Обычные вычисления: деление","calc|addsub":"Сложение и вычитание дробей","calc|mixed":"Смешанные числа","calc|brackets":"Выражения со скобками","calc|worksheet":"Примеры из учебника","fractions|reduce":"Сокращение дробей","fractions|multiply":"Умножение дробей","fractions|target":"Заданный знаменатель","fractions|common":"Общий знаменатель","fractions|worksheet":"Примеры из учебника","addsub":"Сложение и вычитание дробей","mixed":"Смешанные числа","brackets":"Выражения со скобками"})[a.topic]||a.topic||"Математика")+' · '+mtEsc(String(a.question_count))+' примеров</small></span><button type="button" class="mt-dash-btn danger" data-cancel-assignment="'+mtEsc(a.id)+'">Отменить</button></div>';}).join("");
    box.querySelectorAll("[data-cancel-assignment]").forEach(function(btn){btn.addEventListener("click",async function(){
      const id=btn.dataset.cancelAssignment;
      if(!confirm("Отменить это задание? Оно исчезнет у учеников, а результаты по нему будут удалены.")) return;
      btn.disabled=true;
      try {
        await mtDb("/rest/v1/assignments?id=eq."+encodeURIComponent(id),{method:"DELETE",headers:{"Prefer":"return=minimal"}});
        await mtRenderTeacherAssignments();
        await mtRenderTeacherResults();
        mtDashMessage("Задание отменено.");
      } catch(err){btn.disabled=false;mtDashMessage(err.message,true);}
    });});
  } catch(err){box.innerHTML='<div class="mt-dash-empty">'+mtEsc(err.message)+'</div>';}
}
async function mtRenderTeacherClass(classId) {
  const box=document.getElementById("mt-class-details");
  const members=await mtDb("/rest/v1/class_members?class_id=eq."+encodeURIComponent(classId)+"&select=student_id,joined_at");
  if(!members.length){box.innerHTML='<div class="mt-dash-empty">В этом классе пока нет учеников.</div>';return;}
  const ids=members.map(function(m){return m.student_id;});
  const profiles=await mtDb("/rest/v1/profiles?id=in.("+ids.join(",")+")&select=id,display_name");
  const names={};profiles.forEach(function(p){names[p.id]=p.display_name;});
  box.innerHTML='<div class="mt-dash-list">'+members.map(function(m){return '<div class="mt-dash-item"><span><strong>'+mtEsc(names[m.student_id]||"Ученик")+'</strong><small>'+mtEsc(m.student_id)+'</small></span><span class="mt-dash-role">УЧЕНИК</span></div>';}).join("")+'</div>';
}
async function mtRenderTeacherResults() {
  const box=document.getElementById("mt-teacher-results");
  try{
    const rows=await mtDb("/rest/v1/results?select=id,assignment_student_id,correct_count,total_count,duration_seconds,completed_at&order=completed_at.desc&limit=100");
    if(!rows.length){box.innerHTML='<div class="mt-dash-empty">Результатов пока нет. Они появятся после выполнения назначенных заданий.</div>';return;}
    const links=await mtDb("/rest/v1/assignment_students?select=id,assignment_id,student_id");
    const assignments=await mtDb("/rest/v1/assignments?select=id,title");
    const students=Array.from(new Set(links.map(function(x){return x.student_id;})));
    const profiles=students.length?await mtDb("/rest/v1/profiles?id=in.("+students.join(",")+")&select=id,display_name"):[];
    const byLink={};links.forEach(function(x){byLink[x.id]=x;});
    const byTask={};assignments.forEach(function(x){byTask[x.id]=x.title;});
    const byStudent={};profiles.forEach(function(x){byStudent[x.id]=x.display_name;});
    box.innerHTML='<table class="mt-dash-table"><thead><tr><th>Ученик</th><th>Задание</th><th>Результат</th><th>Время</th></tr></thead><tbody>'+rows.map(function(r){const l=byLink[r.assignment_student_id]||{};return '<tr><td>'+mtEsc(byStudent[l.student_id]||"Ученик")+'</td><td>'+mtEsc(byTask[l.assignment_id]||"Задание")+'</td><td>'+r.correct_count+' / '+r.total_count+'</td><td>'+r.duration_seconds+' сек.</td></tr>';}).join("")+'</tbody></table>';
  }catch(err){box.innerHTML='<div class="mt-dash-empty">Не удалось загрузить результаты: '+mtEsc(err.message)+'</div>';}
}
function mtStudentShowPanel(id){
  const home=document.getElementById("mt-student-home");
  const panels=document.querySelectorAll("[data-student-panel]");
  const nav=document.getElementById("mt-student-nav");
  if(!home||!nav)return;
  home.hidden=!!id;
  panels.forEach(function(panel){panel.hidden=panel.dataset.studentPanel!==id;});
  mtDashMessage("");
}
async function mtRenderStudentDashboard() {
  mtDashMessage("");
  const content=document.getElementById("mt-dash-content");
  const security=document.getElementById("mt-account-security");
  if(security)security.remove();
  content.innerHTML='<div id="mt-student-home"><p class="mt-student-welcome">Выбери нужный раздел.</p><div class="mt-student-nav" id="mt-student-nav" aria-label="Разделы кабинета ученика"><button type="button" class="mt-student-tile" data-student-practice><span class="mt-student-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg></span><strong>Тренажёр</strong><small>Решать примеры и тренироваться</small></button><button type="button" class="mt-student-tile" data-student-section="classes"><span class="mt-student-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7.5 12 3l8 4.5-8 4.5-8-4.5Z"/><path d="M4 12l8 4.5 8-4.5M4 16.5 12 21l8-4.5"/></svg></span><strong>Мой класс</strong><small>Вступить в класс по коду учителя</small></button><button type="button" class="mt-student-tile" data-student-section="assignments"><span class="mt-student-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 4h8M9 3h6v3H9z"/><rect x="5" y="5" width="14" height="16" rx="2"/><path d="m8 12 2.2 2.2L16 9"/></svg></span><strong>Мои задания</strong><small>Открыть задания от учителя</small></button><button type="button" class="mt-student-tile" data-student-section="results"><span class="mt-student-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="m7 15 4-4 3 2 5-6"/></svg></span><strong>Мои результаты</strong><small>Посмотреть историю решений</small></button><button type="button" class="mt-student-tile" data-student-section="security"><span class="mt-student-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span><strong>Безопасность</strong><small>Пароль и настройки аккаунта</small></button></div></div><section class="mt-student-panel" data-student-panel="classes" hidden><button type="button" class="mt-student-back" data-student-back>← Все разделы</button><h2 class="mt-teacher-panel-title">Мой класс</h2><p class="mt-teacher-panel-description">Введи код, который выдал учитель, чтобы присоединиться к классу.</p><section class="mt-dash-card"><h2>Вступить в класс</h2><form class="mt-dash-form" id="mt-join-class-form"><label>Код класса от учителя<input id="mt-join-class-code" maxlength="12" placeholder="Например, A1B2C3D4" required></label><button class="mt-dash-btn primary" type="submit">Присоединиться</button></form></section></section><section class="mt-student-panel" data-student-panel="assignments" hidden><button type="button" class="mt-student-back" data-student-back>← Все разделы</button><h2 class="mt-teacher-panel-title">Мои задания</h2><p class="mt-teacher-panel-description">Здесь собраны работы, которые назначил учитель.</p><div id="mt-student-tasks" class="mt-dash-empty">Загрузка заданий...</div></section><section class="mt-student-panel" data-student-panel="results" hidden><button type="button" class="mt-student-back" data-student-back>← Все разделы</button><h2 class="mt-teacher-panel-title">Мои результаты</h2><p class="mt-teacher-panel-description">История выполненных упражнений и назначенных работ.</p><div id="mt-student-results" class="mt-dash-empty">Загрузка результатов...</div></section><section class="mt-student-panel" data-student-panel="security" hidden><button type="button" class="mt-student-back" data-student-back>← Все разделы</button><h2 class="mt-teacher-panel-title">Безопасность аккаунта</h2><p class="mt-teacher-panel-description">Измени пароль или удали аккаунт вместе с учебными данными.</p></section>';
  const securityPanel=content.querySelector('[data-student-panel="security"]');
  if(security&&securityPanel)securityPanel.appendChild(security);
  content.querySelectorAll("[data-student-section]").forEach(function(button){
    button.addEventListener("click",function(){mtStudentShowPanel(button.dataset.studentSection);});
  });
  content.querySelectorAll("[data-student-back]").forEach(function(button){
    button.addEventListener("click",function(){mtStudentShowPanel(null);});
  });
  content.querySelector("[data-student-practice]").addEventListener("click",mtOpenFreePractice);
  document.getElementById("mt-join-class-form").addEventListener("submit",async function(e){
    e.preventDefault();
    const button=this.querySelector("button");button.disabled=true;
    try{
      const code=document.getElementById("mt-join-class-code").value.trim().toUpperCase();
      const joined=await mtDb("/rest/v1/rpc/student_join_class",{method:"POST",body:{p_invite_code:code}});
      document.getElementById("mt-join-class-code").value="";
      mtDashMessage("Ты присоединился к классу: "+((joined[0]&&joined[0].class_name)||"готово")+".");
    }catch(err){mtDashMessage(err.message,true);}
    finally{button.disabled=false;}
  });
  try{
    const links=await mtDb("/rest/v1/assignment_students?student_id=eq."+encodeURIComponent(mtCurrentUserData.user.id)+"&select=id,assignment_id,status,assigned_at&order=assigned_at.desc");
    const ids=Array.from(new Set(links.map(function(x){return x.assignment_id;})));
    const tasks=ids.length?await mtDb("/rest/v1/assignments?id=in.("+ids.join(",")+")&select=id,title,topic,question_count,due_at"):[];
    const byId={};tasks.forEach(function(t){byId[t.id]=t;});
    const taskBox=document.getElementById("mt-student-tasks");
    if(!links.length)taskBox.innerHTML='<div class="mt-dash-empty">Учитель пока не назначил заданий.</div>';
    else taskBox.innerHTML='<div class="mt-dash-list">'+links.map(function(l){const t=byId[l.assignment_id]||{};return '<div class="mt-dash-item"><span><strong>'+mtEsc(t.title||"Задание")+'</strong><small>'+mtEsc(({"arithmetic|add":"Обычные вычисления: сложение","arithmetic|sub":"Обычные вычисления: вычитание","arithmetic|mul":"Обычные вычисления: умножение","arithmetic|div":"Обычные вычисления: деление","calc|addsub":"Сложение и вычитание дробей","calc|mixed":"Смешанные числа","calc|brackets":"Выражения со скобками","calc|worksheet":"Примеры из учебника","fractions|reduce":"Сокращение дробей","fractions|multiply":"Умножение дробей","fractions|target":"Заданный знаменатель","fractions|common":"Общий знаменатель","fractions|worksheet":"Примеры из учебника","addsub":"Сложение и вычитание дробей","mixed":"Смешанные числа","brackets":"Выражения со скобками"})[t.topic]||t.topic||"Математика")+' · '+(t.question_count||10)+' примеров</small></span><button type="button" class="mt-dash-btn primary" data-start-assignment="'+mtEsc(l.id)+'">Начать</button></div>';}).join("")+'</div>';
    taskBox.querySelectorAll("[data-start-assignment]").forEach(function(btn){btn.addEventListener("click",async function(){
      const assignmentStudentId=btn.dataset.startAssignment;
      const link=links.find(function(x){return x.id===assignmentStudentId;});const task=link&&byId[link.assignment_id];
      if(!task){mtDashMessage("Не удалось найти назначенное задание. Обнови кабинет.",true);return;}
      const chosen=String(task.topic||"").split("|");const assignedMode=chosen.length>1?chosen[0]:"";const assignedTopic=chosen.length>1?chosen[1]:"";
      const allowedTopics=["arithmetic|add","arithmetic|sub","arithmetic|mul","arithmetic|div","calc|addsub","calc|mixed","calc|brackets","calc|worksheet","fractions|reduce","fractions|multiply","fractions|target","fractions|common","fractions|worksheet"];
      if(!allowedTopics.includes(String(task.topic||""))){mtDashMessage("У задания указана неизвестная тема. Попроси учителя пересоздать задание.",true);return;}
      mtActiveAssignmentStudentId=assignmentStudentId;mtAssignmentSubmissionState="idle";window.mtAssignmentMode=true;window.mtAssignmentCompleted=false;window.mtAssignmentFinishTriggered=false;
      try{await mtDb("/rest/v1/assignment_students?id=eq."+encodeURIComponent(mtActiveAssignmentStudentId),{method:"PATCH",headers:{"Prefer":"return=minimal"},body:{status:"started"}});}
      catch(err){mtActiveAssignmentStudentId=null;window.mtAssignmentMode=false;mtDashMessage(err.message,true);return;}
      maxTasks=Math.max(1,Number(task.question_count)||10);const countSelect=document.getElementById("total-tasks-select");
      if(!Array.from(countSelect.options).some(function(o){return Number(o.value)===maxTasks;})){const opt=document.createElement("option");opt.value=String(maxTasks);opt.textContent=String(maxTasks);countSelect.appendChild(opt);}
      countSelect.value=String(maxTasks);countSelect.disabled=true;
      window.mtSeedAssignmentRandom(task.id);
      document.getElementById("mode-select").value=assignedMode;document.getElementById("mode-select").disabled=true;fractionMode=assignedMode;fractionSetTopicOptions();
      if(assignedMode==="arithmetic")currentOperation=assignedTopic;
      document.getElementById("topic-select").value=assignedTopic;document.getElementById("topic-select").disabled=true;fractionTopic=assignedTopic;document.getElementById("new-example-btn").hidden=true;
      mtDashboard.hidden=true;mtApp.style.display="block";
      restartSession();
      window.scrollTo(0,0);
    });});
    const results=await mtDb("/rest/v1/results?select=correct_count,total_count,duration_seconds,completed_at&order=completed_at.desc&limit=30");
    const resultBox=document.getElementById("mt-student-results");
    resultBox.innerHTML=results.length?'<table class="mt-dash-table"><thead><tr><th>Результат</th><th>Время</th><th>Дата</th></tr></thead><tbody>'+results.map(function(r){return '<tr><td>'+r.correct_count+' / '+r.total_count+'</td><td>'+r.duration_seconds+' сек.</td><td>'+new Date(r.completed_at).toLocaleDateString("ru-RU")+'</td></tr>';}).join("")+'</tbody></table>':'<div class="mt-dash-empty">Здесь появятся результаты после выполнения заданий.</div>';
  }catch(err){mtDashMessage("Не удалось загрузить кабинет: "+err.message,true);}
}
window.mtReturnToDashboard=function(){window.mtAssignmentMode=false;window.mtAssignmentCompleted=false;window.mtAssignmentFinishTriggered=false;mtActiveAssignmentStudentId=null;mtAssignmentSubmissionState="idle";document.getElementById("finish-modal").style.display="none";document.getElementById("total-tasks-select").disabled=false;document.getElementById("mode-select").disabled=false;document.getElementById("topic-select").disabled=false;document.getElementById("new-example-btn").hidden=false;mtApp.style.display="none";mtDashboard.hidden=false;mtRenderStudentDashboard().catch(function(err){mtDashMessage("Не удалось обновить кабинет: "+err.message,true);});window.scrollTo(0,0);};
window.mtSubmitAssignmentResult=async function(d){
  const modalNote=document.querySelector("#finish-modal .modal-meta");
  const finishButton=document.getElementById("finish-action");
  if(mtAssignmentSubmissionState==="saving"||mtAssignmentSubmissionState==="saved")return;
  const assignmentStudentId=mtActiveAssignmentStudentId;
  if(!assignmentStudentId||!mtCurrentSession||!(mtCurrentUserData&&mtCurrentUserData.user&&mtCurrentUserData.user.id)){
    mtAssignmentSubmissionState="error";
    if(modalNote)modalNote.textContent="Не удалось определить назначенное задание или активную сессию. Вернись в кабинет и открой задание заново.";
    if(finishButton){finishButton.disabled=false;finishButton.textContent="Вернуться в кабинет";finishButton.onclick=window.mtReturnToDashboard;}
    console.error("[assignment-submit] missing context",{hasAssignmentId:!!assignmentStudentId,hasSession:!!mtCurrentSession});
    return;
  }
  const payload={
    assignment_student_id:assignmentStudentId,
    correct_count:Math.max(0,Math.min(Number((d&&d.correctCount))||0,Number((d&&d.totalCount))||1)),
    total_count:Math.max(1,Number((d&&d.totalCount))||1),
    duration_seconds:Math.max(0,Number((d&&d.durationSeconds))||0)
  };
  mtAssignmentSubmissionState="saving";
  if(modalNote)modalNote.textContent="Отправляем результат в базу данных...";
  if(finishButton){finishButton.disabled=true;finishButton.textContent="Отправляем результат...";}
  console.info("[assignment-submit] started",{assignmentStudentId,payload});
  try{
    const confirmation=await mtDb("/rest/v1/rpc/submit_assignment_result",{
      method:"POST",
      body:{
        p_assignment_student_id:assignmentStudentId,
        p_correct_count:payload.correct_count,
        p_total_count:payload.total_count,
        p_duration_seconds:payload.duration_seconds
      }
    });
    if(!confirmation||confirmation.success!==true||confirmation.assignment_student_id!==assignmentStudentId||confirmation.status!=="completed"){
      throw new Error("База данных не подтвердила сохранение результата.");
    }
    mtAssignmentSubmissionState="saved";
    window.mtAssignmentCompleted=true;
    if(modalNote)modalNote.textContent="Результат подтверждён базой данных и отправлен учителю.";
    if(finishButton){finishButton.disabled=false;finishButton.textContent="Вернуться в кабинет";finishButton.onclick=window.mtReturnToDashboard;}
    mtDashMessage("Результат отправлен учителю.",false);
    if(mtActiveAssignmentStudentId===assignmentStudentId)mtActiveAssignmentStudentId=null;
    console.info("[assignment-submit] completed",{assignmentStudentId});
  }catch(err){
    mtAssignmentSubmissionState="error";
    const message=(err&&err.message)||String(err);
    const networkFailure=!navigator.onLine||/failed to fetch|networkerror|network request failed|load failed|timeout|jwt expired|401|502|503|504/i.test(message);
    const userMessage=networkFailure
      ?"Сбой сети или соединения с сервером. Результат не подтверждён и не сохранён локально. Проверь интернет, затем нажми «Повторить отправку»."
      :"Не удалось подтвердить отправку результата: "+message+" Результат не сохранён локально. Нажми «Повторить отправку» после проверки соединения.";
    console.error("[assignment-submit] failed",{assignmentStudentId,error:message});
    if(modalNote)modalNote.textContent=userMessage;
    if(finishButton){finishButton.disabled=false;finishButton.textContent="Повторить отправку";finishButton.onclick=function(){mtAssignmentSubmissionState="idle";window.mtSubmitAssignmentResult(d);};}
    mtDashMessage(userMessage,true);
  }
};


const mtForm = document.getElementById("mt-auth-form");
const mtMessage = document.getElementById("mt-auth-message");
const mtSubmit = document.getElementById("mt-auth-submit");
const mtApp = document.querySelector(".app-container");

function mtSetMessage(message, isError = true) {
  mtMessage.textContent = message;
  mtMessage.style.color = isError ? "#b64b4b" : "#34785c";
}
function mtGetSession() {
  try { return JSON.parse(localStorage.getItem(MT_SESSION_KEY) || "null"); }
  catch { return null; }
}
function mtSaveSession(session) {
  if (session && session.access_token && session.refresh_token) localStorage.setItem(MT_SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(MT_SESSION_KEY);
}
async function mtRequest(path, options = {}, token = null) {
  const headers = {
    "apikey": MT_SUPABASE_KEY,
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(MT_SUPABASE_URL + path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const serverMessage = [data.msg,data.message,data.error_description,data.error,data.details,data.hint].filter(Boolean).join(" ");
    if (serverMessage.includes("classes_teacher_name_normalized_uidx") || serverMessage.toLowerCase().includes("duplicate key") || serverMessage.toLowerCase().includes("unique constraint")) {
      throw new Error("Класс с таким названием уже существует. Выбери другое название.");
    }
    const requestError = new Error(data.msg || data.message || data.error_description || data.error || "Ошибка запроса (" + response.status + ")");
    requestError.status = response.status;
    requestError.details = data;
    throw requestError;
  }
  return data;
}
async function mtRefreshSession(session) {
  if ((!session||!session.refresh_token)) return null;
  const fresh = await mtRequest("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    body: JSON.stringify({ refresh_token: session.refresh_token })
  });
  mtSaveSession(fresh);
  return fresh;
}
async function mtLoadProfile(session) {
  const user = session.user;
  if ((!user||!user.id)) throw new Error("Supabase не вернул данные пользователя.");
  const rows = await mtRequest("/rest/v1/profiles?id=eq." + encodeURIComponent(user.id) + "&select=id,role,display_name,must_change_password", {}, session.access_token);
  if (!Array.isArray(rows) || !rows.length) throw new Error("Профиль не найден. Обратись к учителю или администратору.");
  const profile = rows[0];
  if (!["teacher", "student"].includes(profile.role)) throw new Error("Для аккаунта не назначена допустимая роль.");
  return { user, profile };
}
async function mtShowApp(session) {
  const data = await mtLoadProfile(session);
  mtCurrentSession = session;
  mtCurrentUserData = data;
  mtScreen.hidden = true;
  mtApp.style.visibility = "visible";
  mtApp.style.display = "none";
  mtDashboard.hidden = false;
  const passwordGate = document.getElementById("mt-password-required");
  const dashHead = document.querySelector(".mt-dash-head");
  const dashContent = document.getElementById("mt-dash-content");
  const dashMessage = document.getElementById("mt-dash-message");
  const accountSecurity = document.getElementById("mt-account-security");
  passwordGate.hidden = !data.profile.must_change_password;
  dashHead.hidden = !!data.profile.must_change_password;
  dashContent.hidden = !!data.profile.must_change_password;
  dashMessage.hidden = !!data.profile.must_change_password;
  accountSecurity.hidden = !!data.profile.must_change_password;
  document.getElementById("mt-password-logout").onclick=mtLogout;
  if (data.profile.must_change_password) {
    document.getElementById("mt-first-password-form").onsubmit = mtHandleFirstPasswordChange;
    return;
  }
  document.getElementById("mt-change-password-form").onsubmit = mtHandlePasswordChange;
  document.getElementById("mt-dash-title").textContent = data.profile.role === "teacher" ? "Кабинет учителя" : "Кабинет ученика";
  document.getElementById("mt-dash-subtitle").textContent = (data.profile.display_name || data.user.email || "Пользователь") + " · " + (data.profile.role === "teacher" ? "Учитель" : "Ученик");
  document.getElementById("mt-dash-logout").onclick = mtLogout;
  document.getElementById("mt-delete-account-form").onsubmit = mtDeleteOwnAccount;
  const practice = document.getElementById("mt-dash-practice");
  practice.hidden = data.profile.role !== "student";
  practice.onclick = mtOpenFreePractice;
  let bar = document.getElementById("mt-auth-user");
  if (!bar) { bar = document.createElement("div"); bar.id = "mt-auth-user"; mtApp.prepend(bar); }
  bar.style.display = "flex";
  bar.innerHTML = "";
  const userLabel = document.createElement("span");
  userLabel.textContent = (data.profile.display_name || data.user.email || "Пользователь") + " · " + (data.profile.role === "teacher" ? "Учитель" : "Ученик");
  const cabinetButton = document.createElement("button");
  cabinetButton.type = "button"; cabinetButton.textContent = "Кабинет";
  cabinetButton.addEventListener("click", function(){ if(window.mtAssignmentMode&&!window.mtAssignmentCompleted){mtDashMessage("Сначала заверши назначенное задание и дождись подтверждения отправки результата.",true);return;} mtApp.style.display = "none"; mtDashboard.hidden = false; window.scrollTo(0,0); });
  const logoutButton = document.createElement("button");
  logoutButton.type = "button"; logoutButton.textContent = "Выйти из аккаунта"; logoutButton.addEventListener("click", mtLogout);
  bar.append(userLabel, cabinetButton, logoutButton);
  if (data.profile.role === "teacher") await mtRenderTeacherDashboard();
  else await mtRenderStudentDashboard();
  
  if (data.profile.must_change_password) mtDashMessage("Для этого аккаунта требуется сменить временный пароль.", true);
}
async function mtUpdateAuthPassword(newPassword) {
  await mtRequest("/auth/v1/user", { method:"PUT", body:JSON.stringify({password:newPassword}) }, mtCurrentSession.access_token);
  await mtDb("/rest/v1/rpc/complete_own_password_change", {method:"POST",body:{}});
  const refreshed = await mtRefreshSession(mtCurrentSession);
  if (refreshed) mtCurrentSession = refreshed;
}
async function mtHandleFirstPasswordChange(event) {
  event.preventDefault();
  const a=document.getElementById("mt-first-password").value;
  const b=document.getElementById("mt-first-password-repeat").value;
  const msg=document.getElementById("mt-first-password-message");
  if(a.length<8){msg.textContent="Пароль должен содержать минимум 8 символов.";return;}
  if(a!==b){msg.textContent="Пароли не совпадают.";return;}
  const btn=this.querySelector("button[type=submit]");btn.disabled=true;msg.textContent="Сохраняем...";
  try {
    await mtUpdateAuthPassword(a);
    const fresh=await mtLoadProfile(mtCurrentSession);
    mtCurrentUserData=fresh;
    await mtShowApp(mtCurrentSession);
  } catch(err){msg.textContent="Не удалось изменить пароль: "+err.message;}
  finally{btn.disabled=false;}
}
async function mtHandlePasswordChange(event) {
  event.preventDefault();
  const current=document.getElementById("mt-current-password").value;
  const a=document.getElementById("mt-new-password").value;
  const b=document.getElementById("mt-new-password-repeat").value;
  if(a.length<8){mtDashMessage("Новый пароль должен содержать минимум 8 символов.",true);return;}
  if(a!==b){mtDashMessage("Новые пароли не совпадают.",true);return;}
  if(a===current){mtDashMessage("Новый пароль должен отличаться от текущего.",true);return;}
  const btn=this.querySelector("button[type=submit]");btn.disabled=true;
  try {
    const verified=await mtLogin(mtCurrentUserData.user.email,current);
    if(!verified.access_token)throw new Error("Не удалось подтвердить текущий пароль.");
    mtCurrentSession=verified;mtSaveSession(verified);
    await mtUpdateAuthPassword(a);
    this.reset();
    mtDashMessage("Пароль успешно изменён. Старый пароль больше не действует.",false);
  } catch(err){mtDashMessage("Не удалось изменить пароль: "+err.message,true);}
  finally{btn.disabled=false;}
}
document.addEventListener("click",function(event){
  const button=event.target.closest("[data-toggle-password]");
  if(!button)return;
  const input=document.getElementById(button.dataset.togglePassword);
  if(!input)return;
  input.type=input.type==="password"?"text":"password";
  button.textContent=input.type==="password"?"Показать":"Скрыть";
});

function mtShowNotice(message) {
  const node = document.createElement("p");
  node.textContent = message;
  node.style.cssText = "margin:0 0 12px;padding:10px 12px;background:#fff7e8;border:1px solid #f0dfbd;border-radius:8px;color:#805b20;font-size:12px;line-height:1.5";
  mtApp.prepend(node);
}
async function mtDeleteOwnAccount(event) {
  event.preventDefault();
  const message=document.getElementById("mt-delete-account-message");
  const button=this.querySelector('button[type="submit"]');
  const password=document.getElementById("mt-delete-account-password").value;
  if(!password){message.textContent="Введи текущий пароль.";return;}
  if(!window.confirm("Удалить аккаунт навсегда? Все связанные классы, задания и результаты также будут удалены. Это действие нельзя отменить."))return;
  button.disabled=true;message.textContent="Удаляем аккаунт и связанные данные...";
  try{
    const email=(mtCurrentUserData&&mtCurrentUserData.user&&mtCurrentUserData.user.email);
    if(!email)throw new Error("Не удалось определить почту аккаунта.");
    const verified=await mtLogin(email,password);
    const response=await fetch(MT_SUPABASE_URL+"/functions/v1/delete-own-account",{
      method:"POST",
      headers:{"apikey":MT_SUPABASE_KEY,"Authorization":"Bearer "+verified.access_token,"Content-Type":"application/json"}
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||data.message||"Не удалось удалить аккаунт.");
    mtSaveSession(null);
    localStorage.removeItem(MT_SESSION_KEY);
    message.textContent="Аккаунт и связанные данные удалены.";
    window.location.reload();
  }catch(error){
    message.textContent="Не удалось удалить аккаунт: "+error.message;
    button.disabled=false;
  }
}
async function mtLogout() {
  if(mtTeacherResultsRefreshTimer!==null){window.clearInterval(mtTeacherResultsRefreshTimer);mtTeacherResultsRefreshTimer=null;}
  const session = mtGetSession();
  try {
    if (session && session.access_token) await mtRequest("/auth/v1/logout", { method: "POST" }, session.access_token);
  } catch (error) { console.warn("Sign-out request:", error.message); }
  mtSaveSession(null);
  location.reload();
}
async function mtLogin(email, password) {
  return mtRequest("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
}
let mtAuthMode = "login";
const mtAuthToggle = document.getElementById("mt-auth-toggle");
function mtUpdateAuthForm(){
  const registering=mtAuthMode==="register";
  document.getElementById("mt-auth-title").textContent=registering?"Регистрация":"Вход в тренажёр";
  document.getElementById("mt-auth-desc").textContent=registering?"Создай ученический аккаунт. После регистрации можно будет вступить в класс по коду учителя.":"Войди в свой аккаунт ученика или учителя, чтобы продолжить работу.";
  document.getElementById("mt-auth-name-wrap").hidden=!registering;
  document.getElementById("mt-auth-password").autocomplete=registering?"new-password":"current-password";
  document.getElementById("mt-auth-password").minLength=registering?8:1;
  const agreement=document.getElementById("mt-auth-agreement");
  agreement.required=registering;
  document.getElementById("mt-auth-agreement-wrap").hidden=!registering;
  if(!registering)agreement.checked=false;
  mtSubmit.textContent=registering?"Зарегистрировать ученика":"Войти";
  mtAuthToggle.textContent=registering?"У меня уже есть аккаунт":"Создать аккаунт";
  mtSetMessage("");
}
mtAuthToggle.addEventListener("click",function(){mtAuthMode=mtAuthMode==="login"?"register":"login";mtUpdateAuthForm();});
mtForm.addEventListener("submit", async event => {
  event.preventDefault();
  mtSubmit.disabled = true;
  mtSubmit.textContent = mtAuthMode==="register"?"Создаём аккаунт...":"Входим...";
  mtSetMessage("");
  try {
    const email=document.getElementById("mt-auth-email").value.trim().toLowerCase();
    const password=document.getElementById("mt-auth-password").value;
    if(mtAuthMode==="register"&&!document.getElementById("mt-auth-agreement").checked)throw new Error("Для регистрации нужно принять Пользовательское соглашение.");
    if(mtAuthMode==="register"){
      const metadata={
        display_name:document.getElementById("mt-auth-name").value.trim(),
        account_type:"student"
      };
      if(!metadata.display_name)throw new Error("Введи своё имя.");
      const result=await mtRequest("/auth/v1/signup",{method:"POST",body:JSON.stringify({email,password,data:metadata})});
      const session=result.session||(result.access_token?result:null);
      if(!session||!session.access_token){
        mtSetMessage("Аккаунт создан. Проверь электронную почту и подтверди адрес, затем войди в тренажёр.",false);
        return;
      }
      mtSaveSession(session);
      await mtShowApp(session);
      mtDashMessage("Аккаунт создан. Добро пожаловать в тренажёр.",false);
    }else{
      const session=await mtLogin(email,password);
      mtSaveSession(session);
      await mtShowApp(session);
    }
  } catch (error) {
    mtSaveSession(null);
    const raw=String(error.message||"");
    const friendly=/user already registered|already been registered/i.test(raw)
      ?"Этот адрес уже зарегистрирован. Попробуй войти в существующий аккаунт."
      :(raw || (mtAuthMode==="register"?"Не удалось зарегистрироваться.":"Не удалось войти."));
    mtSetMessage(friendly);
  } finally {
    mtSubmit.disabled = false;
    mtSubmit.textContent = mtAuthMode==="register"?"Зарегистрировать ученика":"Войти";
  }
});
(async function mtInitAuth() {
  mtApp.style.visibility = "hidden";
  const session = mtGetSession();
  if (!session) return;
  try {
    let current = session;
    const expiresAt = Number(current.expires_at || 0);
    if (!current.access_token || expiresAt * 1000 < Date.now() + 60000) current = await mtRefreshSession(current);
    if (!current) throw new Error("Сессия истекла. Войди снова.");
    await mtShowApp(current);
  } catch (error) {
    mtSaveSession(null);
    const authError = String((error&&error.message) || "");
    const invalidRefresh = /invalid refresh token|refresh token not found|refresh_token_not_found/i.test(authError);
    mtSetMessage(invalidRefresh
      ? "Сессия устарела или уже завершилась. Войди в аккаунт ещё раз."
      : (authError || "Сессия завершилась. Войди снова."));
  }
})();
