// Photo gallery on Poznaj nas: appearance on scroll and a full-screen view. Without this script the photos are visible
// and each one opens as an ordinary link. Texts (button labels) come from data- attributes of the list.
(function(){
  var list = document.querySelector('.pn-gal');
  if (!list) return;
  var items = Array.prototype.slice.call(list.querySelectorAll('li'));
  var links = items.map(function(li){ return li.querySelector('a'); });

  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function(entries){
      entries.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -40px 0px' });
    list.classList.add('is-reveal');
    // phone: the row appears as a whole, so photos waiting to the right are not blank while swiping
    if (window.matchMedia('(max-width:600px)').matches) {
      var row = new IntersectionObserver(function(entries){
        if (entries[0].isIntersecting) { items.forEach(function(li){ li.classList.add('is-in'); }); row.disconnect(); }
      });
      row.observe(list);
    } else {
      items.forEach(function(li, i){ li.style.transitionDelay = (i % 4) * 80 + 'ms'; seen.observe(li); });
    }
  }

  // computer / tablet: show three rows and a button for the rest
  var more = list.parentNode.querySelector('.pn-gal-more');
  if (more && list.dataset.all && items.length > 9) {
    var all = document.createElement('button');
    all.type = 'button'; all.className = 'pn-gal-all'; all.textContent = list.dataset.all;
    all.addEventListener('click', function(){ list.classList.remove('is-collapsed'); all.remove(); links[9].focus({ preventScroll: true }); });
    list.classList.add('is-collapsed');
    more.insertBefore(all, more.firstChild);
  }

  var box, img, count, current = 0, opener = null, startX = null;
  function make(cls, label, text, onClick){
    var b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label); b.textContent = text;
    b.addEventListener('click', function(e){ e.stopPropagation(); onClick(); });
    return b;
  }
  function build(){
    box = document.createElement('div');
    box.className = 'pn-lb'; box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', list.dataset.title || '');
    img = document.createElement('img');
    count = document.createElement('div'); count.className = 'pn-lb-count';
    box.appendChild(img);
    box.appendChild(count);
    box.appendChild(make('pn-lb-close', list.dataset.close || 'Close', '✕', close));
    box.appendChild(make('pn-lb-prev', list.dataset.prev || 'Previous', '‹', function(){ show(current - 1); }));
    box.appendChild(make('pn-lb-next', list.dataset.next || 'Next', '›', function(){ show(current + 1); }));
    box.addEventListener('click', function(e){ if (e.target === box) close(); });
    box.addEventListener('touchstart', function(e){ startX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function(e){
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX; startX = null;
      if (Math.abs(dx) > 40) show(current + (dx < 0 ? 1 : -1));
    }, { passive: true });
    document.body.appendChild(box);
  }
  function show(i){
    current = (i + links.length) % links.length;
    img.src = links[current].getAttribute('href');
    img.alt = links[current].querySelector('img').alt;
    count.textContent = (current + 1) + ' / ' + links.length;
  }
  function open(i){
    if (!box) build();
    opener = links[i];
    show(i);
    box.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    box.querySelector('.pn-lb-close').focus();
  }
  function close(){
    box.hidden = true;
    document.documentElement.style.overflow = '';
    if (opener) opener.focus();
  }
  links.forEach(function(a, i){
    a.addEventListener('click', function(e){
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); open(i);
    });
  });
  document.addEventListener('keydown', function(e){
    if (!box || box.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(current - 1);
    else if (e.key === 'ArrowRight') show(current + 1);
    else if (e.key === 'Tab') { // keep focus inside the dialog
      var b = Array.prototype.slice.call(box.querySelectorAll('button')), n = b.indexOf(document.activeElement);
      e.preventDefault(); b[(n + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus();
    }
  });
})();
