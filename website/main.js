{
  // Static preview: forms validate and confirm in place; nothing is sent or stored.
  const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const DEMO = 'prototype/index.html';
  const platforms = [
    { id: 'quest', photo: 'device-quest.jpg', alt: 'A man using a white Meta Quest headset and controllers at his desk', name: 'Meta Quest', devices: 'Quest 2, 3, 3S and Pro',
      steps: ['Put on the headset and open <b>Browser</b>.', 'Go to this page and press <b>Open the demo</b>.', 'Press <b>Start in VR</b> and allow the microphone.'],
      tip: 'Point with a controller and pull the trigger, or pinch with your hand.', app: 'App coming to the Meta Horizon Store' },
    { id: 'vision', photo: 'device-vision-pro.jpg', alt: 'A man wearing Apple Vision Pro, pinching his fingers to select', name: 'Apple Vision Pro', devices: 'visionOS 2 or later',
      steps: ['Put it on and open <b>Safari</b>.', 'Go to this page and choose <b>Open the demo</b>.', 'Choose <b>Start in VR</b> and allow the microphone.'],
      tip: 'Look at a button, then pinch your fingers to press it.', app: 'App planned for the App Store' },
    { id: 'pico', photo: 'device-pico.jpg', alt: 'A white Pico headset on a wooden table with its controllers', name: 'Pico', devices: 'Pico 4 and 4 Ultra',
      steps: ['Put on the headset and open the <b>browser</b>.', 'Go to this page and press <b>Open the demo</b>.', 'Press <b>Start in VR</b> and allow the microphone.'],
      tip: 'Point with a controller and pull the trigger.', app: 'App planned for the Pico Store' },
    { id: 'pcvr', photo: 'device-pcvr.jpg', alt: 'A hand holding a black PC VR controller', name: 'PC VR', devices: 'SteamVR headsets on Windows',
      steps: ['Connect your headset and start <b>SteamVR</b>.', 'Open this page in <b>Chrome</b> or <b>Edge</b> on the PC.', 'Open the demo, press <b>Start in VR</b>, then put the headset on.'],
      tip: 'Point with a controller and pull the trigger.', app: 'App planned for Steam' },
    { id: 'laptop', screen: true, photo: 'device-laptop.jpg', alt: 'A woman smiling and talking to her laptop at a table', name: 'Laptop', devices: 'No headset needed',
      steps: ['Press <b>Open the demo</b>. Chrome gives the fullest feedback.', 'Pick a room and a level, then press <b>Start session</b>.', 'Allow the microphone and speak to the room.'],
      tip: 'Drag to look around. Press Space when you finish an answer.' },
    { id: 'phone', screen: true, photo: 'device-phone.jpg', alt: 'A person in a white sweater holding a phone in both hands', name: 'Phone', devices: 'iPhone and Android',
      steps: ['Tap <b>Open the demo</b>.', 'Pick a room and a level, then tap <b>Start session</b>.', 'Allow the microphone and speak to the room.'],
      tip: 'Swipe to look around. Use headphones for sound from each seat.' }
  ];
  const ua = navigator.userAgent;
  const here = /OculusBrowser|Quest/i.test(ua) ? 'quest' : /Pico/i.test(ua) ? 'pico' : /Android|iPhone|iPad|Mobile/i.test(ua) ? 'phone' : 'laptop';

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  document.getElementById('platforms').innerHTML = platforms.map(p => `
    <article class="plat${p.id === here ? ' here' : ''}" aria-labelledby="p-${p.id}">
      <div class="photo"><img src="assets/${p.photo}" width="900" height="600" alt="${esc(p.alt)}" loading="lazy">
        ${p.id === here ? '<span class="pill live">You\u2019re on this now</span>' : ''}</div>
      <div class="title">
        <h3 id="p-${p.id}">${esc(p.name)}</h3>
        <p class="muted small">${esc(p.devices)}</p>
      </div>
      <ol class="use">${p.steps.map(t => `<li><span>${t}</span></li>`).join('')}</ol>
      <p class="tip">${esc(p.tip)}</p>
      <div class="actions">
        <a class="btn ${p.id === here ? 'primary' : 'secondary'}" href="${DEMO}" aria-label="Open the demo, ${esc(p.name)}">Open the demo</a>
        ${p.app ? `<div class="later"><p class="small muted">${esc(p.app)}</p>
        <button class="textbtn" type="button" data-open="${p.id}" aria-expanded="false" aria-controls="${p.id}-form">Notify me<span class="sr"> about the ${esc(p.name)} app</span></button></div>
        <form class="form" id="${p.id}-form" data-form="${p.id}" hidden novalidate>
          <label for="${p.id}-email">Email for the ${esc(p.name)} app</label>
          <input id="${p.id}-email" name="email" type="email" autocomplete="email" required aria-describedby="${p.id}-err">
          <p class="err" id="${p.id}-err" role="alert"></p>
          <div class="row">
            <button class="btn primary" type="submit">Notify me</button>
            <button class="btn secondary" type="button" data-cancel>Cancel</button>
          </div>
          <p class="fine">One email when it's ready. This preview doesn't send or store anything yet.</p>
        </form>
        <p class="done" id="${p.id}-done" hidden role="status">${check}<span></span></p>` : ''}
      </div>
    </article>`).join('');

  // The address is only useful when this page is open on its own, not inside another page.
  if (window.top === window && /^http/.test(location.protocol)) {
    const bar = document.getElementById('address');
    const url = location.origin + location.pathname.replace(/index\.html$/, '');
    bar.querySelector('code').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    bar.hidden = false;
    bar.querySelector('button').addEventListener('click', async e => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; }
      catch (err) { b.textContent = 'Copy it by hand'; }
      setTimeout(() => { b.textContent = 'Copy link'; }, 2500);
    });
  }

  const faqs = [
    ['Do I need a VR headset?', 'No. The demo runs on a laptop or phone, where you drag to look around. A headset makes it feel real, because the room is all around you.'],
    ['Do I have to install anything?', 'Not for the demo. It opens in the browser on your laptop, phone or headset. An app you install from the Meta Horizon Store comes later.'],
    ['Does the headset version work yet?', 'It is an early demo. The controls have been tested in a headset simulator, not yet on every real headset, so some things may feel rough.'],
    ['Who is it for?', 'Anyone who gets nervous in front of people: students with presentations or a thesis defence, job seekers, employees with a pitch, and singers or rappers before a show.'],
    ['How does the audience ask questions?', 'A person in the room raises a hand and asks, in sound that comes from their seat. Harder levels add follow-ups and interruptions.'],
    ['Is the audience real AI?', 'Not yet. Today the questions are written in advance, and some follow-ups react to the length of your answer and words you used. The simulated session shows how it will work once AI listens and answers live.'],
    ['Can I practise in another language?', 'English comes first. More languages are planned for a later update.'],
    ['What happens to my voice recordings?', 'The demo makes no recordings. It listens while you practise to measure pace, filler words and pauses, and to ask follow-up questions. In Chrome, speech may go through the browser’s own recognition service.']
  ];
  const plus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  document.getElementById('faq-list').innerHTML = faqs.map(([q, a]) => `<details><summary>${esc(q)}${plus}</summary><p>${esc(a)}</p></details>`).join('');

  // Inline forms
  const valid = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const openForm = (id, on) => {
    const btn = document.querySelector(`[data-open="${id}"]`);
    const form = document.querySelector(`[data-form="${id}"]`);
    form.hidden = !on;
    btn.hidden = on;
    btn.setAttribute('aria-expanded', String(on));
    if (on) form.querySelector('input').focus(); else btn.focus();
  };
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]');
    if (o) { openForm(o.dataset.open, true); return; }
    const c = e.target.closest('[data-cancel]');
    if (c) openForm(c.closest('form').dataset.form, false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const form = e.target.closest && e.target.closest('form[data-form]');
    if (form) { openForm(form.dataset.form, false); return; }
    const d = e.target.closest && e.target.closest('details[open]');
    if (d) { d.open = false; d.querySelector('summary').focus(); }
  });
  document.addEventListener('submit', e => {
    const form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    const id = form.dataset.form;
    const err = form.querySelector('.err');
    let bad = null, msg = '';
    for (const input of form.querySelectorAll('input')) input.setAttribute('aria-invalid', 'false');
    const org = form.querySelector('[name=org]');
    const email = form.querySelector('[name=email]');
    if (org && !org.value.trim()) { bad = org; msg = 'Enter the name of your university, school or company.'; }
    else if (!email.value.trim()) { bad = email; msg = 'Enter your email address.'; }
    else if (!valid(email.value)) { bad = email; msg = 'That email looks incomplete. Check it has a name, an @ and a domain, like name@university.edu.'; }
    if (bad) { bad.setAttribute('aria-invalid', 'true'); err.textContent = msg; bad.focus(); return; }
    err.textContent = '';
    const done = document.getElementById(`${id}-done`);
    const name = id === 'demo' ? 'demo' : (platforms.find(p => p.id === id) || {}).name;
    done.querySelector('span').textContent = id === 'demo'
      ? `Noted for ${email.value.trim()}. Demo requests open soon. This preview hasn't sent anything yet.`
      : `Noted: ${email.value.trim()} for ${name}. Sign-ups open soon. This preview hasn't sent anything yet.`;
    form.hidden = true;
    done.hidden = false;
    done.setAttribute('tabindex', '-1');
    done.focus();
  });

  // Nav: border on scroll, highlight current section
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const links = [...document.querySelectorAll('.links a')];
  const spy = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      for (const a of links) a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + en.target.id));
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const a of links) { const s = document.querySelector(a.getAttribute('href')); if (s) spy.observe(s); }
}
