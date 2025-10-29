document.addEventListener("DOMContentLoaded", () => {
  console.log("Pocket Classroom — JS loaded");

  /* ---------- DOM elements ---------- */
  const hamburgerButton = document.getElementById("hamburgerButton");
  const hamburgerDropdown = document.getElementById("hamburgerDropdown");
  const libItem = document.getElementById("hamburgerLibrary");
  const authorItem = document.getElementById("hamburgerAuthor");
  const learnItem = document.getElementById("hamburgerLearn");

  const librarySection = document.getElementById("library");
  const authorSection = document.getElementById("author");
  const learnSection = document.getElementById("learn");

  const importFileInput = document.getElementById('importFileInput');

  /* safety check */
  if (!hamburgerButton || !hamburgerDropdown || !libItem || !authorItem || !learnItem ||
      !librarySection || !authorSection || !learnSection) {
    console.error("Missing required DOM elements (check IDs).");
    return;
  }

  /* ---------- Helpers: storage ---------- */
  const IDX_KEY = 'pc_capsules_index';
  function getIndex() {
    try { return JSON.parse(localStorage.getItem(IDX_KEY)) || []; } catch (e) { return []; }
  }
  function saveIndex(idx) { localStorage.setItem(IDX_KEY, JSON.stringify(idx)); }

  function getCapsule(id) {
    try { return JSON.parse(localStorage.getItem(`pc_capsule_${id}`)); } catch (e) { return null; }
  }
  function saveCapsule(obj) {
    if (!obj.id) obj.id = generateId();
    obj.updatedAt = new Date().toISOString();
    localStorage.setItem(`pc_capsule_${obj.id}`, JSON.stringify(obj));
    // update index
    const idx = getIndex();
    const found = idx.find(i => i.id === obj.id);
    const meta = { id: obj.id, title: obj.meta.title, subject: obj.meta.subject , level: obj.meta.level || '', updatedAt: obj.updatedAt };
    if (found) Object.assign(found, meta); else idx.unshift(meta);
    saveIndex(idx);
  }
  function deleteCapsule(id) {
    localStorage.removeItem(`pc_capsule_${id}`);
    const idx = getIndex().filter(i => i.id !== id);
    saveIndex(idx);
  }

  function generateId() { return 'pc_' + Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

  /* ---------- UI: hamburger ---------- */
  hamburgerButton.addEventListener('click', (e) => {
    e.stopPropagation();
    hamburgerDropdown.style.display = (hamburgerDropdown.style.display === 'block') ? 'none' : 'block';
    hamburgerDropdown.setAttribute('aria-hidden', hamburgerDropdown.style.display !== 'block');
  });
  document.addEventListener('click', (e) => {
    if (!hamburgerButton.contains(e.target) && !hamburgerDropdown.contains(e.target)) {
      hamburgerDropdown.style.display = 'none';
      hamburgerDropdown.setAttribute('aria-hidden','true');
    }
  });

  /* ---------- Library renderer ---------- */
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'", '&#39;');
  }

  function renderLibraryList() {
    hideAllSections();
    librarySection.style.display = 'block';

    const idx = getIndex();

    // top controls
const top = document.createElement('div');
top.className = 'd-flex mb-3 justify-content-between align-items-center';
top.innerHTML = `
  <div class="d-flex gap-2 align-items-center">
    <button id="newCapsuleBtn" class="btn-sm-custom">+ New Capsule</button>
    <button id="importCapsuleBtn" class="btn-sm-custom">Import JSON</button>
  </div>
  <div class="small text-muted">${idx.length} capsules</div> 
  `;
librarySection.innerHTML = '';
librarySection.appendChild(top);

    if (idx.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'p-3 text-muted';
      empty.innerHTML = `  <p>No capsules yet. Click <strong>New Capsule</strong> to create one or import a JSON.</p>` ;
      librarySection.appendChild(empty);
    }
    const grid = document.createElement('div'); grid.className = 'row';
    idx.forEach(meta => {
      const col = document.createElement('div'); col.className = 'col-md-4 mb-3';
      const card = document.createElement('div'); card.className = 'card p-3';

      const progRaw = localStorage.getItem(`pc_progress_${meta.id}`);
      let bestScore = 0;
      try { bestScore = progRaw ? (JSON.parse(progRaw).bestScore || 0) : 0; } catch(e){ bestScore = 0; }

      card.innerHTML =   `
        <><h3 class="card-title">${escapeHtml(meta.title)}</h3><p class="card-text small"><strong>Subject:</strong> ${escapeHtml(meta.subject)} &nbsp; | &nbsp; <strong>Level:</strong> ${escapeHtml(meta.level)}</p><p class="card-text small"><strong>Updated:</strong> ${new Date(meta.updatedAt).toLocaleString()}</p><div class="d-flex justify-content-between align-items-center mt-2">
          <div class="small text-muted">Best Score: ${bestScore}%</div>
          <div>
            <button class="btn-sm-custom learnBtn" data-id="${meta.id}">Learn</button>
            <button class="btn-sm-custom editBtn" data-id="${meta.id}">Edit</button>
            <button class="btn-sm-custom exportBtn" data-id="${meta.id}">Export</button>
            <button class="btn-sm-custom deleteBtn" data-id="${meta.id}">Delete</button>
          </div>
        </div></>
      `;

      col.appendChild(card);
      grid.appendChild(col);
    });
    librarySection.appendChild(grid);

    // handlers
    const newBtn = document.getElementById('newCapsuleBtn');
    if (newBtn) newBtn.addEventListener('click', () => openAuthorForNew());
    const importBtn = document.getElementById('importCapsuleBtn');
    if (importBtn) importBtn.addEventListener('click', () => importFileInput.click());

    grid.querySelectorAll('.learnBtn').forEach(b => b.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.id;
      openLearn(id);
    }));
    grid.querySelectorAll('.editBtn').forEach(b => b.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.id;
      openAuthorForEdit(id);
    }));
    grid.querySelectorAll('.exportBtn').forEach(b => b.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.id;
      const cap = getCapsule(id);
      if (!cap) return alert('Capsule not found');
      const payload = { schema:'pocket-classroom/v1', capsule: cap };
      const blob = new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download =  ` ${cap.meta.title || 'capsule'}.json`; document.body.appendChild(a); a.click(); a.remove();
    }));
    grid.querySelectorAll('.deleteBtn').forEach(b => b.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.id;
      if (confirm('Delete capsule?')) { deleteCapsule(id); renderLibraryList(); }
    }));

    hamburgerDropdown.style.display = 'none';
  }

  /* ---------- Import handling ---------- */
  importFileInput.addEventListener('change', (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const parsed = JSON.parse(fr.result);
        if (!parsed.schema || parsed.schema !== 'pocket-classroom/v1') throw new Error('Invalid schema');
        const capsule = parsed.capsule;
        if (!capsule || !capsule.meta || !capsule.meta.title) throw new Error('Invalid capsule data');
        capsule.id = capsule.id || generateId();
        saveCapsule(capsule);
        alert('Imported capsule: ' + capsule.meta.title);
        renderLibraryList();
      } catch (err) {
        alert('Import failed: ' + (err && err.message ? err.message : err));
      }
    };
    fr.readAsText(f);
    importFileInput.value = '';
  });

  /* ---------- Author open/save ---------- */
  function hideAllSections() {
    librarySection.style.display = 'none';
    authorSection.style.display = 'none';
    learnSection.style.display = 'none';
  }
  function openAuthorForNew() {
    hideAllSections();
    authorSection.style.display = 'block';
    // clear form
    const form = document.getElementById('authorForm');
    if (form) {
      form.reset();
      delete form.dataset.editId;
    }
    const sm = document.getElementById('saveMessage');
    if (sm) sm.textContent = '';
    hamburgerDropdown.style.display = 'none';
  }

  function openAuthorForEdit(id) {
    const cap = getCapsule(id);
    if (!cap) return alert('Capsule not found');
    hideAllSections();
    authorSection.style.display = 'block';
    // fill form
    document.getElementById('capsuleTitle').value = cap.meta.title || '';
    document.getElementById('capsuleSubject').value = cap.meta.subject || '';
    document.getElementById('capsuleLevel').value = cap.meta.level || 'Beginner';
    document.getElementById('capsuleDesc').value = cap.meta.description || '';
    // attach a temporary data attribute on form to mark editing id
    const form = document.getElementById('authorForm');
    if (form) form.dataset.editId = id;
    const sm = document.getElementById('saveMessage');
    if (sm) sm.textContent = '';
    hamburgerDropdown.style.display = 'none';
  }

  /* ---------- Learn open (simple) ---------- */
  function openLearn(id) {
  hideAllSections();
  learnSection.style.display = 'block';
  const cap = getCapsule(id);
  if (!cap) {
    learnSection.innerHTML = '<p class="text-muted">Capsule not found.</p>';
    return;
  }

  learnSection.innerHTML =  `
    <h3>${escapeHtml(cap.meta.title)}</h3>
    <p class="small text-muted">${escapeHtml(cap.meta.subject)} • ${escapeHtml(cap.meta.level)}</p>
    <div class="mt-3">
      <p class="text-muted">Notes, flashcards and quiz will appear here (coming soon).</p>
    </div>
    <div class="mt-3">
      <button id="backToLib" class="btn-sm-custom">Back to Library</button>
    </div>
 ` ;

  document.getElementById('backToLib').addEventListener('click', renderLibraryList);
  hamburgerDropdown.style.display = 'none';
}

  /* ---------- Menu handlers ---------- */
  libItem.addEventListener('click', (e) => { e.stopPropagation(); renderLibraryList(); });
  authorItem.addEventListener('click', (e) => { e.stopPropagation(); openAuthorForNew(); });
  learnItem.addEventListener('click', (e) => { e.stopPropagation(); const idx = getIndex(); if (idx.length>0) openLearn(idx[0].id); else { alert('No capsules yet. Create one first.'); openAuthorForNew(); } });

  /* ---------- Author form save (append inside DOMContentLoaded) ---------- */
  const authorForm = document.getElementById('authorForm');
  const saveMessage = document.getElementById('saveMessage');

  if (authorForm && saveMessage) {
    authorForm.addEventListener('submit', (ev) => {
      ev.preventDefault();

      // collect meta fields
      const title = document.getElementById('capsuleTitle').value.trim();
      const subject = document.getElementById('capsuleSubject').value.trim();
      const level = document.getElementById('capsuleLevel').value;
      const description = document.getElementById('capsuleDesc').value.trim();

      if (!title) {
        alert('Title is required.');
        return;
      }

      // determine if editing (form.dataset.editId present)
      const editId = authorForm.dataset.editId || null;
      if (editId) {
        // load existing capsule, update meta, save
        const existing = getCapsule(editId);
        if (!existing) { alert('Existing capsule not found'); return; }
        existing.meta.title = title;
        existing.meta.subject = subject;
        existing.meta.level = level;
        existing.meta.description = description;
        saveCapsule(existing);
        // remove edit flag
        delete authorForm.dataset.editId;
        saveMessage.textContent = `Capsule '${title}' updated successfully!`;
        } else {
        // new capsule
        const id = generateId();
        const capsule = { id, meta: { title, subject, level, description }, notes: [], flashcards: [], quiz: [] };
        saveCapsule(capsule);
        saveMessage.textContent = `Capsule '${title}' saved successfully!` ;
      }

      // clear message after 3s
      setTimeout(() => { saveMessage.textContent = ''; }, 3000);
      authorForm.reset();
    });
  }

  /* ---------- final initial state ---------- */
  hideAllSections();
});