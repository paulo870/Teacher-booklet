/* Academia Poliglota Teachers Academy
   Works in local preview mode without Supabase.
   For shared accounts and cross-device progress, configure Supabase in this file
   and run sql/setup.sql. */
const SUPABASE_URL = "https://dnholdaihscbzumjdyuv.supabase.co/rest/v1/"; // e.g. https://YOUR_PROJECT.supabase.co
const SUPABASE_ANON_KEY = "sb_publishable_W9iO5HPlFCAwjnkQPLZC7A_Qw69pROq"; // Supabase anon/public key only. NEVER put service_role here.
const CONTENT = window.ACADEMY_CONTENT;
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
let supabase = null, session = null, profile = null, currentModule = 0, currentLesson = 0, handbookIndex = 0, activeFilter = "all";
let progress = JSON.parse(localStorage.getItem("ap_teacher_progress") || "{}");
let checklist = JSON.parse(localStorage.getItem("ap_teacher_checklist") || "{}");
let videoProgress = JSON.parse(localStorage.getItem("ap_teacher_video_progress") || "{}");
let authMode = "login", currentLanguage = localStorage.getItem("ap_academy_language") || "en", activeExam = null;
const lessonKey = (m,l) => `${m}-${l}`;
const allLessons = CONTENT.modules.flatMap((m,mi)=>m.lessons.map((l,li)=>({m:mi,l:li,...l,module:m.title})));
function toast(message,error=false){const el=document.createElement("div");el.className="toast"+(error?" error":"");el.textContent=message;$("#toast-region").append(el);setTimeout(()=>el.remove(),3500)}
function completedCount(){return Object.values(progress).filter(x=>x===true).length}
function totalLessons(){return CONTENT.modules.reduce((n,m)=>n+m.lessons.length,0)}
function moduleStatus(mi){const done=CONTENT.modules[mi].lessons.filter((_,li)=>progress[lessonKey(mi,li)]).length;return done===0?"not-started":done===CONTENT.modules[mi].lessons.length?"completed":"in-progress"}
function modulePercent(mi){return Math.round(CONTENT.modules[mi].lessons.filter((_,li)=>progress[lessonKey(mi,li)]).length/CONTENT.modules[mi].lessons.length*100)}
function saveProgress(){localStorage.setItem("ap_teacher_progress",JSON.stringify(progress));renderDashboard();if(supabase&&session)syncProgress()}
function saveChecklist(){localStorage.setItem("ap_teacher_checklist",JSON.stringify(checklist));renderChecklist()}
async function init(){
  if(SUPABASE_URL&&SUPABASE_ANON_KEY&&window.supabase){supabase=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);const {data}=await supabase.auth.getSession();session=data.session;if(session){if(await loadProfile())showApp();else showAuth()}else showAuth();supabase.auth.onAuthStateChange(async(_event,s)=>{session=s;if(s){if(await loadProfile())showApp();else showAuth()}else showAuth()})}
  else{$("#demo-note").classList.remove("hidden");showAuth()}
  bindGlobal();
  const languageSelect=$("#language-select"); if(languageSelect){languageSelect.value=currentLanguage;languageSelect.addEventListener("change",()=>{currentLanguage=languageSelect.value;localStorage.setItem("ap_academy_language",currentLanguage);applyLanguage();renderHandbook();});}
  applyLanguage();
}
function showAuth(){$("#auth-screen").classList.remove("hidden");$("#app").classList.add("hidden")}
function showApp(){
  $("#auth-screen").classList.add("hidden");$("#app").classList.remove("hidden");
  const name=profile?.full_name||session?.user?.user_metadata?.full_name||localStorage.getItem("ap_preview_name")||"Teacher";
  $("#user-name").textContent=name;$("#user-avatar").textContent=name.trim()[0]?.toUpperCase()||"T";$("#welcome-title").textContent=`Welcome${name==="Teacher"?"":", "+name.split(" ")[0]}`;
  const role=profile?.role||"teacher";$("#user-role").textContent=role==="academic_coordinator"?"ACADEMIC COORDINATOR":role.toUpperCase();if(role==="academic_coordinator")$$(".admin-only").forEach(x=>x.classList.remove("hidden"));
  renderDashboard();renderModules();renderChecklist();renderHandbook();renderResources();renderFaq();refreshAssessmentStatus();
}
async function loadProfile(){
  if(!supabase||!session)return;
  const {data,error}=await supabase.from("teacher_profiles").select("*").eq("id",session.user.id).maybeSingle();
  if(error||!data){profile=null;toast("Your account profile is not ready. Contact the Academic Coordinator.",true);await supabase.auth.signOut();return false;}
  profile=data;
  const {data:rows}=await supabase.from("teacher_lesson_progress").select("module_index,lesson_index,completed").eq("teacher_id",session.user.id);
  if(rows){progress={};rows.forEach(r=>{if(r.completed)progress[lessonKey(r.module_index,r.lesson_index)]=true});localStorage.setItem("ap_teacher_progress",JSON.stringify(progress))}
  const {data:videos}=await supabase.from("teacher_video_progress").select("video_key,watched").eq("teacher_id",session.user.id);
  if(videos){videoProgress={};videos.forEach(v=>{if(v.watched)videoProgress[v.video_key]=true});localStorage.setItem("ap_teacher_video_progress",JSON.stringify(videoProgress))}
  return true;
}
async function syncProgress(){if(!supabase||!session)return;const rows=Object.entries(progress).filter(([,v])=>v).map(([k])=>{const [m,l]=k.split("-").map(Number);return{teacher_id:session.user.id,module_index:m,lesson_index:l,completed:true,completed_at:new Date().toISOString()}});if(rows.length)await supabase.from("teacher_lesson_progress").upsert(rows,{onConflict:"teacher_id,module_index,lesson_index"})}
function bindGlobal(){
  $("#auth-form").addEventListener("submit",handleAuth);
  $("#signout-btn").addEventListener("click",async()=>{if(supabase&&session)await supabase.auth.signOut();else{localStorage.removeItem("ap_preview_name");showAuth()}});
  $("#main-nav").addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(b)navigate(b.dataset.view)});
  $$("[data-goto]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.goto)));
  $("#continue-learning").addEventListener("click",()=>{const next=allLessons.find(x=>!progress[lessonKey(x.m,x.l)])||allLessons[0];openLesson(next.m,next.l)});
  $("#mobile-menu").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
  $("#search-open").addEventListener("click",openSearch);
  $("#global-search").addEventListener("input",e=>renderSearchResults(e.target.value));
  $$("[data-close]").forEach(b=>b.addEventListener("click",()=>$("#"+b.dataset.close+"-modal").classList.add("hidden")));
  $("#admin-refresh").addEventListener("click",loadAdmin);
  $("#glossary-search").addEventListener("input",e=>renderFaq(e.target.value));
}
async function handleAuth(e){e.preventDefault();const email=$("#auth-email").value.trim(),password=$("#auth-password").value;if(supabase){const result=await supabase.auth.signInWithPassword({email,password});if(result.error){toast(result.error.message,true);return}toast("Welcome to the Teachers Academy.");}else{const display=email.split("@")[0].replace(/[._-]/g," ");localStorage.setItem("ap_preview_name",display);showApp();toast("Preview session started. This is not an official training record.")}}
function navigate(view){$$(".view").forEach(v=>v.classList.remove("active"));const target=$("#view-"+view);if(!target)return;target.classList.add("active");$$(".nav-item[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));$("#crumb-current").textContent=view.replace("-"," ").toUpperCase();$("#sidebar").classList.remove("open");window.scrollTo({top:0,behavior:"smooth"});if(view==="admin")loadAdmin()}
function renderDashboard(){
  const done=completedCount(),total=totalLessons(),pct=Math.round(done/total*100),modulesDone=CONTENT.modules.filter((_,i)=>moduleStatus(i)==="completed").length;
  $("#overall-percent").textContent=pct+"%";$("#progress-ring").style.setProperty("--progress",pct+"%");$("#progress-count").textContent=`${modulesDone} of ${CONTENT.modules.length} modules`;$("#stat-modules").textContent=CONTENT.modules.length;$("#stat-lessons").textContent=total;$("#stat-done").textContent=done;
  $("#dashboard-modules").innerHTML=CONTENT.modules.slice(0,6).map((m,i)=>moduleCard(m,i)).join("");
  $("#dashboard-modules").querySelectorAll("[data-module]").forEach(b=>b.addEventListener("click",()=>openLesson(Number(b.dataset.module),0)));
}
function moduleCard(m,i){const pct=modulePercent(i),status=moduleStatus(i);return `<article class="module-card" data-module="${i}"><div class="module-top"><span class="module-number">MODULE ${String(i+1).padStart(2,"0")} · ${m.pillar}</span><span class="module-symbol">${m.icon}</span></div><h3>${esc(m.title)}</h3><p>${esc(m.description)}</p><div class="module-foot"><span>${m.lessons.length} lessons</span><span>${status==="completed"?"✓ Completed":pct?pct+"% complete":"Start module →"}</span></div><div class="mini-progress"><span style="width:${pct}%"></span></div></article>`}
function renderModules(filter=activeFilter){activeFilter=filter;const list=CONTENT.modules.map((m,i)=>({m,i})).filter(({i})=>filter==="all"||moduleStatus(i)===filter);$("#all-modules").innerHTML=list.map(({m,i})=>moduleCard(m,i)).join("")||'<p class="muted">No modules in this category yet.</p>';$("#module-total").textContent=`${list.length} modules`;$("#all-modules").querySelectorAll("[data-module]").forEach(b=>b.addEventListener("click",()=>openLesson(Number(b.dataset.module),0)));$$(".filter").forEach(b=>b.classList.toggle("active",b.dataset.filter===filter));}
document.addEventListener("click",e=>{const f=e.target.closest(".filter");if(f)renderModules(f.dataset.filter)});
function openLesson(mi,li){currentModule=mi;currentLesson=li;navigate("lesson");renderLesson()}
function renderLesson(){
  const m=CONTENT.modules[currentModule],l=m.lessons[currentLesson];$("#lesson-module-title").textContent=`MODULE ${String(currentModule+1).padStart(2,"0")} · ${m.title}`;
  $("#lesson-list").innerHTML=m.lessons.map((x,i)=>`<button class="lesson-link ${i===currentLesson?"active":""}" data-lesson="${i}"><span class="lesson-check">${progress[lessonKey(currentModule,i)]?"✓":"○"}</span><span>${i+1}. ${esc(x.title)}</span></button>`).join("");
  $$("#lesson-list [data-lesson]").forEach(b=>b.addEventListener("click",()=>{currentLesson=Number(b.dataset.lesson);renderLesson()}));
  const done=!!progress[lessonKey(currentModule,currentLesson)], videoKey=`${currentModule}-${currentLesson}`, videoDone=!!videoProgress[videoKey];
  const videoHtml=l.video?`<div class="video-card"><div><strong>${esc(l.video.title||"Lesson video")}</strong><small>${esc(l.video.description||"Official Academia Poliglota tutorial")}</small><video class="academy-video" controls preload="metadata" src="${esc(l.video.url)}"></video></div></div>`:"";
  $("#lesson-content").innerHTML=`<div class="eyebrow">MODULE ${String(currentModule+1).padStart(2,"0")} · ${esc(m.pillar)}</div><h1>${esc(l.title)}</h1><p class="muted">${esc(l.intro)}</p><div class="lesson-meta"><span>Lesson ${currentLesson+1} of ${m.lessons.length}</span><span>Approx. 5–10 min</span><span>${done?"Completed":"Not completed"}</span></div><div class="callout"><strong>Learning outcome</strong><br>${esc(l.outcome)}</div>${l.body.split("\n\n").map(p=>`<p>${esc(p)}</p>`).join("")}${videoHtml}<h2>Put it into practice</h2><div class="callout">Take a moment to apply this guidance to a real class or a realistic teaching scenario. If the procedure depends on a system permission or internal policy, confirm the current approved process with your coordinator.</div><h2>Knowledge check</h2>${quizMarkup(currentModule,currentLesson)}<div class="completion-row"><span class="muted small">${done?"You have completed this lesson.":"Mark this lesson complete when you have read and understood the guidance."}</span><button class="btn ${done?"btn-secondary":"btn-primary"}" id="mark-complete" ${l.video&&!videoDone?"disabled":""}>${done?"✓ Completed":l.video&&!videoDone?"Watch the full video first":"Mark as complete"}</button></div><div class="lesson-actions"><button class="btn btn-secondary btn-small" id="previous-lesson" ${currentModule===0&&currentLesson===0?"disabled":""}>← Previous</button><button class="btn btn-primary btn-small" id="next-lesson">${currentModule===CONTENT.modules.length-1&&currentLesson===m.lessons.length-1?"Finish academy":"Next lesson →"}</button></div>`;
  const academyVideo=$(".academy-video");if(academyVideo){academyVideo.addEventListener("ended",async()=>{videoProgress[videoKey]=true;localStorage.setItem("ap_teacher_video_progress",JSON.stringify(videoProgress));if(supabase&&session){const {error}=await supabase.from("teacher_video_progress").upsert({teacher_id:session.user.id,video_key:videoKey,watched:true,watched_at:new Date().toISOString()},{onConflict:"teacher_id,video_key"});if(error)toast(error.message,true)}const completeButton=$("#mark-complete");if(completeButton){completeButton.disabled=false;completeButton.textContent="Mark as complete"}toast("Video completed and progress recorded.")})}
  $("#mark-complete").addEventListener("click",()=>{progress[lessonKey(currentModule,currentLesson)]=true;saveProgress();renderLesson();toast("Lesson marked as complete.")});
  $("#previous-lesson").addEventListener("click",()=>moveLesson(-1));$("#next-lesson").addEventListener("click",()=>moveLesson(1));
  $("#check-quiz").addEventListener("click",checkQuiz);
}
function quizMarkup(mi,li){const questions=[{q:"What is the best first step when applying this lesson?",opts:["Follow the approved procedure and check the relevant details","Assume the process is the same everywhere","Ask a student to complete it for you"],a:0},{q:"What should you do if a procedure or permission is unclear?",opts:["Bypass the restriction","Confirm the current process with the responsible coordinator","Create your own workaround"],a:1}];return `<div class="quiz-box">${questions.map((q,i)=>`<div class="quiz-question"><strong>${i+1}. ${q.q}</strong>${q.opts.map((o,j)=>`<label class="quiz-option"><input type="radio" name="q${i}" value="${j}"> ${o}</label>`).join("")}</div>`).join("")}<button class="btn btn-secondary btn-small" id="check-quiz">Check answers</button><div id="quiz-feedback" class="quiz-feedback"></div></div>`}
function checkQuiz(){const answers=[0,1];let score=0;answers.forEach((a,i)=>{const selected=$(`input[name="q${i}"]:checked`);if(selected&&Number(selected.value)===a)score++});$("#quiz-feedback").textContent=score===2?"Excellent — both answers are correct.":`You got ${score} of 2. Review the lesson and try again.`;$("#quiz-feedback").style.color=score===2?"var(--green)":"var(--amber)"}
function moveLesson(dir){let m=currentModule,l=currentLesson+dir;if(l<0){m--;if(m<0)return;l=CONTENT.modules[m].lessons.length-1}else if(l>=CONTENT.modules[m].lessons.length){m++;l=0;if(m>=CONTENT.modules.length){toast("You have reached the end of the training path.");navigate("dashboard");return}}currentModule=m;currentLesson=l;renderLesson();window.scrollTo({top:0,behavior:"smooth"})}
function renderChecklist(){const items=["Confirm your class assignment, timetable and course level","Review the syllabus and course learning outcomes","Prepare and save your first lesson plan","Test access to the teaching platform and required media","Practise opening books, audio, video and interactive activities","Confirm how to register attendance and submit results","Test Microsoft Teams devices if teaching online","Save the Academic Coordination and technical support contacts"];$("#checklist").innerHTML=items.map((x,i)=>`<label class="check-row"><input type="checkbox" data-check="${i}" ${checklist[i]?"checked":""}> <span>${x}</span></label>`).join("");$$("[data-check]").forEach(c=>c.addEventListener("change",()=>{checklist[c.dataset.check]=c.checked;saveChecklist()}))}
function renderHandbook(){const menu=CONTENT.handbook.map((x,i)=>`<button class="${i===handbookIndex?"active":""}" data-handbook="${i}">${String(i+1).padStart(2,"0")} · ${esc(x[0])}</button>`).join("");$("#handbook-menu").innerHTML=menu;$$ ("[data-handbook]").forEach(b=>b.addEventListener("click",()=>{handbookIndex=Number(b.dataset.handbook);renderHandbook()}));const item=CONTENT.handbook[handbookIndex],parts=item[1].split("\n\n"),english=parts.find(x=>x.startsWith("EN:")),portuguese=parts.find(x=>x.startsWith("PT:")),selected=currentLanguage==="pt"?(portuguese||english||parts[0]):(english||parts[0]);$("#handbook-article").innerHTML=`<div class="eyebrow">TEACHER HANDBOOK · SECTION ${String(handbookIndex+1).padStart(2,"0")}</div><h2>${esc(item[0])}</h2><p>${esc(selected.replace(/^(EN|PT):\s*/,""))}</p><div class="callout">${currentLanguage==="pt"?"Este guia resume as normas esperadas. Em caso de dúvida, prevalecem as políticas institucionais formalmente aprovadas.":"This guide summarises the expected standard. Refer to the current approved institutional policy where a formal procedure, deadline or disciplinary consequence applies."}</div><button class="btn btn-secondary btn-small" onclick="window.print()">${currentLanguage==="pt"?"Imprimir esta secção":"Print this section"}</button>`}
function renderResources(){const resources=[
["Lesson plan template","A reusable planning structure for every lesson.","LESSON PLAN",`COURSE:\nLEVEL:\nUNIT / PAGE:\nLESSON DATE:\nDURATION:\n\nLEARNING OUTCOME (Students will be able to…):\n\nTARGET VOCABULARY:\nTARGET GRAMMAR / LANGUAGE:\nMATERIALS:\n\nSTAGE | TEACHER & STUDENT ACTIONS | TIME | CHECK FOR LEARNING\nWarm-up:\nReview:\nPresentation:\nGuided practice:\nProduction:\nFeedback:\nHomework / next step:\n\nAFTER-LESSON REFLECTION:\nWhat did students achieve?\nWhat was difficult?\nWhat will I adapt next time?`],
["Course launch checklist","Use this before the first lesson of a new course.","CHECKLIST",`□ Confirm class, level, timetable and delivery mode\n□ Confirm student list and approved communication channel\n□ Review syllabus, course duration and learning outcomes\n□ Check book, unit sequence and teaching resources\n□ Confirm assessment dates and grading criteria\n□ Identify the correct attendance and reporting process\n□ Test platform access and media\n□ Prepare the first lesson plan\n□ Confirm Academic Coordination contact`],
["Online lesson readiness","A quick pre-class checklist for Microsoft Teams.","CHECKLIST",`□ Join the correct institutional account\n□ Check date, time and meeting link\n□ Test microphone, speaker/headset and camera\n□ Open the lesson plan and teaching platform\n□ Check audio/video resources\n□ Close private messages and notifications before sharing\n□ Join early and welcome students\n□ Explain participation and chat expectations\n□ Complete attendance and follow-up after class`],
["Class report template","A concise factual report for Academic Coordination.","REPORT",`CLASS / COURSE:\nDATE:\nTEACHER:\nUNIT / CONTENT COVERED:\nLEARNING OUTCOME:\nATTENDANCE SUMMARY:\nASSESSMENT / EVIDENCE OF LEARNING:\nSTUDENTS REQUIRING FOLLOW-UP:\nISSUES (academic / technical / administrative):\nACTION TAKEN:\nSUPPORT REQUIRED:\nNEXT LESSON PLAN:`],
["Student progress note","Use objective language and protect student confidentiality.","REPORT",`STUDENT:\nCLASS:\nREPORTING PERIOD:\n\nSTRENGTHS OBSERVED:\nAREAS FOR DEVELOPMENT:\nEVIDENCE (tasks, participation, assessment):\nSUPPORT / ACTION ALREADY TAKEN:\nRECOMMENDED NEXT STEP:\nFOLLOW-UP DATE:\n\nKeep comments factual, respectful and limited to information relevant to learning.`]
];$("#resource-grid").innerHTML=resources.map((r,i)=>`<article class="resource-card"><div class="eyebrow">${r[2]}</div><h3>${r[0]}</h3><p>${r[1]}</p><button class="btn btn-secondary btn-small" data-resource="${i}">Open template →</button><div class="template-content hidden" id="resource-${i}">${esc(r[3])}</div><button class="text-btn hidden" id="copy-${i}" data-copy="${i}">Copy text</button></article>`).join("");$$("[data-resource]").forEach(b=>b.addEventListener("click",()=>{$("#resource-"+b.dataset.resource).classList.toggle("hidden");$("#copy-"+b.dataset.resource).classList.toggle("hidden")}));$$("[data-copy]").forEach(b=>b.addEventListener("click",async()=>{await navigator.clipboard.writeText($("#resource-"+b.dataset.copy).textContent);toast("Template copied.")}))}
function renderFaq(query=""){const q=query.toLowerCase();const rows=CONTENT.faq.filter(x=>(x[0]+" "+x[1]).toLowerCase().includes(q));$("#faq-list").innerHTML=rows.map((x,i)=>`<article class="faq-item"><button class="faq-question">${esc(x[0])}<span>＋</span></button><div class="faq-answer">${esc(x[1])}</div></article>`).join("")||'<p class="muted">No matching questions.</p>';$$(".faq-question").forEach(b=>b.addEventListener("click",()=>b.parentElement.classList.toggle("open")))}
function openSearch(){$("#search-modal").classList.remove("hidden");$("#global-search").value="";$("#global-search").focus();renderSearchResults("")}
function renderSearchResults(query){const q=query.toLowerCase();const matches=allLessons.filter(x=>(x.title+" "+x.module+" "+x.intro+" "+x.body).toLowerCase().includes(q)).slice(0,10);$("#search-results").innerHTML=matches.map(x=>`<button class="search-result" data-result="${x.m}-${x.l}">${esc(x.title)}<small>${esc(x.module)}</small></button>`).join("")||'<p class="muted small">Start typing to search lessons.</p>';$$("[data-result]").forEach(b=>b.addEventListener("click",()=>{const [m,l]=b.dataset.result.split("-").map(Number);$("#search-modal").classList.add("hidden");openLesson(m,l)}))}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function loadAdmin(){
  if(!supabase||!session||profile?.role!=="academic_coordinator"){toast("Academic Coordinator access is required.",true);return}
  const [{data:teachers,error},{data:rows},{data:attempts},{data:readiness}]=await Promise.all([
    supabase.from("teacher_profiles").select("id,email,full_name,created_at").eq("role","teacher").order("created_at",{ascending:false}),
    supabase.from("teacher_lesson_progress").select("teacher_id,module_index,lesson_index,completed_at"),
    supabase.from("assessment_attempts").select("teacher_id,attempt_number,knowledge_score,total_score,status,submitted_at").order("submitted_at",{ascending:false}),
    supabase.from("teacher_readiness").select("teacher_id,status")
  ]);
  if(error){toast(error.message,true);return}
  const list=teachers||[], grouped={};(rows||[]).forEach(r=>(grouped[r.teacher_id]??=[]).push(r));
  const latest={};(attempts||[]).forEach(a=>{if(!latest[a.teacher_id])latest[a.teacher_id]=a});
  const ready={};(readiness||[]).forEach(r=>ready[r.teacher_id]=r.status);
  const total=totalLessons();let fully=0;$("#admin-teachers").textContent=list.length;
  $("#admin-table").innerHTML=list.map(t=>{const done=new Set((grouped[t.id]||[]).map(r=>r.module_index+"-"+r.lesson_index)).size,pct=Math.round(done/total*100),last=(grouped[t.id]||[]).map(r=>r.completed_at).filter(Boolean).sort().pop(),a=latest[t.id],status=ready[t.id]||"not_started";if(status==="approved_to_teach")fully++;return `<tr><td>${esc(t.full_name||"Teacher")}</td><td>${esc(t.email)}</td><td><div class="bar"><span style="width:${pct}%"></span></div>${pct}%</td><td>${a?(a.total_score===null?Number(a.knowledge_score).toFixed(1)+"/90":Number(a.total_score).toFixed(1)+"%"):"—"}</td><td><span class="status-pill">${esc(status.replaceAll("_"," "))}</span></td><td>${last?new Date(last).toLocaleDateString():"—"}</td></tr>`}).join("")||'<tr><td colspan="6">No teacher accounts found.</td></tr>';
  $("#admin-completed").textContent=fully;
}

function applyLanguage(){
 const pt=currentLanguage==="pt";
 const labels={"Dashboard":"Painel","Teacher handbook":"Manual do Professor","Training modules":"Módulos de Formação","Templates & resources":"Modelos e Recursos","Quick reference":"Consulta Rápida","Assessment & certification":"Avaliação e Certificação","Administration":"Administração","Sign out":"Sair","Continue learning":"Continuar a Formação","Start here, move forward":"Comece aqui e avance","View all modules →":"Ver todos os módulos →","All modules":"Todos os módulos","Not started":"Não iniciado","In progress":"Em progresso","Completed":"Concluído","Training overview":"Visão Geral da Formação","Teacher progress":"Progresso dos Professores"};
 $$("#main-nav .nav-item").forEach(b=>{const icon=b.querySelector(".nav-icon"),txt=[...b.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim();if(!b.dataset.originalLabel)b.dataset.originalLabel=txt;if(icon){const original=b.dataset.originalLabel;b.lastChild.textContent=" "+(pt?(labels[original]||original):original)}});
 const btn=$("#continue-learning");if(btn)btn.innerHTML=pt?'Continuar a formação <span>→</span>':'Continue learning <span>→</span>';
 const welcome=$("#welcome-title");if(welcome&&pt)welcome.textContent="Bem-vindo à Academia Poliglota";
 const status=$("#exam-status");if(status&&pt&&status.dataset.ready)status.dataset.pt=status.textContent;
}

function renderCertificates(items){const target=$("#certificate-list");if(!target)return;target.innerHTML=items.length?items.map(c=>`<article class="certificate-item"><strong>${esc(c.certificate_type.replaceAll("_"," ").replace(/\b\w/g,x=>x.toUpperCase()))}</strong><span>${esc(c.certificate_code)}</span><small>Issued ${new Date(c.issued_at).toLocaleDateString()}</small></article>`).join(""):'<p class="muted small">No certificates have been issued yet. Your certificates will appear here after the Academic Coordinator authorises them.</p>'}

async function refreshAssessmentStatus(){
 const status=$("#exam-status");if(!status)return;
 let attempts=[],allowed=3,readyStatus="not_started";
 if(supabase&&session){const [{data,error},{data:ready},{data:certs}]=await Promise.all([supabase.from("assessment_attempts").select("attempt_number,knowledge_score,total_score,status,submitted_at").eq("teacher_id",session.user.id).order("attempt_number",{ascending:true}),supabase.from("teacher_readiness").select("extra_attempts_authorized,status").eq("teacher_id",session.user.id).maybeSingle(),supabase.from("teacher_certificates").select("certificate_type,certificate_code,issued_at").eq("teacher_id",session.user.id).order("issued_at",{ascending:false})]);if(error){status.textContent=error.message;return}attempts=data||[];allowed+=Number(ready?.extra_attempts_authorized||0);readyStatus=ready?.status||"not_started";renderCertificates(certs||[])}
 else{attempts=JSON.parse(localStorage.getItem("ap_preview_attempts")||"[]");renderCertificates([])}
 const used=attempts.length,latest=attempts[attempts.length-1];
 status.innerHTML=`<strong>${used} of ${allowed} authorised attempts used</strong> · Readiness: ${esc((readyStatus||"not_started").replaceAll("_"," "))}${latest?` · Latest knowledge score: ${Number(latest.knowledge_score).toFixed(1)}/90 · ${esc(latest.status.replaceAll("_"," "))}`:" · No attempts submitted yet."}`;
 status.dataset.ready="1";
 const start=$("#start-exam"),waiting=latest?.status==="awaiting_practical"||latest?.status==="passed";if(start){start.disabled=used>=allowed||waiting;start.textContent=waiting?(latest.status==="passed"?"Knowledge and practical assessment passed":"Awaiting Coordinator practical assessment"):used>=allowed?"Attempt limit reached — contact the Coordinator":"Start knowledge assessment →";start.onclick=()=>beginExam(used+1)}
}
function shuffle(a){return [...a].sort(()=>Math.random()-.5)}
function beginExam(attemptNo){
 if(!window.ACADEMY_EXAM)return;
 activeExam={attemptNo,questions:window.ACADEMY_EXAM.map(section=>({...section,selected:shuffle(section.questions).slice(0,5)})),startedAt:new Date().toISOString()};
 const area=$("#exam-area");
 area.innerHTML=`<form id="exam-form">${activeExam.questions.map((sec,si)=>`<section class="exam-section"><div class="eyebrow">SECTION ${si+1} · ${sec.weight} WEIGHTED POINTS</div><h3>${esc(sec.title)}</h3>${sec.selected.map((q,qi)=>`<fieldset class="exam-question"><legend>${qi+1}. ${esc(q.q)} <small>${esc(q.type.replaceAll("_"," "))}</small></legend>${q.o.map((opt,oi)=>`<label class="exam-option"><input type="radio" name="${sec.id}_${qi}" value="${oi}" required> ${esc(opt)}</label>`).join("")}</fieldset>`).join("")}</section>`).join("")}<button class="btn btn-primary" type="submit">Submit assessment</button></form>`;
 $("#exam-form").addEventListener("submit",submitExam);
 area.scrollIntoView({behavior:"smooth",block:"start"});
}
async function submitExam(e){
 e.preventDefault();if(!activeExam)return;
 const form=new FormData(e.target),sectionScores={},answers=[];let weighted=0,allSectionsPass=true;
 activeExam.questions.forEach(sec=>{let correct=0;sec.selected.forEach((q,qi)=>{const chosen=Number(form.get(`${sec.id}_${qi}`));const isCorrect=chosen===q.a;if(isCorrect)correct++;answers.push({section:sec.id,question:q.q,selected:chosen,correct:q.a,is_correct:isCorrect})});const pct=correct/sec.selected.length*100;sectionScores[sec.id]=Number(pct.toFixed(2));weighted+=pct/100*sec.weight;if(pct<70)allSectionsPass=false});
 const knowledge=Number(weighted.toFixed(2)),knowledgeGate=allSectionsPass;
 const record={attempt_number:activeExam.attemptNo,language:currentLanguage,section_scores:sectionScores,knowledge_score:knowledge,practical_score:null,total_score:null,passed:false,answers,status:knowledgeGate?"awaiting_practical":"failed",submitted_at:new Date().toISOString()};
 if(supabase&&session){const {error}=await supabase.from("assessment_attempts").insert({...record,teacher_id:session.user.id});if(error){toast(error.message,true);return}}
 else{const arr=JSON.parse(localStorage.getItem("ap_preview_attempts")||"[]");arr.push(record);localStorage.setItem("ap_preview_attempts",JSON.stringify(arr))}
 activeExam=null;
 $("#exam-area").innerHTML=`<div class="callout"><strong>Knowledge score: ${knowledge.toFixed(1)}/90.</strong><br>${knowledgeGate?"You have met the knowledge-stage threshold. Your next step is the lesson-plan review and live practical assessment with the Academic Coordinator.":"You have not yet met the knowledge-stage requirements. Review the section scores and revisit the relevant training before your next attempt."}<br><br>${Object.entries(sectionScores).map(([k,v])=>`${esc(k.replaceAll("_"," "))}: ${v.toFixed(0)}%`).join(" · ")}</div>`;
 toast(knowledgeGate?"Assessment submitted. Await practical review.":"Assessment submitted. Review and prepare for another attempt.");await refreshAssessmentStatus();
}

$("#lesson-plan-form")?.addEventListener("submit",async e=>{
 e.preventDefault();if(!supabase||!session){toast("Lesson-plan submission requires your institutional account and Supabase connection.",true);return}
 const payload={teacher_id:session.user.id,course_type:$("#plan-course").value,level:$("#plan-level").value,title:$("#plan-title").value.trim(),plan_content:$("#plan-content").value.trim()};
 const {error}=await supabase.from("lesson_plan_submissions").insert(payload);if(error){toast(error.message,true);return}
 $("#plan-feedback").textContent="Your lesson plan has been submitted to the Academic Coordinator.";$("#lesson-plan-form").reset();toast("Lesson plan submitted.");
});

init();
