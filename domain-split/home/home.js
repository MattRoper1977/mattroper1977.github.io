/* Made by Matt — J93 Education Homepage pathway switch (home.js)
 * Progressive enhancement: reveals the flagship pathway switch and filters
 * the three pathway cards without animation, storage, key chords or requests.
 */
(function () {
  'use strict';

  function init() {
    // Use the same catalogue as Resources. Nothing is stored on shared devices.
    var actions = document.querySelector('.home-masthead-actions');
    if (actions && !document.getElementById('home-lesson-search')) {
      var form = document.createElement('form');
      form.className = 'home-lesson-lookup';
      form.action = '/resources/';
      form.method = 'get';
      form.setAttribute('role', 'search');
      form.setAttribute('aria-label', 'Classroom resources');
      var label = document.createElement('label');
      label.htmlFor = 'home-lesson-search';
      label.textContent = 'Find a lesson or pack';
      var field = document.createElement('input');
      field.id = label.htmlFor;
      field.type = 'search';
      field.name = 'q';
      field.maxLength = 200;
      field.autocomplete = 'off';
      field.placeholder = 'Title or subject';
      var submit = document.createElement('button');
      submit.type = 'submit';
      submit.textContent = 'Search';
      var spring = document.createElement('a');
      spring.href = '/spring-1/';
      spring.textContent = 'Spring 1 boards';
      form.append(label, spring, field, submit);
      var lead = document.querySelector('.home-hero-lead');
      (lead || actions).before(form);
      // Give the existing title a quieter second line. Preserve every character.
      var heading = document.getElementById('home-title');
      if (heading && heading.childNodes.length === 1 && heading.firstChild.nodeType === 3) {
        var split = heading.textContent.indexOf(' — ');
        if (split > 0) {
          var subtitle = document.createElement('span');
          subtitle.className = 'home-title-detail';
          subtitle.append(heading.firstChild.splitText(split));
          heading.append(subtitle);
        }
      }
    }

    var sw = document.querySelector('[data-pathway-switch]');
    if (!sw) return;

    var btns = sw.querySelectorAll('[data-pathway-btn]');
    var cards = document.querySelectorAll('[data-pathway-card]');
    if (!btns.length || !cards.length) return;

    function apply(mode) {
      var i, btn, card, match;
      for (i = 0; i < btns.length; i++) {
        btn = btns[i];
        btn.setAttribute(
          'aria-pressed',
          btn.getAttribute('data-pathway-btn') === mode ? 'true' : 'false'
        );
      }
      for (i = 0; i < cards.length; i++) {
        card = cards[i];
        match = mode === 'ALL' || card.getAttribute('data-pathway-card') === mode;
        if (match) {
          card.removeAttribute('hidden');
        } else {
          card.setAttribute('hidden', '');
        }
      }
    }

    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          apply(btn.getAttribute('data-pathway-btn') || 'ALL');
        });
      })(btns[i]);
    }

    apply('ALL');
    sw.removeAttribute('hidden');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
