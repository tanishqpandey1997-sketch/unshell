// A written preview of the AI conversation. Every answer and follow-up here is prepared; nothing is recorded or sent.
// ask: [who, seat, question, [answer, follow-up, why they asked] x clear / vague / short]
const ROOMS = {
  boardroom: ['Boardroom pitch', 'pitch', [
    ['Investor', 1, 'Who exactly is this for?', [
      ['Careers teams. We start with forty universities in Canada.', 'Why “forty universities in Canada” first, and not schools?', 'You gave a real number, so they test the choice behind it.'],
      ['Basically anyone who wants to get better at speaking.', '“Anyone” is hard to sell to. Who would pay first?', 'You didn’t name one person, so they ask you to.'],
      ['Students.', 'Which students? School, college, or people looking for work?', 'One word leaves them guessing.']]],
    ['Finance lead', 4, 'What if the budget is cut in half?', [
      ['We drop the second city and still launch in March.', 'Launch in March with how many people?', 'You made a clear trade, so they check that it’s possible.'],
      ['I think we’d probably manage somehow.', 'You said “probably”. What would make you certain?', 'They heard the doubt before they heard the plan.'],
      ['We’d be fine.', 'What would you stop doing first?', 'You skipped the reason, so they go looking for it.']]]]],
  classroom: ['Class presentation', 'classtalk', [
    ['Professor', 5, 'What did your project find?', [
      ['Attendance went up when class started an hour later.', 'How did you know it was the “hour later”, and not the exam?', 'A clear finding gets a question about proof.'],
      ['Many interesting things about students.', 'Pick one of those things. What surprised you most?', '“Many things” makes them choose for you.'],
      ['It worked.', 'What worked, and how do you know?', 'They can’t tell what “it” is yet.']]],
    ['Classmate', 2, 'How can we use this ourselves?', [
      ['Move your hardest subject to ten in the morning.', 'What if my hardest subject is fixed at eight?', 'Useful advice makes people try it on their own life.'],
      ['You can apply it in your daily life.', 'Which part of daily life? Give us an example from today.', 'They want something they can picture.'],
      ['Sleep more.', 'How much more? One hour, or three?', 'Short advice needs an amount.']]]]],
  meeting: ['Job interview', 'interview', [
    ['Hiring manager', 2, 'Tell me about a time something went wrong.', [
      ['I sent a client the wrong file. I called within ten minutes and fixed it that day.', 'Why did you call, and not just send an email?', 'You told a real story, so they want to know how you think.'],
      ['There are always challenges, but I handle them.', 'Choose one of those challenges. What did you do?', 'They asked for a story and got a summary.'],
      ['I can’t think of one.', 'Take a moment. What about a deadline you nearly missed?', 'They give you an easier way in.']]],
    ['Team lead', 3, 'Why do you want this role?', [
      ['I want to run a project from the first call to launch. This role does that.', 'What’s the longest project you’ve run so far?', 'You named a goal, so they check how close you are.'],
      ['I’m passionate about growth.', 'Growth in what? What will you be better at in a year?', '“Growth” could mean anything.'],
      ['It’s a good company.', 'Good in what way? What did you read about us?', 'They want to hear that you prepared.']]]]],
  stage: ['Live set', 'liveset', [
    ['Front row', 1, 'Who are you, then?', [
      ['I’m Maya. I wrote this song on a night bus to Lisbon.', 'A night bus to Lisbon? Tell us what happened!', 'One small detail makes a crowd lean in.'],
      ['Just someone who likes music, I guess.', 'You guess? Come on, sell it to us!', 'The crowd is only as sure as you are.'],
      ['Maya.', 'Hi Maya! What are you singing?', 'They’re friendly. They just need more to go on.']]],
    ['Back of the hall', 24, 'Play something we know!', [
      ['After this one. Two minutes, and you’ll know every word.', 'Two minutes! We’re counting!', 'You said yes and kept control of the set.'],
      ['Um, maybe later, if there’s time.', '“Maybe”? Is that a no?', 'A heckler pushes wherever you sound unsure.'],
      ['No.', 'Ouch. So why should we stay?', 'A flat no needs a smile or a promise after it.']]]]]
};
const box = document.getElementById('sim'), host = box.querySelector('.mini'), tag = box.querySelector('.tag'), pane = box.querySelector('.chat');
const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
let room = 'boardroom', qi = 0, three = null, token = 0, seen = false;
const ask = () => ROOMS[room][2][qi];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const said = (who, text, you) => { const p = el('div', 'said' + (you ? ' you' : '')); p.append(el('small', '', who), el('p', '', text)); return p; };
function button(text, cls, fn) { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }

function question(focus) {
  token++;
  const [who, seat, text, answers] = ask();
  tag.textContent = who; three?.set('ask', seat);
  const list = el('div', 'answers');
  list.append(el('p', 'say', 'What do you say?'), ...answers.map((a, i) => button(a[0], 'answer', () => reply(i))));
  pane.replaceChildren(said(who, text), list);
  if (focus) list.querySelector('button').focus({ preventScroll: true });
}
async function reply(i) {
  const me = ++token, [who, seat, text, answers] = ask(), [answer, next, why] = answers[i];
  pane.replaceChildren(said(who, text), said('You', answer, true));
  three?.set('you', seat);
  await wait(1300); if (me !== token) return;
  const dots = el('div', 'said think'); dots.append(el('small', '', who), el('p')); dots.lastChild.innerHTML = '<i></i><i></i><i></i><span class="sr">Thinking about your answer</span>';
  pane.append(dots); three?.set('think', seat);
  await wait(1700); if (me !== token) return;
  dots.replaceWith(said(who, next)); three?.set('reply', seat, i === 0 ? 1 : -1);
  const row = el('div', 'row'), more = button('Next question', 'btn primary', () => { qi = (qi + 1) % 2; question(true); });
  row.append(more, button('Answer differently', 'btn secondary', () => question(true)));
  pane.append(el('p', 'why', why), row);
  more.focus({ preventScroll: true });
}
async function pick(id) {
  room = id; qi = 0;
  box.querySelector('.still').src = `assets/3d/${id}.webp`;
  document.querySelector('.simfoot .go').href = `prototype/index.html?scene=${ROOMS[id][1]}`;
  if (three) { try { await three.show(id, ask()[1]); } catch (e) { host.classList.remove('live'); } if (room !== id) return; }
  question();
}
box.addEventListener('change', (e) => { if (e.target.name === 'sim-room') pick(e.target.value); });
question();
let visible = false;
new IntersectionObserver(async ([e]) => {
  visible = e.isIntersecting;
  three?.run(visible);
  if (!visible || seen) return;
  seen = true;
  try {
    const m = await import('./sim3d.js'), r = await m.createRoom(host, tag);
    await r.show(room, ask()[1]);
    three = r; r.run(visible);
    if (pane.querySelector('.answers')) question();
  } catch (err) { /* the still picture stays */ }
}, { rootMargin: '300px' }).observe(box);
