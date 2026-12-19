/* My Account – profile, addresses, password (UFR-19..21, SFR-15..17, NFR-11) */
(async function () {
  await CMS.ready;
  const { qs, qsa, esc, validate, toast, openModal, confirmDialog } = CMS;
  let me = CMS.user();                       // only ever the logged-in customer's own record (SFR-15, NFR-11)
  if (!me) return;
  const setErr = CMS.setFieldErr;
  qs('#hello').textContent = `Signed in as ${me.email}`;

  /* tabs */
  qsa('.tabs button').forEach(b => b.addEventListener('click', () => {
    qsa('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    ['profile', 'addresses', 'security'].forEach(t => qs('#tab-' + t).hidden = t !== b.dataset.tab);
  }));
  if (location.hash === '#addresses') qs('[data-tab=addresses]').click();

  /* profile */
  const nm = qs('#pName'), ph = qs('#pPhone'); nm.value = me.name; ph.value = me.phone; qs('#pEmail').value = me.email;
  qs('#profileForm').addEventListener('submit', async e => {
    e.preventDefault();
    const a = setErr(nm, validate.name(nm.value) ? '' : 'Please enter your full name.'), b = setErr(ph, validate.phone(ph.value) ? '' : 'Enter a valid Egyptian mobile number (e.g. 01012345678).');
    if (!a || !b) return;
    const btn = qs('button[type="submit"]', e.target); if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
    const res = await CMS.updateProfile(nm.value.trim(), ph.value.replace(/\s|-/g, ''));
    if (btn) { btn.disabled = false; btn.textContent = 'Save changes'; }
    if (!res.ok) { toast(res.error || 'Could not save details.', 'error'); return; }
    me = res.user;
    toast('Your details have been saved', 'success');
  });

  /* addresses */
  function drawAddr() {
    const list = me.addresses || [];
    qs('#addrGrid').innerHTML = list.map(a => `<div class="addr ${a.default ? 'def' : ''}">${a.default ? '<span class="def-tag">Default</span>' : ''}
      <b>${esc(a.label)}</b><div>${esc(a.name)} · ${esc(a.phone)}</div><div class="muted">${esc(a.line)}, ${esc(a.city)}</div>
      <div class="acts"><button class="link-btn" data-edit="${a.id}">Edit</button>${a.default ? '' : `<button class="link-btn" data-def="${a.id}">Make default</button>`}<button class="link-btn" style="color:var(--danger)" data-del="${a.id}">Delete</button></div></div>`).join('')
      + `<button class="addr addr-add" id="addAddr" type="button">+ Add a new address</button>`;
  }
  function addrForm(a) {
    a = a || { label: '', name: me.name, phone: me.phone, line: '', city: '' };
    const m = openModal(`<h3>${a.id ? 'Edit' : 'New'} address</h3><form id="aForm" novalidate>
      <div class="field"><label for="aLabel">Label</label><input id="aLabel" type="text" placeholder="Home, Work…" value="${esc(a.label)}"><div class="err"></div></div>
      <div class="grid-2"><div class="field"><label for="aName">Recipient</label><input id="aName" type="text" value="${esc(a.name)}"><div class="err"></div></div>
      <div class="field"><label for="aPhone">Mobile</label><input id="aPhone" type="tel" value="${esc(a.phone)}"><div class="err"></div></div></div>
      <div class="field"><label for="aLine">Street address</label><input id="aLine" type="text" placeholder="Building, street, area" value="${esc(a.line)}"><div class="err"></div></div>
      <div class="field"><label for="aCity">City</label><input id="aCity" type="text" value="${esc(a.city)}"><div class="err"></div></div>
      <button class="btn primary block" type="submit">Save address</button></form>`, { title: 'Address' });
    qs('#aForm', m.el).addEventListener('submit', async e => {
      e.preventDefault(); const g = id => qs('#' + id, m.el);
      const lb = g('aLabel').value.trim(), ln = g('aLine').value.trim(), ct = g('aCity').value.trim();
      const ok = [
        setErr(g('aLabel'), !lb ? 'Give this address a label.' : lb.length > 60 ? 'Label must be 60 characters or fewer.' : ''),
        setErr(g('aName'), validate.name(g('aName').value) ? '' : 'Enter the recipient name (2–120 characters).'),
        setErr(g('aPhone'), validate.phone(g('aPhone').value) ? '' : 'Enter a valid Egyptian mobile number.'),
        setErr(g('aLine'), ln.length <= 4 ? 'Enter the street address.' : ln.length > 255 ? 'Street address must be 255 characters or fewer.' : ''),
        setErr(g('aCity'), !ct ? 'Enter the city.' : ct.length > 100 ? 'City must be 100 characters or fewer.' : '')
      ].every(Boolean);
      if (!ok) return;
      const btn = qs('button[type="submit"]', m.el); if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
      const res = await CMS.saveAddress({ id: a.id || 0, label: g('aLabel').value.trim(), name: g('aName').value.trim(), phone: g('aPhone').value.replace(/\s|-/g, ''), line: g('aLine').value.trim(), city: g('aCity').value.trim() });
      if (!res.ok) { if (btn) { btn.disabled = false; btn.textContent = 'Save address'; } toast(res.error || 'Could not save address.', 'error'); return; }
      me = res.user; drawAddr(); m.close(); toast('Address saved', 'success');
    });
  }
  qs('#addrGrid').addEventListener('click', async e => {
    const t = e.target, list = (me.addresses || []).slice();
    if (t.closest('#addAddr')) return addrForm();
    if (t.dataset.edit) return addrForm(list.find(a => a.id == t.dataset.edit));
    if (t.dataset.def) {
      const res = await CMS.setDefaultAddress(+t.dataset.def);
      if (!res.ok) { toast(res.error || 'Could not update default address.', 'error'); return; }
      me = res.user; drawAddr(); toast('Default address updated', 'success');
    }
    if (t.dataset.del && await confirmDialog('Delete this address?', 'Delete', true)) {
      const res = await CMS.deleteAddress(+t.dataset.del);
      if (!res.ok) { toast(res.error || 'Could not delete address.', 'error'); return; }
      me = res.user; drawAddr(); toast('Address deleted', 'success');
    }
  });
  drawAddr();

  /* password – verifies identity with the current password first (SFR-17) */
  const nw = qs('#new'); nw.addEventListener('input', () => { qs('#strength').className = 'strength s' + validate.strength(nw.value); });
  qs('#pwForm').addEventListener('submit', async e => {
    e.preventDefault(); qs('#pwMsg').innerHTML = ''; const cur = qs('#cur'), cf = qs('#conf'), iss = validate.password(nw.value);
    const ok = [setErr(cur, cur.value ? '' : 'Enter your current password.'), setErr(nw, iss.length ? 'Password needs ' + iss.join(', ') + '.' : ''), setErr(cf, cf.value === nw.value && nw.value ? '' : 'Passwords do not match.')].every(Boolean);
    if (!ok) return;
    const btn = qs('button[type="submit"]', e.target); if (btn) { btn.disabled = true; btn.textContent = 'Updating…'; }
    const res = await CMS.changePassword(cur.value, nw.value);
    if (btn) { btn.disabled = false; btn.textContent = 'Update password'; }
    if (!res.ok) {
      if (res.field === 'cur') setErr(cur, res.error);
      else qs('#pwMsg').innerHTML = `<div class="alert error" role="alert">${esc(res.error || 'Could not update password.')}</div>`;
      return;
    }
    e.target.reset(); qs('#strength').className = 'strength';
    qs('#pwMsg').innerHTML = '<div class="alert success" role="status">Your password has been updated.</div>'; toast('Password updated', 'success');
  });
})();
