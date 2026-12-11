const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

// Mobile menu
const menu = $('.menu'), nav = $('#nav');
function setMenu(open) {
  menu.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

// Gauges: draw the dial, ticks and needle
$$('[data-gauge]').forEach((svg) => {
  const at = (deg, r) => {
    const t = deg * Math.PI / 180;
    return `${(100 + Math.sin(t) * r).toFixed(2)} ${(100 - Math.cos(t) * r).toFixed(2)}`;
  };
  const arc = (from, to, r, color, width) =>
    `<path d="M${at(from, r)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to, r)}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
  let out = arc(-135, 135, 96, '#ffffff1f', 1) + arc(-135, 70, 88, '#00D9FF', 2) + arc(90, 135, 88, '#FF6B2C', 6);
  for (let i = 0; i <= 54; i++) {
    const deg = -135 + i * 5, major = i % 6 === 0;
    out += `<path d="M${at(deg, 82)}L${at(deg, major ? 73 : 78)}" stroke="${major ? '#F2F4F7' : '#929BA655'}" stroke-width="${major ? 1.5 : .8}"/>`;
    if (major) {
      const [x, y] = at(deg, 66).split(' ');
      out += `<text x="${x}" y="${+y + 3}" text-anchor="middle">${i / 6}</text>`;
    }
  }
  out += `<g class="needle"><path d="M${at(0, 94)}L${at(0, 70)}" stroke="#FF6B2C" stroke-width="3" stroke-linecap="round"/></g>`;
  svg.innerHTML = out;
});

// Scroll reveals, plus the sweep on the "Beyond the Code" dial
document.documentElement.classList.add('js');
const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
  if (!entry.isIntersecting) return;
  const el = entry.target;
  el.classList.add('in');
  const needle = el.querySelector('.speedo .needle, :scope > .needle') || (el.matches('.speedo') && el.querySelector('.needle'));
  if (needle) needle.style.transform = 'rotate(55deg)';
  const speed = el.querySelector('[data-speed]');
  if (speed) {
    const start = performance.now();
    (function count(now) {
      const p = calm ? 1 : Math.min(1, Math.max(0, now - start) / 1800);
      speed.textContent = Math.round(180 * (1 - (1 - p) ** 3));
      if (p < 1) requestAnimationFrame(count);
    })(start);
  }
  seen.unobserve(el);
}), { threshold: 0.12 });
$$('.reveal').forEach((el) => seen.observe(el));

// Active section and progress line
const links = [...$$('.topbar nav a')];
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  $('.progress').style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  let current = links[0];
  links.forEach((a) => {
    if ($(a.getAttribute('href')).getBoundingClientRect().top <= innerHeight * 0.4) current = a;
  });
  if (max > 0 && scrollY >= max - 2) current = links[links.length - 1];
  links.forEach((a) => a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Hero tachometer: idle, pull through the gears, then settle
const tacho = $('.cluster .needle'), lamps = [...$$('.shift i')];
let onScreen = true;
new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; }).observe($('.dash'));
function show(rpm) {
  tacho.style.transform = `rotate(${-135 + rpm * 30}deg)`;
  lamps.forEach((l, i) => l.classList.toggle('on', i < Math.round((rpm / 8) * lamps.length)));
}
tacho.style.transition = 'none';
if (calm) {
  show(1);
} else {
  // [seconds, rpm x1000 reached at the end of that step]
  const drive = [[1.8, 1], [1.4, 7.2], [0.25, 4.4], [1.3, 7], [0.25, 4.8], [1.5, 6.6], [1.6, 1]];
  let step = 0, from = 0, elapsed = 0, last = performance.now(), rpm = 0, kick = 0, lastY = scrollY;
  (function run(now) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    elapsed += dt;
    const [length, to] = drive[step];
    const p = Math.min(1, elapsed / length);
    const target = from + (to - from) * p * (2 - p);
    if (p === 1) { from = to; elapsed = 0; step = (step + 1) % drive.length; }
    kick = Math.min(2, kick * 0.94 + Math.abs(scrollY - lastY) * 0.006);
    lastY = scrollY;
    rpm += (Math.min(8.4, target + kick) - rpm) * Math.min(1, dt * 14);
    if (onScreen) show(Math.max(0, rpm + Math.sin(now / 37) * 0.04 + Math.sin(now / 91) * 0.06));
    requestAnimationFrame(run);
  })(last);
}

// Terminal line
const typed = $('[data-type]');
const lines = ['building web apps', 'experimenting with ESP32', 'learning full-stack development', 'exploring new technology'];
if (!calm) {
  let line = 0, n = lines[0].length, dir = -1;
  (function type() {
    let wait = dir > 0 ? 70 : 35;
    if (onScreen) {
      n += dir;
      typed.textContent = lines[line].slice(0, n);
      if (n <= 0) { dir = 1; line = (line + 1) % lines.length; }
      else if (n >= lines[line].length) { dir = -1; wait = 2200; }
    }
    setTimeout(type, wait);
  })();
}

// Project details
$$('[data-open]').forEach((btn) => btn.addEventListener('click', () => document.getElementById(btn.dataset.open).showModal()));
$$('[data-close]').forEach((btn) => btn.addEventListener('click', () => btn.closest('dialog').close()));
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

// Contact form: send in the page and report the result.
// If Formspree refuses in-page sending (for example it wants a CAPTCHA), fall back to the normal form post.
const form = $('#contact-form'), feedback = $('.feedback'), send = form.querySelector('[type=submit]');
function say(text, error) {
  feedback.textContent = text;
  feedback.classList.toggle('error', !!error);
}
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  send.disabled = true;
  say('Sending…');
  try {
    const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
    if (res.ok) {
      form.reset();
      say("Thanks, your message was sent. I'll get back to you.");
    } else if (res.status === 422) {
      say('Please check your details and try again.', true);
    } else if (res.status === 403) {
      HTMLFormElement.prototype.submit.call(form);
    } else {
      say("Your message wasn't sent. Please try again later or email me directly.", true);
    }
  } catch {
    say("Couldn't connect. Check your internet or email me directly.", true);
  }
  send.disabled = false;
});

$('[data-year]').textContent = new Date().getFullYear();
