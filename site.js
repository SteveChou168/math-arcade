(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var C = JSON.parse($('copy').textContent), T = C.t;
  var fill = function (s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); };
  var rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HP = 3, HEARTS = 3, CAST = 14000;
  var bricks = Array.prototype.slice.call($('picks').children);
  var game = { world: 0, hp: HP, hearts: HEARTS, cast: 0, started: false, busy: false, over: false, answer: 15, heal: false, healed: false };

  /* ---- sound: nothing is fetched until it is asked for ---- */
  var sound = { on: false, song: null, fx: {} };
  function playSong() {
    if (sound.song) sound.song.pause();
    sound.song = null;
    if (!sound.on) return;
    var song = sound.song = new Audio(C.assets + 'audio/' + C.worlds[game.world].id + '.m4a');
    song.loop = true; song.volume = .35;
    song.play().catch(function () { if (sound.song === song) setSound(false); });
  }
  function fx(name) {
    if (!sound.on) return;
    var a = sound.fx[name] || (sound.fx[name] = new Audio(C.assets + 'audio/' + name + '.m4a'));
    a.currentTime = 0; a.volume = .7; a.play().catch(function () {});
  }
  function setSound(on) {
    sound.on = on;
    $('sound').classList.toggle('on', on);
    $('sound').textContent = C.sound[on ? 1 : 0];
    playSong();
  }
  $('sound').addEventListener('click', function () { setSound(!sound.on); });
  document.addEventListener('visibilitychange', function () {
    if (!sound.on || !sound.song || game.over) return;
    if (document.hidden) sound.song.pause(); else sound.song.play().catch(function () {});
  });

  /* ---- the fight ---- */
  /* The operations each world teaches; subtraction is the healing spell, as in the app. */
  function question() {
    var a, b, c;
    if (game.hearts < HEARTS && !game.healed) {
      a = rnd(9, 20 + game.world * 15); b = rnd(2, a - 2);
      return { text: a + ' − ' + b, answer: a - b, spell: T.sub, heal: true };
    }
    switch (C.worlds[game.world].id) {
      case 'forest': a = rnd(4, 12); b = rnd(3, 20 - a); return { text: a + ' + ' + b, answer: a + b, spell: T.add };
      case 'sea': a = rnd(3, 9); b = rnd(3, 9); return { text: a + ' × ' + b, answer: a * b, spell: T.mul };
      case 'inferno': a = rnd(3, 9); b = rnd(4, 12); return { text: a * b + ' ÷ ' + a, answer: b, spell: T.div };
      case 'frost': a = rnd(2, 9); b = rnd(2, 6); c = rnd(3, 6); return { text: '(' + a + ' + ' + b + ') × ' + c, answer: (a + b) * c, spell: T.mix };
      default: a = rnd(6, 12); b = rnd(6, 9); c = rnd(11, 34); return { text: a + ' × ' + b + ' − ' + c, answer: a * b - c, spell: T.mix };
    }
  }
  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) { var j = rnd(0, i), x = list[i]; list[i] = list[j]; list[j] = x; }
    return list;
  }
  /* One wrong choice shares the last digit, so the ending alone never gives it away. */
  function options(n) {
    var set = [n, n > 10 && Math.random() < .5 ? n - 10 : n + 10];
    shuffle([1, -1, 2, -2, 3, -3, 4, 5]).forEach(function (d) { if (set.length < 4 && n + d > 0 && set.indexOf(n + d) < 0) set.push(n + d); });
    return shuffle(set);
  }
  function ask() {
    if (game.over) return;
    var q = question();
    while (q.text === game.text) q = question();
    game.text = q.text; game.answer = q.answer; game.heal = !!q.heal; game.busy = false;
    $('ask').innerHTML = q.text + ' = <em>?</em>';
    $('spell').textContent = q.spell;
    $('spell').classList.toggle('heal', game.heal);
    var picks = options(q.answer);
    bricks.forEach(function (b, i) { b.className = 'brick'; b.textContent = picks[i]; });
  }
  function hearts() {
    Array.prototype.forEach.call($('hearts').children, function (h, i) { h.classList.toggle('gone', i >= game.hearts); });
    $('hearts').setAttribute('aria-label', fill(C.hearts, { n: game.hearts }));
  }
  function meters() {
    $('hp').style.transform = 'scaleX(' + game.hp / HP + ')';
    $('cast').style.transform = 'scaleX(' + Math.min(1, game.cast) + ')';
  }
  function move(node, frames, ms) { return calm || !node.animate ? null : node.animate(frames, { duration: ms, easing: 'ease-out' }); }
  function enter(world) {
    var w = C.worlds[world], next = C.worlds[world + 1];
    game.world = world; game.hp = HP; game.cast = 0;
    $('scene').style.backgroundImage = 'url(' + C.assets + 'world/' + w.id + '.webp)';
    $('world').textContent = w.name;
    $('floors').textContent = fill(C.floor, { f: w.floors });
    $('mobname').textContent = w.mob;
    $('mob').src = C.assets + 'mob/' + w.id + '.webp';
    move($('scene'), [{ opacity: .2 }, { opacity: 1 }], 500);
    move($('mob'), [{ transform: 'translateX(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 450);
    meters(); playSong();
    if (next && game.started) ['world/', 'mob/'].forEach(function (p) { new Image().src = C.assets + p + next.id + '.webp'; });
  }
  /* The answer itself is the projectile. */
  function throwAnswer(from, to, text, done) {
    if (calm || !from.animate) return done();
    var a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), n = document.createElement('b');
    n.className = 'fly'; n.textContent = text; n.style.left = n.style.top = 0;
    n.setAttribute('aria-hidden', 'true');
    document.body.appendChild(n);
    var w = n.offsetWidth, x0 = a.left + a.width / 2 - w / 2, y0 = a.top, x1 = b.left + b.width / 2 - w / 2, y1 = b.top + b.height / 2 - 20;
    n.animate([
      { transform: 'translate(' + x0 + 'px,' + y0 + 'px)' },
      { transform: 'translate(' + (x0 + x1) / 2 + 'px,' + (Math.min(y0, y1) - 40) + 'px) scale(1.5)' },
      { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(1.2)' }
    ], { duration: 340, easing: 'ease-in', fill: 'both' });
    setTimeout(function () { n.remove(); done(); }, 340);
  }
  function lose(message) {
    game.hearts--; game.cast = 0; game.healed = false;
    hearts(); meters(); fx('hurt');
    move($('mob'), [{ transform: 'none' }, { transform: 'translateX(-35%)' }, { transform: 'none' }], 320);
    move($('knight'), [{ transform: 'none' }, { transform: 'translateX(-14px) rotate(-5deg)' }, { transform: 'none' }], 320);
    $('say').textContent = message;
    if (game.hearts > 0) return true;
    game.busy = true;
    setTimeout(function () { finish(false); }, 1100);
    return false;
  }
  function solved() { $('ask').innerHTML = game.text + ' = <em>' + game.answer + '</em>'; }
  function strike(button) {
    if (game.busy || game.over) return;
    game.started = game.busy = true;
    solved();
    if (Number(button.textContent) !== game.answer) {
      button.classList.add('no');
      bricks.forEach(function (b) { if (Number(b.textContent) === game.answer) b.classList.add('yes'); });
      if (lose(fill(T.wrong, { a: game.answer }))) setTimeout(ask, 1700);
      return;
    }
    button.classList.add('yes');
    if (game.heal) {
      return throwAnswer(button, $('knight'), '+1', function () {
        game.hearts = Math.min(HEARTS, game.hearts + 1); game.healed = true;
        hearts(); fx('hit'); $('say').textContent = T.heal; setTimeout(ask, 500);
      });
    }
    move($('knight'), [{ transform: 'none' }, { transform: 'translateX(18px) rotate(4deg)' }, { transform: 'none' }], 300);
    throwAnswer(button, $('mob'), game.answer, function () {
      game.hp--; game.cast = Math.max(0, game.cast - .35); game.healed = false;
      meters(); fx(game.hp ? 'hit' : 'crit');
      if (game.hp > 0) {
        move($('mob'), [{ transform: 'none', filter: 'brightness(2)' }, { transform: 'translateX(14px) rotate(4deg)', filter: 'brightness(1.4)' }, { transform: 'none', filter: 'brightness(1)' }], 280);
        $('say').textContent = T.hit;
        return setTimeout(ask, 480);
      }
      fx('down');
      var mob = $('mob'), now = C.worlds[game.world], next = C.worlds[game.world + 1];
      move(mob, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(30%) rotate(14deg) scale(.7)', opacity: 0 }], 420);
      mob.style.opacity = 0;
      if (next) $('say').textContent = fill(T.next, { m: now.mob, w: next.name });
      setTimeout(function () {
        mob.style.opacity = '';
        if (next) { enter(game.world + 1); ask(); } else finish(true);
      }, 900);
    });
  }
  function finish(won) {
    game.over = true; game.won = won;
    if (sound.song) sound.song.pause();
    fx(won ? 'win' : 'lose');
    $('overh').textContent = won ? T.winH : T.loseH;
    $('overp').textContent = won ? T.winP : T.loseP;
    $('again').textContent = won ? T.again : T.retry;
    $('stage').inert = $('quiz').inert = true;
    $('over').hidden = false;
    $('again').focus({ preventScroll: true });
  }
  $('again').addEventListener('click', function () {
    $('over').hidden = true;
    $('stage').inert = $('quiz').inert = false;
    game.over = game.started = false; game.hearts = HEARTS; game.healed = false;
    hearts(); enter(game.won ? 0 : game.world); ask();
    $('say').textContent = T.start;
    bricks[0].focus({ preventScroll: true });
  });
  bricks.forEach(function (b) { b.addEventListener('click', function () { strike(b); }); });

  /* The enemy only casts while someone is playing and looking. */
  var seen = true, last = 0;
  new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; }, { threshold: .5 }).observe($('stage'));
  function tick(now) {
    var dt = Math.min(100, now - last); last = now;
    if (game.started && !game.busy && !game.over && seen) {
      game.cast += dt / CAST;
      if (game.cast >= 1 && lose(T.cast)) ask();
      meters();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  ask();

  /* ---- the trailer has its own music ---- */
  var film = $('trailer');
  film.addEventListener('play', function () { if (sound.song) sound.song.pause(); });
  ['pause', 'ended'].forEach(function (e) {
    film.addEventListener(e, function () { if (sound.on && sound.song && !game.over) sound.song.play().catch(function () {}); });
  });

  /* ---- ten cards: the app's odds (27 common, 12 rare, 6 epic, 3 legendary), and never ten commons in a row ---- */
  var D = C.draw, deck = Array.prototype.slice.call($('deck').querySelectorAll('.flip')), owned = {};
  var FROM = [0, 27, 39, 45, 48];
  function roll() { var r = Math.random() * 100; return r < 1 ? 3 : r < 5 ? 2 : r < 25 ? 1 : 0; }
  function load(id) {
    return new Promise(function (ok) { var i = new Image(); i.onload = i.onerror = function () { ok(i); }; i.alt = ''; i.src = C.assets + 'card/' + id + '.webp'; });
  }
  $('pull').addEventListener('click', function () {
    var button = this, tiers = deck.map(roll);
    if (!Math.max.apply(null, tiers)) { do { tiers[9] = roll(); } while (!tiers[9]); }
    var picks = tiers.map(function (t) { return { t: t, card: C.cards[rnd(FROM[t], FROM[t + 1] - 1)] }; });
    button.disabled = true;
    $('tally').textContent = '';
    deck.forEach(function (d) { d.classList.remove('open'); });
    fx('flip');
    var turned = new Promise(function (ok) { setTimeout(ok, calm ? 0 : 450); });
    Promise.all(picks.map(function (p) { return load(p.card[0]); }).concat(turned)).then(function (images) {
      picks.forEach(function (p, i) {
        var face = deck[i].lastElementChild, name = document.createElement('b');
        name.textContent = p.card[1];
        name.setAttribute('aria-label', p.card[1] + ', ' + D.rarity[p.t]);
        face.replaceChildren(images[i], name);
        deck[i].className = 'flip r' + p.t;
        owned[p.card[0]] = true;
        setTimeout(function () {
          deck[i].classList.add('open');
          if (p.t) fx(['', 'rare', 'epic', 'legendary'][p.t]);
        }, calm ? 0 : 130 * i + (p.t > 1 ? 250 : 0));
      });
      setTimeout(function () {
        var best = picks.reduce(function (a, b) { return b.t > a.t ? b : a; });
        $('tally').textContent = fill(D.best, { r: D.rarity[best.t], c: best.card[1] }) + '\n' + fill(D.tally, { n: Object.keys(owned).length });
        button.textContent = D.again;
        button.disabled = false;
      }, calm ? 0 : 1900);
    });
  });

  /* ---- times table ---- */
  var grid = $('grid'), cells = {}, heads = grid.querySelectorAll('thead th'), rows = grid.querySelectorAll('tbody th'), at = null;
  grid.querySelectorAll('button').forEach(function (b) { cells[b.dataset.r + ',' + b.dataset.k] = b; });
  function each(fn) { Object.keys(cells).forEach(function (id) { fn(cells[id], +cells[id].dataset.r, +cells[id].dataset.k); }); }
  function read(big, small) { $('readout').children[0].textContent = big; $('readout').children[1].textContent = small || ''; }
  function show(r, k) {
    var b = cells[r + ',' + k], hidden = grid.classList.contains('masked') && at !== b && !b.classList.contains('seen');
    (at || cells['1,1']).tabIndex = -1;
    at = b; b.tabIndex = 0;
    each(function (c, i, j) {
      c.classList.toggle('on', c === b);
      c.classList.toggle('path', c !== b && ((i === r && j < k) || (j === k && i < r)));
      c.classList.toggle('twin', c !== b && !hidden && i === k && j === r);
    });
    heads.forEach(function (h, i) { h.classList.toggle('on', i === k); });
    rows.forEach(function (h, i) { h.classList.toggle('on', i + 1 === r); });
    if (hidden) return read(r + ' × ' + k + ' = ?', C.table.ask);
    b.classList.add('seen');
    read(r + ' × ' + k + ' = ' + r * k, fill(r === k ? C.table.square : C.table.swap, { a: r, b: k, p: r * k }));
  }
  grid.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(+b.dataset.r, +b.dataset.k); });
  grid.addEventListener('keydown', function (e) {
    var step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key], b = e.target.closest('button');
    if (!step || !b) return;
    var next = cells[(+b.dataset.r + step[0]) + ',' + (+b.dataset.k + step[1])];
    e.preventDefault();
    if (next) { show(+next.dataset.r, +next.dataset.k); next.focus(); }
  });
  $('hide').addEventListener('click', function () {
    var on = grid.classList.toggle('masked');
    this.setAttribute('aria-pressed', on);
    this.textContent = on ? C.table.show : C.table.hide;
    each(function (c) { c.classList.remove('seen', 'on', 'path', 'twin'); });
    heads.forEach(function (h) { h.classList.remove('on'); });
    rows.forEach(function (h) { h.classList.remove('on'); });
    if (at) at.tabIndex = -1;
    cells['1,1'].tabIndex = 0;
    at = null; read(C.table.pick);
  });

  var menu = document.querySelector('.menu');
  document.addEventListener('click', function (e) { if (!menu.contains(e.target) || e.target.closest('a')) menu.open = false; });

  /* On a phone the download button follows once the first one has gone, but never over the table. */
  var inView = {}, watch = new IntersectionObserver(function (e) {
    e.forEach(function (x) { inView[x.target.className] = x.isIntersecting; });
    document.querySelector('.dock').classList.toggle('on', !inView.hero && !inView.end && !inView.table);
  });
  watch.observe(document.querySelector('.hero'));
  watch.observe(document.querySelector('.end'));
  watch.observe(document.querySelector('.table'));
})();
