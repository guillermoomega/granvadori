// Menú móvil
const toggle = document.querySelector('.nav-toggle');
const links = document.querySelector('.nav-links');

if (toggle && links) {
  toggle.addEventListener('click', () => {
    const abierto = links.classList.toggle('abierto');
    toggle.setAttribute('aria-expanded', abierto ? 'true' : 'false');
  });
  links.querySelectorAll('a').forEach(a =>
    a.addEventListener('click', () => {
      links.classList.remove('abierto');
      toggle.setAttribute('aria-expanded', 'false');
    })
  );
}

// Carruseles
document.querySelectorAll('.carrusel').forEach(initCarrusel);

function initCarrusel(carrusel) {
  const pista = carrusel.querySelector('.carrusel-pista');
  const imgs = carrusel.querySelectorAll('.carrusel-img');
  const dotsWrap = carrusel.querySelector('.carrusel-dots');
  const ant = carrusel.querySelector('.carrusel-ant');
  const sig = carrusel.querySelector('.carrusel-sig');
  if (!imgs.length) return;

  imgs.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'carrusel-dot' + (i === 0 ? ' activo' : '');
    dot.setAttribute('aria-label', 'Foto ' + (i + 1));
    dot.addEventListener('click', () => goTo(i));
    dotsWrap.appendChild(dot);
  });

  const dots = dotsWrap.querySelectorAll('.carrusel-dot');

  function goTo(i) {
    pista.scrollTo({ left: pista.offsetWidth * i, behavior: 'smooth' });
  }

  function syncDots() {
    const i = Math.round(pista.scrollLeft / pista.offsetWidth);
    dots.forEach((d, j) => d.classList.toggle('activo', j === i));
  }

  ant.addEventListener('click', () => {
    const i = Math.round(pista.scrollLeft / pista.offsetWidth);
    goTo(Math.max(0, i - 1));
  });
  sig.addEventListener('click', () => {
    const i = Math.round(pista.scrollLeft / pista.offsetWidth);
    goTo(Math.min(imgs.length - 1, i + 1));
  });

  pista.addEventListener('scroll', syncDots, { passive: true });
}

// Reveal on scroll (respeta prefers-reduced-motion vía CSS)
const observer = new IntersectionObserver(
  entries => entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      observer.unobserve(e.target);
    }
  }),
  { threshold: 0.12 }
);
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

// Tracking WhatsApp — GA4
document.querySelectorAll('a[href*="wa.me"]').forEach(function(link) {
  link.addEventListener('click', function() {
    if (typeof gtag === 'function') {
      gtag('event', 'contacto_whatsapp', {
        event_category: 'engagement',
        event_label: link.href
      });
    }
  });
});

// Agenda / próximo evento — fetch a n8n, con fallback a los datos hardcodeados del HTML
async function fetchEventosGV() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch('https://n8ngv-n8n.snjbsa.easypanel.host/webhook/eventos-gv', { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Descripción de eventos: texto de Airtable con formato mínimo.
// Renglón = párrafo; "- " = lista; "Título:" al inicio va en negrita (solo, queda como subtítulo);
// *texto* (WhatsApp) o **texto** (texto enriquecido de Airtable) = negrita; _texto_ = cursiva.
function escaparHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatoEnLinea(html) {
  return html
    .replace(/\\([*_#.\-])/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(\S(?:.*?\S)?)\*/g, '<strong>$1</strong>')
    .replace(/(^|\s)_(\S(?:.*?\S)?)_(?=$|\s|[.,;:!?])/g, '$1<em>$2</em>');
}

function descripcionHtml(texto) {
  const bloques = [];
  let lista = null;
  (texto || '').split(/\r?\n/).forEach(linea => {
    const l = linea.trim();
    const item = l.match(/^(?:[-*•]|\d+\.)\s+(.*)$/);
    if (item) {
      if (!lista) { lista = []; bloques.push({ lista }); }
      lista.push(item[1]);
      return;
    }
    lista = null;
    if (l) bloques.push({ linea: l.replace(/^#+\s*/, '') });
  });
  return bloques.map(b => {
    if (b.lista) return '<ul>' + b.lista.map(i => `<li>${formatoEnLinea(escaparHtml(i))}</li>`).join('') + '</ul>';
    const html = escaparHtml(b.linea);
    const titulo = html.match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ][^:*_\d]{0,40}):(?:\s+(.*))?$/);
    if (titulo && !titulo[2]) return `<p class="agenda-desc-titulo">${titulo[1]}</p>`;
    if (titulo) return `<p><strong>${titulo[1]}:</strong> ${formatoEnLinea(titulo[2])}</p>`;
    return `<p>${formatoEnLinea(html)}</p>`;
  }).join('');
}

function descripcionPlana(texto) {
  return (texto || '')
    .replace(/\\([*_#.\-])/g, '$1')
    .replace(/\*\*?(.+?)\*\*?/g, '$1')
    .replace(/^\s*(?:[-*•]|\d+\.|#+)\s+/gm, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

function pintarAgendaEvento(root, ev, opciones) {
  opciones = opciones || {};
  const fecha = root.querySelector('.agenda-fecha');
  if (fecha) fecha.textContent = ev.hora ? `${ev.dia_fecha_texto} · ${ev.hora} hs` : ev.dia_fecha_texto;
  const h3 = root.querySelector('h3');
  if (h3) h3.textContent = ev.titulo;
  const sub = root.querySelector('.agenda-sub');
  if (sub) { if (ev.subtitulo) sub.textContent = ev.subtitulo; else sub.remove(); }
  const desc = root.querySelector('.agenda-descripcion');
  if (desc) desc.innerHTML = descripcionHtml(ev.descripcion);
  const precio = root.querySelector('.agenda-precio');
  if (precio) {
    if (ev.precio) precio.querySelector('strong').textContent = `$${Number(ev.precio).toLocaleString('es-AR')} por persona`;
    else precio.remove();
  }
  const img = root.querySelector('.agenda-flyer img');
  const link = root.querySelector('.agenda-flyer a');
  const imagenes = ev.imagenes && ev.imagenes.length ? ev.imagenes : (ev.imagen ? [ev.imagen] : []);
  if (imagenes.length > 1) {
    // Varias fotos: carrusel con un link por foto para abrirla completa
    const flyer = root.querySelector('.agenda-flyer');
    if (flyer) {
      flyer.innerHTML = `<div class="carrusel"><div class="carrusel-pista"></div>
        <button type="button" class="carrusel-btn carrusel-ant" aria-label="Anterior">&#8249;</button>
        <button type="button" class="carrusel-btn carrusel-sig" aria-label="Siguiente">&#8250;</button>
        <div class="carrusel-dots"></div></div>`;
      const pista = flyer.querySelector('.carrusel-pista');
      imagenes.forEach((src, i) => {
        const a = document.createElement('a');
        a.className = 'carrusel-item';
        a.href = src; a.target = '_blank'; a.rel = 'noopener';
        a.setAttribute('aria-label', `Abrir la foto ${i + 1} de ${ev.titulo}`);
        const im = document.createElement('img');
        im.className = 'carrusel-img';
        im.loading = i === 0 ? 'eager' : 'lazy';
        // La portada (primera foto) define la proporción del carrusel; las demás se encajan adentro
        if (i === 0) im.addEventListener('load', () => {
          if (im.naturalWidth && im.naturalHeight) pista.style.aspectRatio = `${im.naturalWidth} / ${im.naturalHeight}`;
        });
        im.src = src;
        im.alt = `${ev.titulo} (foto ${i + 1} de ${imagenes.length})`;
        a.appendChild(im);
        pista.appendChild(a);
      });
      initCarrusel(flyer.querySelector('.carrusel'));
    }
  } else {
    if (img && imagenes[0]) { img.src = imagenes[0]; img.alt = ev.titulo; }
    if (link) { if (imagenes[0]) link.href = imagenes[0]; else link.remove(); }
  }
  if (opciones.conAcciones === false) {
    const acciones = root.querySelector('.agenda-acciones');
    if (acciones) acciones.remove();
    const aviso = root.querySelector('.agenda-aviso');
    if (aviso) aviso.remove();
  } else {
    const btnWa = root.querySelector('.agenda-acciones a.btn-primario');
    if (btnWa) btnWa.href = ev.whatsapp_link;
  }
}

function clonarPlantillaEvento() {
  const tpl = document.getElementById('tpl-agenda-evento');
  return tpl ? tpl.content.firstElementChild.cloneNode(true) : null;
}

function inyectarJsonLd(eventos) {
  const script = document.querySelector('script[type="application/ld+json"]');
  if (!script || !eventos.length) return;
  // La hora puede ser un rango de ingreso ("21:00-23:00"): para schema.org se usa la hora de inicio.
  const horaInicio = h => { const m = String(h || '').match(/(\d{1,2}):(\d{2})/); return m ? m[1].padStart(2, '0') + ':' + m[2] : '21:00'; };
  const toEvent = ev => ({
    "@context": "https://schema.org",
    "@type": "Event",
    "name": ev.titulo,
    "description": descripcionPlana(ev.descripcion),
    "startDate": `${ev.fecha}T${horaInicio(ev.hora)}:00-03:00`,
    "eventStatus": "https://schema.org/EventScheduled",
    "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
    "location": {
      "@type": "Place", "name": "Gran Vadori",
      "address": { "@type": "PostalAddress", "streetAddress": "Ruta E96, Km 24", "addressLocality": "Falda del Carmen", "addressRegion": "Córdoba", "addressCountry": "AR" }
    },
    "image": ev.imagen,
    "offers": { "@type": "Offer", "price": String(ev.precio || 0), "priceCurrency": "ARS", "availability": "https://schema.org/InStock", "url": "https://granvadori.com.ar/agenda.html" },
    "organizer": { "@type": "Organization", "name": "Gran Vadori", "url": "https://granvadori.com.ar/" }
  });
  script.textContent = JSON.stringify(eventos.length === 1 ? toEvent(eventos[0]) : { "@context": "https://schema.org", "@graph": eventos.map(toEvent) });
}

(async () => {
  const data = await fetchEventosGV();
  if (!data) return; // fallback: queda el contenido hardcodeado del HTML

  const home = document.querySelector('#proximo-evento');
  if (home) {
    const seccionAgenda = home.closest('#agenda') || home;
    if (data.proximo) { pintarAgendaEvento(home, data.proximo); seccionAgenda.hidden = false; }
    else seccionAgenda.hidden = true;
  }

  const listaProximas = document.querySelector('[data-agenda="proximas"]');
  if (listaProximas) {
    if (data.proximos && data.proximos.length) {
      listaProximas.innerHTML = '';
      data.proximos.forEach(ev => {
        const art = clonarPlantillaEvento();
        if (!art) return;
        pintarAgendaEvento(art, ev);
        listaProximas.appendChild(art);
      });
      inyectarJsonLd(data.proximos);
    } else {
      listaProximas.innerHTML = '<p class="agenda-vacio">Por ahora no hay fechas confirmadas. Seguinos para no perderte la próxima.</p>';
    }
  }

  const listaAnteriores = document.querySelector('[data-agenda="anteriores"]');
  if (listaAnteriores) {
    if (data.anteriores && data.anteriores.length) {
      listaAnteriores.innerHTML = '';
      data.anteriores.slice(0, 6).forEach(ev => {
        const art = clonarPlantillaEvento();
        if (!art) return;
        pintarAgendaEvento(art, ev, { conAcciones: false });
        listaAnteriores.appendChild(art);
      });
    } else {
      listaAnteriores.innerHTML = '<p class="agenda-vacio">Cuando termine cada noche, la vas a encontrar acá.</p>';
    }
  }
})();
