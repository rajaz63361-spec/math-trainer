function playVibrate(pattern){
 if(typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'){
  try{navigator.vibrate(pattern);}catch(error){/* vibration is optional */}
 }
}
let answerChecked=false;
let mtAssignmentRngState = 0;
function mtAssignmentRandom(){
  if(!window.mtAssignmentMode || !mtAssignmentRngState) return Math.random();
  let x=mtAssignmentRngState>>>0;
  x^=x<<13;x^=x>>>17;x^=x<<5;
  mtAssignmentRngState=x>>>0;
  return mtAssignmentRngState/4294967296;
}
function mtSeedAssignmentRandom(value){
  let hash=2166136261;
  const text=String(value);
  for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}
  mtAssignmentRngState=(hash>>>0)||1;
}
// ============ Основное приложение ============
let currentOperation = '';
let currentCorrectAnswer = 0;
let num1 = 0, num2 = 0;
let powData = null;
let currentTaskIndex = 1;
let correctCount = 0;
let maxTasks = 10;
let sessionStartedAt = Date.now();
let solutionMatrix = [];
let inputFlow = [];
const operationNames = {
add: 'Сложение (+)',
sub: 'Вычитание (-)',
mul: 'Умножение (×)',
div: 'Деление (÷)',
pow: 'Степени (aⁿ)',
};
function toggleScratchpad() { openMaterial('draft'); }
function openMaterial(which) {
 const target=which==='guide'?guideWindow:pad;
 target.style.display='flex';
 const menu=document.querySelector('.materials-menu');if(menu)menu.open=false;
 if(which==='draft')requestAnimationFrame(resizeCanvas);
}
function closeScratchpad(){pad.style.display='none';}
function closeGuideWindow(){guideWindow.style.display='none';}
let draftTextY=28;
const draftSprite=document.getElementById('draft-task-sprite');
const draftSpriteContent=document.getElementById('draft-sprite-content');
const draftSpriteLock=document.getElementById('draft-sprite-lock');
let draftSpriteLocked=true;
function setDraftSpriteLocked(locked){
 draftSpriteLocked=locked;
 draftSprite.classList.toggle('locked',locked);
 draftSprite.classList.toggle('unlocked',!locked);
 draftSpriteLock.setAttribute('aria-label',locked?'Разблокировать пример':'Закрепить пример');
 draftSpriteLock.title=locked?'Разблокировать пример':'Закрепить пример';
 draftSpriteLock.innerHTML=locked
  ?'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path></svg>'
  :'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 7-2"></path></svg>';
}
draftSpriteLock.addEventListener('click',()=>setDraftSpriteLocked(!draftSpriteLocked));
let spriteDrag=null;
draftSprite.addEventListener('pointerdown',e=>{
 if(draftSpriteLocked||e.target.closest('.draft-sprite-lock'))return;
 e.preventDefault();e.stopPropagation();
 const r=draftSprite.getBoundingClientRect(),wrap=canvasWrap.getBoundingClientRect();
 spriteDrag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};
 draftSprite.setPointerCapture(e.pointerId);
 draftSprite.style.left=Math.round(r.left-wrap.left)+'px';
 draftSprite.style.top=Math.round(r.top-wrap.top)+'px';
 draftSprite.style.right='auto';
});
draftSprite.addEventListener('pointermove',e=>{
 if(!spriteDrag||spriteDrag.id!==e.pointerId)return;
 e.preventDefault();
 const wrap=canvasWrap.getBoundingClientRect();
 const maxX=Math.max(0,wrap.width-draftSprite.offsetWidth),maxY=Math.max(0,wrap.height-draftSprite.offsetHeight);
 draftSprite.style.left=Math.round(Math.max(0,Math.min(maxX,e.clientX-wrap.left-spriteDrag.x)))+'px';
 draftSprite.style.top=Math.round(Math.max(0,Math.min(maxY,e.clientY-wrap.top-spriteDrag.y)))+'px';
});
function finishSpriteDrag(e){if(spriteDrag&&spriteDrag.id===e.pointerId)spriteDrag=null;}
draftSprite.addEventListener('pointerup',finishSpriteDrag);
draftSprite.addEventListener('pointercancel',finishSpriteDrag);
function transferTaskToDraft(){
 if(!fractionTask)return;
 const source=document.getElementById('fraction-task');
 const clone=source.cloneNode(true);
 const taskNote=clone.querySelector('.task-note');if(taskNote)taskNote.remove();
 const transferButton=clone.querySelector('.task-transfer-btn');if(transferButton)transferButton.remove();
 clone.querySelectorAll('button').forEach(el=>{const span=document.createElement('span');span.className=el.className;span.innerHTML=el.innerHTML;el.replaceWith(span);});
 clone.querySelectorAll('.cancel-controls,#cancel-steps').forEach(el=>el.remove());
 draftSpriteContent.innerHTML=clone.innerHTML;
 draftSprite.hidden=false;
 draftSprite.style.left='16px';draftSprite.style.top=Math.max(12,Math.min(90,canvasWrap.clientHeight/4))+'px';draftSprite.style.right='auto';
 setDraftSpriteLocked(true);
 openMaterial('draft');
 requestAnimationFrame(resizeCanvas);
}
function legacySelectOperation(type) {

document.querySelectorAll('.op-btn').forEach(b => b.classList.remove('active'));
const activeBtn = document.getElementById('btn-' + type);
if (activeBtn) activeBtn.classList.add('active');
currentOperation = type;
restartSession();
}
function createRandomPower() {
const exp = Math.floor(mtAssignmentRandom() * 7) + 2;
let maxBase = 10;
if (exp === 3) maxBase = 9;
else if (exp === 4) maxBase = 6;
else if (exp === 5) maxBase = 4;
else if (exp >= 6) maxBase = 3;
const base = Math.floor(mtAssignmentRandom() * (maxBase - 2 + 1)) + 2;
return { base: base, exp: exp, val: Math.pow(base, exp) };
}
function legacyGenerateExample() {
if (!currentOperation) return;
if(!window.mtAssignmentMode)maxTasks = parseInt(document.getElementById('total-tasks-select').value);
document.getElementById('result-msg').innerHTML = '';
document.getElementById('check-btn').style.display = 'flex';
document.getElementById('next-btn').style.display = 'none';
document.getElementById('task-counter').textContent = `Пример: ${currentTaskIndex} из ${maxTasks}`;
document.getElementById('correct-counter').textContent = correctCount;
if (currentOperation === 'add') {
num1 = Math.floor(mtAssignmentRandom() * 900000) + 1000;
num2 = Math.floor(mtAssignmentRandom() * 900000) + 1000;
currentCorrectAnswer = num1 + num2;
}
else if (currentOperation === 'sub') {
num1 = Math.floor(mtAssignmentRandom() * 900000) + 10000;
num2 = Math.floor(mtAssignmentRandom() * (num1 - 1000)) + 500;
currentCorrectAnswer = num1 - num2;
}
else if (currentOperation === 'mul') {
num1 = Math.floor(mtAssignmentRandom() * 2500) + 120;
num2 = Math.floor(mtAssignmentRandom() * 450) + 12;
currentCorrectAnswer = num1 * num2;
}
else if (currentOperation === 'div') {
num2 = Math.floor(mtAssignmentRandom() * 350) + 12;
currentCorrectAnswer = Math.floor(mtAssignmentRandom() * 4500) + 105;
num1 = num2 * currentCorrectAnswer;
}
else if (currentOperation === 'pow') {
const isSum = mtAssignmentRandom() < 0.5;
const p1 = createRandomPower();
if (isSum) {
const p2 = createRandomPower();
powData = { isSum: true, p1: p1, p2: p2 };
currentCorrectAnswer = p1.val + p2.val;
} else {
powData = { isSum: false, p1: p1 };
currentCorrectAnswer = p1.val;
}
}
legacyBuildInteractiveGrid();
}
function focusFirstInput(targetInput) {
if (!targetInput || typeof targetInput.focus !== 'function') return;
setTimeout(() => {
targetInput.focus();
if (typeof targetInput.select === 'function') targetInput.select();
}, 60);
}
function legacyBuildInteractiveGrid() {
const container = document.getElementById('math-matrix-container');
container.innerHTML = '';
solutionMatrix = [];
inputFlow = [];
let ansStr = currentCorrectAnswer.toString();
if (currentOperation === 'pow') {
let tokens = [];
let b1 = powData.p1.base.toString();
for (let ch of b1) tokens.push({ text: ch, sup: '' });
tokens[tokens.length - 1].sup = powData.p1.exp.toString();
if (powData.isSum) {
tokens.push({ text: '+', sup: '' });
let b2 = powData.p2.base.toString();
for (let ch of b2) tokens.push({ text: ch, sup: '' });
tokens[tokens.length - 1].sup = powData.p2.exp.toString();
}
tokens.push({ text: '=', sup: '' });
let totalCols = Math.max(tokens.length + ansStr.length + 3, 14);
let topPadRow = createRowElement();
for (let i = 0; i < totalCols; i++) topPadRow.appendChild(createCell(''));
container.appendChild(topPadRow);
let mainRow = createRowElement();
let colIdx = 2;
for (let t of tokens) {
let cell = createCell(t.text);
if (t.sup) {
let supEl = document.createElement('sup');
supEl.textContent = t.sup;
cell.appendChild(supEl);
}
mainRow.appendChild(cell);
colIdx++;
}
let ansInputs = [];
for (let i = 0; i < ansStr.length; i++) {
let cell = createCell('', true, ansStr.charAt(i));
cell.style.borderBottom = "2px solid #2c3e50";
mainRow.appendChild(cell);
let inp = cell.querySelector('input');
solutionMatrix.push(inp);
ansInputs.push(inp);
colIdx++;
}
inputFlow.push(...ansInputs);
while (colIdx < totalCols) {
mainRow.appendChild(createCell(''));
colIdx++;
}
container.appendChild(mainRow);
let botPadRow = createRowElement();
for (let i = 0; i < totalCols; i++) botPadRow.appendChild(createCell(''));
container.appendChild(botPadRow);
for (let r = 0; r < 5; r++) {
let scratchRow = createRowElement();
let rowInputs = [];
for (let c = 0; c < totalCols; c++) {
if (c >= 2 && c < totalCols - 1) {
let cell = createCell('', true, ' ');
scratchRow.appendChild(cell);
rowInputs.push(cell.querySelector('input'));
} else {
scratchRow.appendChild(createCell(''));
}
}
inputFlow.push(...rowInputs);
container.appendChild(scratchRow);
}
bindFlowNavigation();
focusFirstInput(ansInputs[0]);
return;
}
let s1 = num1.toString();
let s2 = num2.toString();
let sign = currentOperation === 'add' ? '+' : currentOperation === 'sub' ? '-' : currentOperation === 'mul' ? '×' : '÷';
if (currentOperation !== 'div') {
let len = Math.max(s1.length, s2.length, ansStr.length);
let totalCols = len + 4;
let row1 = createRowElement();
let startCol1 = totalCols - s1.length;
for (let i = 0; i < totalCols; i++) {
row1.appendChild(createCell((i >= startCol1) ? s1.charAt(i - startCol1) : ''));
}
container.appendChild(row1);
let row2 = createRowElement();
let startCol2 = totalCols - s2.length;
for (let i = 0; i < totalCols; i++) {
let char = '';
if (i === startCol2 - 2) char = sign;
else if (i >= startCol2) char = s2.charAt(i - startCol2);
row2.appendChild(createCell(char));
}
row2.classList.add('solid-line');
container.appendChild(row2);
if (currentOperation === 'mul' && s2.length > 1) {
for (let r = 0; r < s2.length; r++) {
let tempRow = createRowElement();
let rowCells = [];
for (let i = 0; i < totalCols; i++) {
let cell = createCell('', true, ' ');
tempRow.appendChild(cell);
rowCells.push(cell.querySelector('input'));
}
if (r === s2.length - 1) tempRow.classList.add('solid-line');
container.appendChild(tempRow);
let activePart = rowCells.slice(1, totalCols - r).reverse();
inputFlow.push(...activePart);
}
}
let rowAns = createRowElement();
let startAnsCol = totalCols - ansStr.length;
let ansInputs = [];
for (let i = 0; i < totalCols; i++) {
if (i >= startAnsCol) {
let expectedChar = ansStr.charAt(i - startAnsCol);
let cell = createCell('', true, expectedChar);
rowAns.appendChild(cell);
let inp = cell.querySelector('input');
solutionMatrix.push(inp);
ansInputs.push(inp);
} else {
rowAns.appendChild(createCell(''));
}
}
container.appendChild(rowAns);
inputFlow.push(...ansInputs.slice().reverse());
bindFlowNavigation();
focusFirstInput(inputFlow[0]);
} else {
let totalCols = Math.max(s1.length + s2.length + 4, 16);
let row1 = createRowElement();
for (let i = 0; i < totalCols; i++) {
let cell;
if (i < s1.length) cell = createCell(s1.charAt(i));
else if (i === s1.length) { cell = createCell(''); cell.classList.add('div-corner-right'); }
else if (i > s1.length && i <= s1.length + s2.length) cell = createCell(s2.charAt(i - s1.length - 1));
else cell = createCell('');
row1.appendChild(cell);
}
container.appendChild(row1);
let row2 = createRowElement();
let startAnsCol = s1.length + 1;
for (let i = 0; i < totalCols; i++) {
let cell;
if (i === s1.length) {
cell = createCell(''); cell.classList.add('div-corner-right', 'div-corner-drop');
} else {
cell = createCell('');
if (i >= startAnsCol) cell.classList.add('div-corner-bottom');
}
row2.appendChild(cell);
}
container.appendChild(row2);

// Ответ вводится под чертой. Пустые технические клетки не становятся полями ввода.
let answerRow = createRowElement();
answerRow.classList.add('division-work-row');
let quotientInputs = [];
for (let i = 0; i < totalCols; i++) {
if (i >= startAnsCol && i < startAnsCol + ansStr.length) {
const cell = createCell('', true, ansStr.charAt(i - startAnsCol));
cell.classList.add('division-work-cell');
const input = cell.querySelector('input');
solutionMatrix.push(input);
quotientInputs.push(input);
answerRow.appendChild(cell);
} else {
answerRow.appendChild(createCell(''));
}
}
container.appendChild(answerRow);
inputFlow.push(...quotientInputs);
bindFlowNavigation();
focusFirstInput(quotientInputs[0]);
}
}
function createRowElement() {
let row = document.createElement('div');
row.className = 'matrix-row';
return row;
}

// Улучшение 1: Глобальный счетчик для уникальных ID и ARIA-меток
let cellCounter = 0;
function createCell(char = '', isInput = false, expected = '') {
let cell = document.createElement('div');
cell.className = 'matrix-cell';
if (isInput) {
let input = document.createElement('input');
input.type = 'text';
input.inputMode = 'numeric';
input.pattern = '[0-9]*';
input.maxLength = 1;
input.autocomplete = 'off';
if (expected !== ' ') {
input.dataset.expected = expected;
}
// Добавление уникальных атрибутов для доступности и устранения предупреждений
cellCounter++;
input.id = `cell-${cellCounter}`;
input.name = `cell-${cellCounter}`;
input.setAttribute('aria-label', 'Цифра');
cell.appendChild(input);
} else {
cell.textContent = char;
}
return cell;
}

function bindFlowNavigation() {
inputFlow.forEach((inp, idx) => {
inp.addEventListener('input', function() {
this.value = this.value.replace(/[^0-9]/g, '');
this.className = '';
if (currentOperation === 'div' && this.closest('.division-work-row')) {
this.parentElement.classList.toggle('progress-underline', this.value !== '');
}
const nextInp = inputFlow[idx + 1];
if (this.value.length === 1 && nextInp) {
nextInp.focus();

}
});
inp.addEventListener('keydown', function(e) {
if (e.key === 'Backspace') {
if (this.value === '' && idx - 1 >= 0) {
e.preventDefault();
const prevInp = inputFlow[idx - 1];
if (prevInp) {
prevInp.focus();
prevInp.value = '';

}
}
} else if (e.key === 'Enter') {
e.preventDefault();
const allAnsFilled = solutionMatrix.every(el => el.value.trim() !== '');
if (allAnsFilled) {
checkAnswer();
} else if (solutionMatrix.length > 0) {
const firstEmptyAns = solutionMatrix.slice().reverse().find(el => el.value.trim() === '');
if (firstEmptyAns) firstEmptyAns.focus();
}
} else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
e.preventDefault();
const flowIndex = inputFlow.indexOf(this);
const previousInput = inputFlow[flowIndex - 1];
if (previousInput) previousInput.focus();
} else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
e.preventDefault();
const flowIndex = inputFlow.indexOf(this);
const nextInput = inputFlow[flowIndex + 1];
if (nextInput) nextInput.focus();
}
});
inp.addEventListener('focus', function() {
this.select();
const wrapper = document.querySelector('.notebook-wrapper');
const cell = this.parentElement;
if (wrapper && cell) {
const cellRect = cell.getBoundingClientRect();
const wrapperRect = wrapper.getBoundingClientRect();
if (cellRect.right > wrapperRect.right) wrapper.scrollLeft += cellRect.right - wrapperRect.right + 12;
else if (cellRect.left < wrapperRect.left) wrapper.scrollLeft -= wrapperRect.left - cellRect.left + 12;
}
});
});
}
function legacyCheckAnswer() {
if(answerChecked)return;
const msg = document.getElementById('result-msg');
let allCorrect = true;
let hasEmptyFields = false;
solutionMatrix.forEach(input => {
if (input.value.trim() === "") {
hasEmptyFields = true;
}
});
if (hasEmptyFields) {
msg.innerHTML = "Сначала заполни все клетки ответа!";
msg.className = "incorrect-text";

playVibrate([60]);
const emptyCell = solutionMatrix.slice().reverse().find(el => el.value.trim() === "");
if (emptyCell) emptyCell.focus();
return;
}
answerChecked=true;
document.querySelectorAll('.matrix-cell input').forEach(inp => inp.disabled = true);
solutionMatrix.forEach(input => {
let userVal = input.value.trim();
let correctVal = input.dataset.expected;
if (userVal === correctVal) {
input.className = 'cell-correct';
} else {
input.className = 'cell-incorrect';
allCorrect = false;
}
});
if (allCorrect) {
correctCount++;
msg.innerHTML = "Верно. Задание выполнено.";
msg.className = "correct-text";

playVibrate([40, 30, 50]);
} else {
msg.innerHTML = `Ошибка! Правильный ответ: ${currentCorrectAnswer}.`;
msg.className = "incorrect-text";

playVibrate([80, 40, 80]);
}
document.getElementById('check-btn').style.display = 'none';
document.getElementById('next-btn').style.display = 'flex';
document.getElementById('correct-counter').textContent = correctCount;
if(window.mtAssignmentMode&&currentTaskIndex>=maxTasks){document.getElementById('next-btn').style.display='none';showFinalModal();}
}
function formatSessionDuration(ms) {
 const totalSeconds=Math.max(0,Math.floor(ms/1000));
 const minutes=Math.floor(totalSeconds/60),seconds=totalSeconds%60;
 return minutes+' мин '+String(seconds).padStart(2,'0')+' сек';
}
function showFinalModal() {
 if(window.mtAssignmentFinishTriggered)return;
 window.mtAssignmentFinishTriggered=true;
 const now=new Date();
 const dateStr=now.toLocaleDateString('ru-RU')+' '+now.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
 const fractionTopicNames={addsub:'Сложение и вычитание дробей',mixed:'Смешанные числа',brackets:'Выражения со скобками',worksheet:'Примеры из учебника',reduce:'Сокращение дробей',multiply:'Умножение дробей',target:'Приведение к заданному знаменателю',common:'Общий знаменатель'};
 const topicTitle=fractionMode==='arithmetic'?(operationNames[currentOperation]||'Обычные вычисления'):(fractionTopicNames[fractionTopic]||'Математика');
 const duration=formatSessionDuration(Date.now()-sessionStartedAt);
 document.getElementById('final-score').innerHTML=`Тема: <b>${topicTitle}</b><br>Ваш итоговый результат:<br><b style="font-size:2rem;color:#2ecc71;">${correctCount}</b> из ${maxTasks} правильных<br>Время: <b>${duration}</b><span class="modal-meta">Выполнено: ${dateStr}</span>`;
 document.getElementById('finish-modal').style.display='flex';
 const finishDetails={correctCount:correctCount,totalCount:maxTasks,durationSeconds:Math.floor((Date.now()-sessionStartedAt)/1000),topic:topicTitle};
 const finishButton=document.getElementById('finish-action');
 if(window.mtAssignmentMode){
  if(finishButton){finishButton.disabled=true;finishButton.textContent='Отправляем результат...';finishButton.onclick=null;}
  if(typeof window.mtSubmitAssignmentResult==="function")window.mtSubmitAssignmentResult(finishDetails);
  else{
   const note=document.querySelector("#finish-modal .modal-meta");
   if(note)note.textContent='Ошибка: модуль отправки результата не загрузился. Не закрывай это окно и обнови страницу.';
   if(finishButton){finishButton.disabled=true;finishButton.textContent='Ошибка отправки';}
  }
 }else if(finishButton){
  finishButton.disabled=false;finishButton.textContent='Пройти заново';
  finishButton.onclick=restartSession;
 }
 playVibrate([50,30,50,30,80]);
}

function goToNextTask() {
if(!answerChecked)return;
if (currentTaskIndex < maxTasks) {
currentTaskIndex++;
generateExample();
} else {
showFinalModal();
}
}
function restartSession() {
if(window.mtAssignmentMode&&(window.mtAssignmentCompleted||window.mtAssignmentFinishTriggered))return;
window.mtAssignmentFinishTriggered=false;
currentTaskIndex = 1;
correctCount = 0;
sessionStartedAt = Date.now();
document.getElementById('finish-modal').style.display = 'none';
generateExample();
}
/* ============ Черновик ============ */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const pad = document.getElementById('pad');
const padHeader = document.getElementById('pad-header');
const guideWindow = document.getElementById('guide-window');
const guideHeader = document.getElementById('guide-header');

let activeDrawPointer = null;
function legacyResizeCanvas() {
if (pad.style.display !== 'flex') return;
const w = pad.clientWidth;
const h = pad.clientHeight - padHeader.offsetHeight;
if (w <= 0 || h <= 0) return;
const tempCanvas = document.createElement('canvas');
tempCanvas.width = canvas.width;
tempCanvas.height = canvas.height;
const tempCtx = tempCanvas.getContext('2d');
if (canvas.width > 0 && canvas.height > 0) {
tempCtx.drawImage(canvas, 0, 0);
}
canvas.width = w;
canvas.height = h;
ctx.strokeStyle = '#0052cc';
ctx.lineWidth = 3;
ctx.lineCap = 'round';
ctx.lineJoin = 'round';
if (tempCanvas.width > 0 && tempCanvas.height > 0) {
ctx.drawImage(tempCanvas, 0, 0);
}
}
let drawTool = 'pen';
let penWidth = 3, eraserWidth = 20;
const penButton = document.getElementById('pad-pen');
const eraserButton = document.getElementById('pad-eraser');
const colorPicker = document.getElementById('pad-color');
const sizeSlider = document.getElementById('pad-size');
const sizeValue = document.getElementById('pad-size-value');
function updateDrawSize(){const value=drawTool==='eraser'?eraserWidth:penWidth;sizeSlider.value=String(value);sizeValue.textContent=value+' px';}
function setDrawTool(tool) {
 drawTool = tool;
 penButton.classList.toggle('active', tool === 'pen');
 eraserButton.classList.toggle('active', tool === 'eraser');
 canvas.style.cursor = 'none';
 eraserCursor.style.display='none';
 updateDrawSize();
}
sizeSlider.addEventListener('input',()=>{const value=Number(sizeSlider.value);if(drawTool==='eraser')eraserWidth=value;else penWidth=value;updateDrawSize();});
penButton.addEventListener('click', () => setDrawTool('pen'));
eraserButton.addEventListener('click', () => setDrawTool('eraser'));
document.getElementById('pad-close').addEventListener('click', closeScratchpad);
document.getElementById('guide-close').addEventListener('click', closeGuideWindow);
canvas.addEventListener('pointerdown', function(e) {
 if (activeDrawPointer !== null) return;
 const spriteRect=draftSprite.getBoundingClientRect();
 const onSprite=!draftSprite.hidden&&e.clientX>=spriteRect.left&&e.clientX<=spriteRect.right&&e.clientY>=spriteRect.top&&e.clientY<=spriteRect.bottom;
 if(!draftSpriteLocked&&onSprite){
  spriteDrag={id:e.pointerId,x:e.clientX-spriteRect.left,y:e.clientY-spriteRect.top};
  canvas.setPointerCapture(e.pointerId);
  const wrap=canvasWrap.getBoundingClientRect();
  draftSprite.style.left=(spriteRect.left-wrap.left)+'px';
  draftSprite.style.top=(spriteRect.top-wrap.top)+'px';
  draftSprite.style.right='auto';
  return;
 }
 activeDrawPointer = e.pointerId; canvas.setPointerCapture(e.pointerId);
 const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
 ctx.globalCompositeOperation = drawTool === 'eraser' ? 'destination-out' : 'source-over';
 ctx.strokeStyle = colorPicker.value; ctx.lineWidth = drawTool === 'eraser' ? eraserWidth : penWidth;
 ctx.lineCap = 'round'; ctx.lineJoin = 'round';
 ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.1, y + 0.1); ctx.stroke();
});
const eraserCursor = document.getElementById('eraser-cursor');
const canvasWrap = document.getElementById('pad-canvas-wrap');
function updateEraserCursor(e) {
 if (drawTool !== 'eraser') { eraserCursor.style.display='none'; return; }
 const wrapRect=canvasWrap.getBoundingClientRect(), diameter=eraserWidth;
 eraserCursor.style.width=diameter+'px'; eraserCursor.style.height=diameter+'px';
 eraserCursor.style.left=(e.clientX-wrapRect.left-diameter/2)+'px';
 eraserCursor.style.top=(e.clientY-wrapRect.top-diameter/2)+'px';
 eraserCursor.style.display='block';
}
canvas.addEventListener('pointermove', function(e) {
 updateEraserCursor(e);
 if(spriteDrag&&spriteDrag.id===e.pointerId){
  const wrap=canvasWrap.getBoundingClientRect();
  const maxX=Math.max(0,wrap.width-draftSprite.offsetWidth),maxY=Math.max(0,wrap.height-draftSprite.offsetHeight);
  draftSprite.style.left=Math.round(Math.max(0,Math.min(maxX,e.clientX-wrap.left-spriteDrag.x)))+'px';
  draftSprite.style.top=Math.round(Math.max(0,Math.min(maxY,e.clientY-wrap.top-spriteDrag.y)))+'px';
  return;
 }
 if (e.pointerId !== activeDrawPointer) return;
 const rect = canvas.getBoundingClientRect();
 ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top); ctx.stroke();
});
canvas.addEventListener('pointerleave',()=>{eraserCursor.style.display='none';});
function endDrawPointer(e) {
 if(spriteDrag&&e.pointerId===spriteDrag.id){spriteDrag=null;return;}
 if (e.pointerId === activeDrawPointer) { activeDrawPointer = null; ctx.beginPath(); }
}
canvas.addEventListener('pointerup', endDrawPointer);
canvas.addEventListener('pointercancel', endDrawPointer);
let activeDragPointer=null,dragOffsetX=0,dragOffsetY=0,activeDragWindow=null;
function attachWindowDrag(win,header){
 header.addEventListener('pointerdown',e=>{
  if(e.target.closest('button,input,label,select,.pad-resize-handle'))return;
  activeDragPointer=e.pointerId;activeDragWindow=win;header.setPointerCapture(e.pointerId);
  const r=win.getBoundingClientRect();dragOffsetX=e.clientX-r.left;dragOffsetY=e.clientY-r.top;
  win.style.bottom='auto';win.style.right='auto';win.style.left=Math.round(r.left)+'px';win.style.top=Math.round(r.top)+'px';
 });
 header.addEventListener('pointermove',e=>{
  if(e.pointerId!==activeDragPointer||activeDragWindow!==win)return;
  win.style.left=Math.round(Math.max(0,Math.min(innerWidth-win.offsetWidth,e.clientX-dragOffsetX)))+'px';
  win.style.top=Math.round(Math.max(0,Math.min(innerHeight-win.offsetHeight,e.clientY-dragOffsetY)))+'px';
 });
 const end=e=>{if(e.pointerId===activeDragPointer){activeDragPointer=null;activeDragWindow=null;}};
 header.addEventListener('pointerup',end);header.addEventListener('pointercancel',end);
}
function attachWindowResize(win){
 win.querySelectorAll('.pad-resize-handle').forEach(handle=>{
  handle.addEventListener('pointerdown',e=>{
   e.preventDefault();e.stopPropagation();
   const direction=handle.dataset.direction,r=win.getBoundingClientRect();
   const startX=e.clientX,startY=e.clientY,startW=r.width,startH=r.height,startL=r.left,startT=r.top;
   handle.setPointerCapture(e.pointerId);
   const move=ev=>{
    if(ev.pointerId!==e.pointerId)return;
    const dx=ev.clientX-startX,dy=ev.clientY-startY;
    let w=startW,h=startH,l=startL,t=startT;
    if(direction.includes('e'))w=startW+dx;
    if(direction.includes('s'))h=startH+dy;
    if(direction.includes('w')){w=startW-dx;l=startL+dx;}
    if(direction.includes('n')){h=startH-dy;t=startT+dy;}
    w=Math.max(280,Math.min(w,innerWidth-12));h=Math.max(240,Math.min(h,innerHeight-12));
    if(direction.includes('w'))l=startL+(startW-w);
    if(direction.includes('n'))t=startT+(startH-h);
    l=Math.max(0,Math.min(innerWidth-w,l));t=Math.max(0,Math.min(innerHeight-h,t));
    win.style.left=Math.round(l)+'px';win.style.top=Math.round(t)+'px';
    win.style.right='auto';win.style.bottom='auto';win.style.width=Math.round(w)+'px';win.style.height=Math.round(h)+'px';
   };
   const end=ev=>{if(ev.pointerId!==e.pointerId)return;handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end);};
   handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end);
  });
 });
}

attachWindowDrag(pad,padHeader);attachWindowDrag(guideWindow,guideHeader);attachWindowResize(pad);attachWindowResize(guideWindow);
window.addEventListener('resize',()=>[pad,guideWindow].forEach(win=>{
 if(win.style.display!=='flex')return;const r=win.getBoundingClientRect();
 win.style.left=Math.max(0,Math.min(innerWidth-win.offsetWidth,r.left))+'px';
 win.style.top=Math.max(0,Math.min(innerHeight-win.offsetHeight,r.top))+'px';
}));

/* ===== Тренажёр дробей: два учебных режима ===== */
let fractionMode='calc',fractionTopic='addsub',fractionTask=null,fractionExpected=[];
function fractionGcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){const t=b;b=a%b;a=t;}return a||1;}
function fractionLcm(a,b){return Math.abs(a*b)/fractionGcd(a,b);}
function fractionMake(n,d){if(d<0){n=-n;d=-d;}const g=fractionGcd(n,d);return {n:n/g,d:d/g};}
function fractionAdd(a,b){return fractionMake(a.n*b.d+b.n*a.d,a.d*b.d);}
function fractionSub(a,b){return fractionMake(a.n*b.d-b.n*a.d,a.d*b.d);}
function fractionRandom(){const d=Math.floor(mtAssignmentRandom()*9)+3;return fractionMake(Math.floor(mtAssignmentRandom()*(d-1))+1,d);}
function fractionHtml(f){return '<span class="fraction"><span class="numerator">'+f.n+'</span><span class="denominator">'+f.d+'</span></span>';}
function fractionText(f){return f.n+'/'+f.d;}
function fractionEquivalent(a,b){return Number(a.n)*Number(b.d)===Number(b.n)*Number(a.d);}
function fractionSetTopicOptions(){const s=document.getElementById('topic-select');const opts=fractionMode==='arithmetic'?[['add','Сложение (+)'],['sub','Вычитание (−)'],['mul','Умножение (×)'],['div','Деление (÷)']]:fractionMode==='calc'?[['addsub','Сложение и вычитание'],['mixed','Смешанные числа'],['brackets','Выражения со скобками'],['worksheet','Примеры из учебника']]:[['reduce','Сокращение дробей'],['multiply','Умножение с сокращением'],['target','К заданному знаменателю'],['common','Общий знаменатель'],['worksheet','Примеры из учебника']];s.innerHTML=opts.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('');fractionTopic=opts[0][0];}
function changeFractionMode(){fractionMode=document.getElementById('mode-select').value;fractionSetTopicOptions();restartSession();}
function changeFractionTopic(){fractionTopic=document.getElementById('topic-select').value;restartSession();}
function selectOperation(){restartSession();}
const fractionWorksheetTasks=[{html:fractionHtml({n:1,d:3})+' + '+fractionHtml({n:5,d:6}),answer:[fractionMake(7,6)],note:'№ 5.411 а. Сложи дроби и сократи результат.'},
{html:fractionHtml({n:5,d:6})+' − '+fractionHtml({n:1,d:2}),answer:[fractionMake(1,3)],note:'№ 5.411 б.'},
{html:fractionHtml({n:9,d:10})+' − '+fractionHtml({n:4,d:5}),answer:[fractionMake(1,10)],note:'№ 5.411 в.'},
{html:fractionHtml({n:5,d:6})+' − '+fractionHtml({n:5,d:12}),answer:[fractionMake(5,12)],note:'№ 5.411 г.'},
{html:fractionHtml({n:11,d:18})+' + '+fractionHtml({n:1,d:6}),answer:[fractionMake(7,9)],note:'№ 5.411 д.'},
{html:fractionHtml({n:5,d:12})+' + '+fractionHtml({n:3,d:4}),answer:[fractionMake(7,6)],note:'№ 5.411 е.'},
{html:fractionHtml({n:4,d:5})+' − '+fractionHtml({n:7,d:15}),answer:[fractionMake(1,3)],note:'№ 5.411 ж.'},
{html:fractionHtml({n:11,d:21})+' + '+fractionHtml({n:3,d:7}),answer:[fractionMake(20,21)],note:'№ 5.411 з.'},
{html:fractionHtml({n:7,d:9})+' − '+fractionHtml({n:5,d:12}),answer:[fractionMake(13,36)],note:'№ 5.412 а.'},
{html:fractionHtml({n:11,d:12})+' − '+fractionHtml({n:11,d:20}),answer:[fractionMake(11,30)],note:'№ 5.412 б.'},
{html:fractionHtml({n:5,d:6})+' + '+fractionHtml({n:7,d:8}),answer:[fractionMake(41,24)],note:'№ 5.412 в.'},
{html:fractionHtml({n:17,d:21})+' − '+fractionHtml({n:8,d:15}),answer:[fractionMake(29,105)],note:'№ 5.412 г.'},
{html:'13 '+fractionHtml({n:21,d:22})+' − 11 '+fractionHtml({n:3,d:55}),answer:[fractionMake(29,10)],note:'№ 5.412 д. Смешанные числа.'},
{html:'8 '+fractionHtml({n:5,d:40})+' + 7 '+fractionHtml({n:10,d:60}),answer:[fractionMake(367,24)],note:'№ 5.412 е.'},
{html:fractionHtml({n:23,d:30})+' − ('+fractionHtml({n:1,d:6})+' + '+fractionHtml({n:2,d:5})+')',answer:[fractionMake(1,5)],note:'№ 5.414 а. Сначала скобки.'},
{html:fractionHtml({n:11,d:42})+' + ('+fractionHtml({n:3,d:7})+' − '+fractionHtml({n:1,d:6})+')',answer:[fractionMake(11,21)],note:'№ 5.414 б.'},
{html:fractionHtml({n:11,d:15})+' − ('+fractionHtml({n:2,d:3})+' − '+fractionHtml({n:3,d:5})+')',answer:[fractionMake(2,3)],note:'№ 5.414 в.'},
{html:fractionHtml({n:1,d:2})+' + '+fractionHtml({n:3,d:4})+' + '+fractionHtml({n:5,d:8}),answer:[fractionMake(15,8)],note:'№ 5.415 а. Три дроби.'},
{html:fractionHtml({n:5,d:8})+' + '+fractionHtml({n:1,d:3})+' + '+fractionHtml({n:7,d:12}),answer:[fractionMake(37,24)],note:'№ 5.415 в.'},
{html:fractionHtml({n:23,d:24})+' − '+fractionHtml({n:5,d:6})+' − '+fractionHtml({n:1,d:4}),answer:[fractionMake(-1,8)],note:'№ 5.415 б.'},
{html:'3 '+fractionHtml({n:5,d:7})+' + 4 '+fractionHtml({n:9,d:14})+' − 2 '+fractionHtml({n:5,d:21}),answer:[fractionMake(257,42)],note:'№ 5.415 д. Смешанные числа.'},
{html:'(25 × 18 − 25 × 6) / (25 × 18 + 25 × 6)',answer:[fractionMake(1,2)],note:'№ 5.384 1. Вынеси общий множитель 25 за скобки.'},{html:'(91 × 18 − 15 × 91) / (91 × 18 + 91 × 4)',answer:[fractionMake(3,22)],note:'№ 5.384 2. Вынеси общий множитель 91 за скобки.'},{html:'Сократи '+fractionHtml({n:10,d:12}),answer:[fractionMake(5,6)],note:'№ 5.388 а.'},
{html:'Сократи '+fractionHtml({n:39,d:45}),answer:[fractionMake(13,15)],note:'№ 5.388 б.'},
{html:'Сократи '+fractionHtml({n:75,d:125}),answer:[fractionMake(3,5)],note:'№ 5.388 в.'},
{html:'Сократи '+fractionHtml({n:21,d:70}),answer:[fractionMake(3,10)],note:'№ 5.388 г.'},
{html:'Приведи '+fractionHtml({n:5,d:7})+' к знаменателю 28',answer:[{n:20,d:28}],note:'№ 5.387 а.'},
{html:'Приведи '+fractionHtml({n:11,d:15})+' к знаменателю 60',answer:[{n:44,d:60}],note:'№ 5.387 б.'},
{html:'Приведи '+fractionHtml({n:13,d:19})+' к знаменателю 76',answer:[{n:52,d:76}],note:'№ 5.387 в.'},
{html:'Приведи '+fractionHtml({n:11,d:15})+' к знаменателю 75',answer:[{n:55,d:75}],note:'№ 5.387 г.'},{html:'Приведи к общему знаменателю: '+fractionHtml({n:5,d:9})+' и '+fractionHtml({n:1,d:4}),answer:[{n:20,d:36},{n:9,d:36}],note:'№ 5.389 а. Заполни обе дроби.'},
{html:'Приведи к общему знаменателю: '+fractionHtml({n:7,d:10})+' и '+fractionHtml({n:4,d:15}),answer:[{n:21,d:30},{n:8,d:30}],note:'№ 5.389 б. Заполни обе дроби.'},
{html:'Приведи к общему знаменателю: '+fractionHtml({n:3,d:20})+' и '+fractionHtml({n:5,d:24}),answer:[{n:18,d:120},{n:25,d:120}],note:'№ 5.389 в. Заполни обе дроби.'},
{html:'Приведи к общему знаменателю: '+fractionHtml({n:8,d:11})+' и '+fractionHtml({n:35,d:44}),answer:[{n:32,d:44},{n:35,d:44}],note:'№ 5.389 г. Заполни обе дроби.'},
{html:'Приведи к общему знаменателю: '+fractionHtml({n:6,d:17})+' и '+fractionHtml({n:2,d:11}),answer:[{n:66,d:187},{n:34,d:187}],note:'№ 5.389 д. Заполни обе дроби.'},
{html:'Приведи к общему знаменателю: '+fractionHtml({n:17,d:24})+' и '+fractionHtml({n:5,d:8}),answer:[{n:17,d:24},{n:15,d:24}],note:'№ 5.389 е. Заполни обе дроби.'}];
function generateExample(){
 answerChecked=false;
 if(!window.mtAssignmentMode)maxTasks=parseInt(document.getElementById('total-tasks-select').value,10)||10;
 if(fractionMode==='arithmetic'){
  document.getElementById('fraction-task').hidden=true;document.getElementById('fraction-task').style.display='none';
  document.getElementById('fraction-answer').hidden=true;document.getElementById('fraction-answer').style.display='none';
  const legacyGrid=document.getElementById('math-matrix-container');legacyGrid.hidden=false;legacyGrid.style.display='';
  currentOperation=fractionTopic;legacyGenerateExample();return;
 }
 document.getElementById('fraction-task').hidden=false;document.getElementById('fraction-task').style.display='';
 document.getElementById('fraction-answer').hidden=false;document.getElementById('fraction-answer').style.display='';
 const legacyGrid=document.getElementById('math-matrix-container');legacyGrid.hidden=true;legacyGrid.style.display='none';
 const msg=document.getElementById('result-msg');msg.textContent='';msg.className='';
 document.getElementById('check-btn').style.display='flex';document.getElementById('next-btn').style.display='none';
 document.getElementById('task-counter').textContent='Задание: '+currentTaskIndex+' из '+maxTasks;document.getElementById('correct-counter').textContent=correctCount;
 fractionExpected=[];fractionTask=null;
 const a=fractionRandom(),b=fractionRandom(),c=fractionRandom();
 if(fractionTopic==='worksheet'){
  const item=fractionWorksheetTasks[Math.floor(mtAssignmentRandom()*fractionWorksheetTasks.length)];
  fractionTask={...item,answer:item.answer.map(x=>({n:x.n,d:x.d}))};
 }else if(fractionMode==='calc'&&fractionTopic==='addsub'){
  const subtract=mtAssignmentRandom()<.5;const left=subtract&&a.n/a.d<b.n/b.d?b:a;const right=left===a?b:a;
  const third=fractionRandom(),useThird=mtAssignmentRandom()<.35;
  fractionTask={html:fractionHtml(left)+' '+(subtract?'−':'+')+' '+fractionHtml(right)+(useThird?' + '+fractionHtml(third):''),answer:[useThird?fractionAdd(fractionSub(left,right),third):(subtract?fractionSub(left,right):fractionAdd(left,right))],note:useThird?'Вычисли три дроби и сократи ответ.':'Вычисли и запиши несократимую дробь'};
 }else if(fractionMode==='calc'&&fractionTopic==='mixed'){
  const whole=Math.floor(mtAssignmentRandom()*4)+2;fractionTask={html:whole+' + '+fractionHtml(a),answer:[fractionMake(whole*a.d+a.n,a.d)],note:'Преобразуй смешанное число и вычисли'};
 }else if(fractionMode==='calc'&&fractionTopic==='brackets'){
  fractionTask={html:fractionHtml(a)+' + ('+fractionHtml(b)+' − '+fractionHtml(c)+')',answer:[fractionAdd(a,fractionSub(b,c))],note:'Сначала выполни действия в скобках'};
 }else if(fractionMode==='fractions'&&fractionTopic==='reduce'){
  const k=Math.floor(mtAssignmentRandom()*5)+2;fractionTask={html:'Сократи дробь: '+fractionHtml({n:a.n*k,d:a.d*k}),answer:[a],note:'Введи числитель и знаменатель несократимой дроби'};
 }else if(fractionMode==='fractions'&&fractionTopic==='multiply'){
  const n1=a.n,n2=b.n,d1=a.d,d2=b.d;
  fractionTask={html:'<div class="multiply-work"><div class="multiply-factors">'+fractionHtml({n:n1,d:d1})+' × '+fractionHtml({n:n2,d:d2})+'</div><p class="multiply-help">Если сложно сократить дроби в уме, нажми «Перенести на черновик» и выполни сокращение там. Затем впиши ответ в поля ниже.</p></div>',answer:[fractionMake(n1*n2,d1*d2)],note:'Перемножь дроби и сократи результат. Если нужно, используй черновик.'};
 }else if(fractionMode==='fractions'&&fractionTopic==='target'){
  const k=Math.floor(mtAssignmentRandom()*5)+2;fractionTask={html:'Приведи '+fractionHtml(a)+' к знаменателю <b>'+(a.d*k)+'</b>',answer:[{n:a.n*k,d:a.d*k}],note:'Значение дроби должно остаться прежним'};
 }else{
  const den=fractionLcm(a.d,b.d);fractionTask={html:'Приведи к общему знаменателю:<br>'+fractionHtml(a)+' и '+fractionHtml(b),answer:[{n:a.n*(den/a.d),d:den},{n:b.n*(den/b.d),d:den}],note:'Заполни обе дроби. Знаменатели должны совпадать'};
 }
 currentCorrectAnswer=fractionTask.answer.length===1?fractionTask.answer[0]:fractionTask.answer;
 document.getElementById('fraction-task').innerHTML='<div class="task-note">'+fractionTask.note+'</div>'+fractionTask.html+'<button type="button" class="task-transfer-btn" onclick="transferTaskToDraft()">Перенести на черновик</button>';
 buildInteractiveGrid();
}
function buildInteractiveGrid(){
 const answer=document.getElementById('fraction-answer');answer.innerHTML='';
 const matrix=document.getElementById('math-matrix-container');matrix.hidden=true;matrix.innerHTML='';
 solutionMatrix=[];inputFlow=[];
 fractionTask.answer.forEach((f,index)=>{
  const wrap=document.createElement('div');wrap.className='answer-fraction';
  const caption=document.createElement('div');caption.className='answer-caption';caption.textContent=fractionTask.answer.length>1?'Дробь '+(index+1):'Твой ответ';wrap.appendChild(caption);
  const addNumber=(value,label)=>{
   const cell=document.createElement('div');cell.className='matrix-cell';
   const input=document.createElement('input');input.type='text';input.inputMode=value<0?'text':'numeric';input.pattern=value<0?'[0-9-]*':'[0-9]*';input.maxLength=String(Math.abs(value)).length+(value<0?1:0);input.autocomplete='off';input.setAttribute('aria-label',label);input.dataset.expected=String(value);input.dataset.digits=String(Math.abs(value)).length;if(value<0)input.dataset.allowNegative='true';
   cell.appendChild(input);wrap.appendChild(cell);solutionMatrix.push(input);inputFlow.push(input);
  };
  addNumber(f.n,'Числитель дроби '+(index+1));
  const bar=document.createElement('div');bar.className='answer-bar';wrap.appendChild(bar);
  addNumber(f.d,'Знаменатель дроби '+(index+1));
  answer.appendChild(wrap);
 });
 bindFractionAnswerInputs();
}
function bindFractionAnswerInputs(){
 solutionMatrix.forEach((input,index)=>{
  input.addEventListener('input',()=>{
   let value=input.value.replace(input.dataset.allowNegative==='true'?/[^0-9-]/g:/[^0-9]/g,'').replace(/(?!^)-/g,'');
   input.value=value.slice(0,Number(input.maxLength)||5);
   if(input.value.replace('-','').length>=(Number(input.dataset.digits)||1)){
    const next=solutionMatrix[index+1];if(next){next.focus();}
   }
  });
  input.addEventListener('keydown',e=>{
   if(e.key==='Enter'){e.preventDefault();const next=solutionMatrix[index+1];if(next)next.focus();else if(solutionMatrix.every(x=>x.value.trim()))checkAnswer();}
   else if(e.key==='Backspace'&&!input.value&&index>0){e.preventDefault();solutionMatrix[index-1].focus();solutionMatrix[index-1].value='';}
   else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();if(solutionMatrix[index-1])solutionMatrix[index-1].focus();}
   else if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();if(solutionMatrix[index+1])solutionMatrix[index+1].focus();}
  });
  input.addEventListener('focus',()=>{
   const wrapper=document.querySelector('.notebook-wrapper'),rect=input.getBoundingClientRect(),outer=wrapper.getBoundingClientRect();
   if(rect.bottom>outer.bottom)wrapper.scrollTop+=rect.bottom-outer.bottom+16;
   if(rect.top<outer.top)wrapper.scrollTop-=outer.top-rect.top+16;
  });
 });
 if(solutionMatrix[0])setTimeout(()=>solutionMatrix[0].focus(),80);
}
function generateAnotherExample(){
 if(window.mtAssignmentMode){const msg=document.getElementById('result-msg');msg.textContent='В назначенном задании нельзя пропускать примеры. Используй «Следующее задание» после проверки ответа.';msg.className='incorrect-text';return;}
 generateExample();
}
const originalFractionCheck=checkAnswer;
function checkAnswer(){
 if(answerChecked)return;
 if(fractionMode==='arithmetic'){legacyCheckAnswer();return;}
 const msg=document.getElementById('result-msg'),empty=solutionMatrix.find(input=>!input.value.trim());
 if(empty){msg.textContent='Заполни все клетки ответа.';msg.className='incorrect-text';empty.focus();return;}
 const invalidDenominator=fractionTask.answer.findIndex((expected,index)=>Number(solutionMatrix[index*2+1].value)<=0||!Number.isFinite(Number(solutionMatrix[index*2+1].value)));
 if(invalidDenominator>=0){const denominatorInput=solutionMatrix[invalidDenominator*2+1];msg.textContent='Знаменатель дроби должен быть положительным числом.';msg.className='incorrect-text';denominatorInput.focus();return;}
 let correct=true;
 const strictFractionAnswer=fractionMode==='fractions'&&['reduce','target','common'].includes(fractionTopic);
 fractionTask.answer.forEach((expected,index)=>{
  const numerator=Number(solutionMatrix[index*2].value),denominator=Number(solutionMatrix[index*2+1].value);
  const userFraction={n:numerator,d:denominator};
  const ok=Number.isFinite(numerator)&&Number.isFinite(denominator)&&denominator>0&&(strictFractionAnswer?(numerator===expected.n&&denominator===expected.d):fractionEquivalent(userFraction,expected));
  [solutionMatrix[index*2],solutionMatrix[index*2+1]].forEach(input=>{input.classList.toggle('cell-correct',ok);input.classList.toggle('cell-incorrect',!ok);input.disabled=true;});
  if(!ok)correct=false;
 });
 answerChecked=true;
 if(correct){correctCount++;msg.textContent='Верно. Задание выполнено.';msg.className='correct-text';playVibrate([40,30,50]);}
 else{msg.textContent='Пока неверно. Правильный ответ: '+fractionTask.answer.map(f=>fractionText(f)).join(' и ');msg.className='incorrect-text';playVibrate([80,40,80]);}
 document.getElementById('check-btn').style.display='none';document.getElementById('next-btn').style.display='flex';document.getElementById('correct-counter').textContent=correctCount;
 if(window.mtAssignmentMode&&currentTaskIndex>=maxTasks){document.getElementById('next-btn').style.display='none';showFinalModal();}
}
/* Справочник: 20 коротких, листаемых страниц с алгоритмами и примерами */
const guidePages=[
{title:'Как работать с дробями',body:'<p>Дробь показывает, сколько равных частей целого мы взяли. Верхнее число называется числителем, нижнее — знаменателем.</p><div class="guide-example guide-formula">3/8: взяли 3 части из 8 равных.</div><h3>Главное правило</h3><p>Знаменатель не может быть равен нулю. Числитель показывает количество взятых частей, знаменатель — на сколько частей разделили целое.</p>'},
{title:'Числитель и знаменатель',body:'<p>В записи дроби числа стоят по разные стороны дробной черты.</p><ul><li><b>Числитель</b> — число сверху.</li><li><b>Знаменатель</b> — число снизу.</li><li><b>Дробная черта</b> означает деление.</li></ul><div class="guide-example guide-formula">5/7 = пять разделить на семь.</div>'},
{title:'Правильные и неправильные дроби',body:'<p>Правильная дробь меньше единицы: числитель меньше знаменателя. Неправильная дробь не меньше единицы: числитель больше или равен знаменателю.</p><div class="guide-example guide-formula">4/9 — правильная; 9/7 — неправильная.</div><p>Неправильную дробь можно преобразовать в смешанное число.</p>'},
{title:'Равные дроби',body:'<p>Равные дроби обозначают одну и ту же часть целого, даже если числа в них разные.</p><div class="guide-example guide-formula">1/2 = 2/4 = 3/6</div><p>Чтобы получить равную дробь, умножь или раздели числитель и знаменатель на одно и то же ненулевое число.</p>'},
{title:'Основное свойство дроби',body:'<p>Если умножить или разделить числитель и знаменатель на одно и то же ненулевое число, значение дроби не изменится.</p><div class="guide-example guide-formula">3/5 = (3×4)/(5×4) = 12/20</div><div class="guide-tip">Нельзя менять только числитель или только знаменатель.</div>'},
{title:'Сокращение дробей',body:'<p>Сократить дробь — значит разделить числитель и знаменатель на общий делитель больше единицы.</p><h3>Порядок действий</h3><ol><li>Найди общий делитель числителя и знаменателя.</li><li>Раздели на него верхнее число.</li><li>Раздели на него нижнее число.</li><li>Если можно, повтори. В конце дробь несократима.</li></ol><div class="guide-example guide-formula">18/24 = (18÷6)/(24÷6) = 3/4</div>'},
{title:'Зачёркивание при сокращении',body:'<p>В тетради можно зачеркнуть исходные числа и рядом записать результат деления. Зачёркивание показывает, что старые числа заменены новыми.</p><div class="guide-example guide-formula">30/45 → (30÷15)/(45÷15) = 2/3</div><p>Оба числа обязательно делим на один и тот же делитель. Нельзя зачёркивать числа просто потому, что они похожи.</p>'},
{title:'НОД: общий делитель',body:'<p>Общий делитель — число, на которое без остатка делятся оба числа. Наибольший общий делитель (НОД) позволяет сократить дробь за один шаг.</p><div class="guide-example">Для 24 и 36: общий наибольший делитель — 12. Поэтому 24/36 = 2/3.</div><p>Проверяй делимость умножением или делением.</p>'},
{title:'Приведение к заданному знаменателю',body:'<p>Чтобы получить указанный знаменатель, узнай, во сколько раз он больше исходного.</p><ol><li>Раздели новый знаменатель на старый.</li><li>Умножь числитель на полученное число.</li><li>Знаменатель станет нужным автоматически.</li></ol><div class="guide-example guide-formula">5/7 к знаменателю 28: 28÷7=4; 5×4=20; ответ 20/28.</div>'},
{title:'Общий знаменатель',body:'<p>Чтобы складывать, вычитать или сравнивать дроби с разными знаменателями, сначала приведи их к одному знаменателю.</p><p>Обычно выбирают наименьшее общее кратное знаменателей.</p><div class="guide-example guide-formula">1/4 и 1/6 → общий знаменатель 12 → 3/12 и 2/12.</div>'},
{title:'НОК знаменателей',body:'<p>НОК — наименьшее число, которое делится на каждый из знаменателей без остатка.</p><div class="guide-example">Для 8 и 12: кратные 8 — 8, 16, 24…; кратные 12 — 12, 24… Значит, НОК = 24.</div><p>Если один знаменатель делится на другой, большим знаменателем уже можно пользоваться как общим.</p>'},
{title:'Сложение дробей',body:'<p>С одинаковыми знаменателями сложи числители, а знаменатель оставь прежним.</p><div class="guide-example guide-formula">2/9 + 4/9 = 6/9 = 2/3</div><p>Если знаменатели разные, сначала приведи дроби к общему знаменателю, затем сложи числители и сократи результат.</p>'},
{title:'Вычитание дробей',body:'<p>С одинаковыми знаменателями вычти числители, знаменатель оставь прежним.</p><div class="guide-example guide-formula">7/10 − 3/10 = 4/10 = 2/5</div><p>При разных знаменателях сначала найди общий знаменатель. Не вычитай знаменатели друг из друга.</p>'},
{title:'Сложение трёх дробей',body:'<p>Если дробей три или больше, общий знаменатель нужен для всех сразу.</p><ol><li>Найди НОК всех знаменателей.</li><li>Преобразуй каждую дробь.</li><li>Сложи числители.</li><li>Сократи ответ.</li></ol><div class="guide-example guide-formula">1/2 + 1/3 + 1/6 = 3/6 + 2/6 + 1/6 = 1</div>'},
{title:'Смешанные числа',body:'<p>Смешанное число состоит из целой части и правильной дроби.</p><div class="guide-example guide-formula">2 3/5 = 2 + 3/5</div><p>Чтобы сложить смешанные числа, можно отдельно сложить целые части и дробные части, а затем перенести целую часть, если дробь стала неправильной.</p>'},
{title:'Неправильная дробь в смешанное число',body:'<p>Раздели числитель на знаменатель. Частное станет целой частью, остаток — новым числителем, знаменатель не изменится.</p><div class="guide-example guide-formula">17/5 = 3 остаток 2 = 3 2/5</div><p>Проверь: 3×5+2=17.</p>'},
{title:'Смешанное число в неправильную дробь',body:'<p>Умножь целую часть на знаменатель, прибавь числитель. Знаменатель оставь прежним.</p><div class="guide-example guide-formula">3 2/7 = (3×7+2)/7 = 23/7</div><div class="guide-tip">Запомни: умножить, прибавить, знаменатель сохранить.</div>'},
{title:'Сложение и вычитание смешанных чисел',body:'<p>Удобный способ — перевести смешанные числа в неправильные дроби, привести к общему знаменателю и выполнить действие.</p><div class="guide-example guide-formula">2 1/3 + 1 1/6 = 7/3 + 7/6 = 14/6 + 7/6 = 21/6 = 3 1/2</div><p>При вычитании, если дробной части не хватает, можно занять одну единицу из целой части.</p>'},
{title:'Выражения со скобками',body:'<p>Сначала выполняй действия в скобках. Затем выполняй оставшиеся действия слева направо, если приоритет одинаковый.</p><div class="guide-example guide-formula">1/2 + (3/4 − 1/4) = 1/2 + 1/2 = 1</div><p>Не забывай приводить дроби к общему знаменателю внутри каждого действия.</p>'},
{title:'Проверка ответа и частые ошибки',body:'<ul><li>Знаменатели при сложении и вычитании не складывают и не вычитают.</li><li>При приведении к общему знаменателю умножают и числитель, и знаменатель.</li><li>После вычислений проверяют, можно ли сократить дробь.</li><li>При сокращении используют один и тот же делитель.</li><li>Знаменатель никогда не равен нулю.</li></ul><div class="guide-tip">Хорошая проверка: умножь полученную дробь на использованный делитель и убедись, что вернулись исходные числа.</div>'}
];
let guideIndex=0;
let multiplyCancellationDone=false,multiplySelected=[],multiplyApplied=[];

function renderGuide(){
 const p=guidePages[guideIndex];document.getElementById('guide-title').textContent=p.title;
 document.getElementById('guide-content').innerHTML=p.body;
 document.getElementById('guide-page-count').textContent=(guideIndex+1)+' / '+guidePages.length;
 document.getElementById('guide-prev').disabled=guideIndex===0;
 document.getElementById('guide-next').disabled=guideIndex===guidePages.length-1;
 document.getElementById('guide-dots').innerHTML=guidePages.map((_,i)=>'<button type="button" class="guide-dot '+(i===guideIndex?'active':'')+'" aria-label="Страница '+(i+1)+'" data-page="'+i+'"></button>').join('');
 document.querySelectorAll('.guide-dot').forEach(b=>b.addEventListener('click',()=>{guideIndex=Number(b.dataset.page);renderGuide();}));
}

document.getElementById('guide-prev').addEventListener('click',()=>{if(guideIndex>0){guideIndex--;renderGuide();}});
document.getElementById('guide-next').addEventListener('click',()=>{if(guideIndex<guidePages.length-1){guideIndex++;renderGuide();}});
renderGuide();
function initFractionTrainer(){fractionSetTopicOptions();generateExample();}
if(typeof ResizeObserver!=='undefined'){
 const guideResizeObserver=new ResizeObserver(()=>{if(pad.style.display==='flex')requestAnimationFrame(resizeCanvas);});
 guideResizeObserver.observe(pad);
}else{
 window.addEventListener('resize',()=>{if(pad.style.display==='flex')requestAnimationFrame(resizeCanvas);});
}
/* Подгоняем холст под реальный размер изменяемого окна */
function resizeCanvas(){
 if(pad.style.display!=='flex'||document.getElementById('pad-canvas-pane').hidden)return;
 const pane=document.getElementById('pad-canvas-wrap'),w=Math.floor(pane.clientWidth),h=Math.floor(pane.clientHeight);
 if(w<=0||h<=0||(canvas.width===w&&canvas.height===h))return;
 const tmp=document.createElement('canvas');tmp.width=canvas.width;tmp.height=canvas.height;
 if(canvas.width&&canvas.height)tmp.getContext('2d').drawImage(canvas,0,0);
 const oldW=canvas.width,oldH=canvas.height;canvas.width=w;canvas.height=h;
 ctx.strokeStyle='#245f91';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
 if(oldW&&oldH)ctx.drawImage(tmp,0,0);
}


initFractionTrainer();
