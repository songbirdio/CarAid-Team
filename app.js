(() => {
  const teamRoles = [
    { role: 'Founder and CTO', responsibility: 'Lead CarAid’s strategy, define the product and build a functional MVP based on real customer feedback.' },
    { role: 'Full-Stack Developer', responsibility: 'Builds and maintains the CarAid app and digital platform.' },
    { role: 'Operations Lead', responsibility: 'Prepare CarAid’s service operations, develop useful content and coordinate practical testing of the mechanic and customer experience.' },
    { role: 'Advertisement', responsibility: 'Prepare advertising copy and promotional materials and update promotional messages as research findings change.' },
    { role: 'Marketing Lead', responsibility: 'Validate market demand, understand potential customers and build an interested audience before launching CarAid.' },
    { role: 'Finance / Accountant', responsibility: 'Keep CarAid’s finances organized, manage the MVP budget and help the founders understand the financial requirements for launch.' },
    { role: 'Legal Counsel and Advisor', responsibility: 'Help CarAid establish appropriate legal foundations, manage contractual risks. Supports CAC registration, agreements, intellectual property, and data protection.' },
  ];

  const roleOptions = [...teamRoles.map(item => item.role), 'Other'];
  const config = window.CARAID_SUPABASE_CONFIG || {};
  const connected = config.url && config.anonKey && !config.url.startsWith('YOUR_') && !config.anonKey.startsWith('YOUR_');
  const dialog = document.getElementById('profile-dialog');
  const form = document.getElementById('profile-form');
  const registerForm = document.getElementById('register-panel');
  const loginForm = document.getElementById('login-panel');
  const passwordUpdateForm = document.getElementById('password-update-panel');
  const authTabs = document.querySelector('.auth-tabs');
  const authGate = document.getElementById('auth-gate');
  const directoryApp = document.getElementById('directory-app');
  const adminPanel = document.getElementById('admin-panel');
  const adminMemberList = document.getElementById('admin-member-list');
  const adminSearch = document.getElementById('admin-search');
  const grid = document.getElementById('member-grid');
  const empty = document.getElementById('empty-state');
  const count = document.getElementById('member-count');
  const filter = document.getElementById('role-filter');
  const roleFilterToggle = document.getElementById('role-filter-toggle');
  const roleFilterValue = document.getElementById('role-filter-value');
  const roleFilterMenu = document.getElementById('role-filter-menu');
  const roleFilterWrap = document.querySelector('.role-select-wrap');
  const roleCarouselStage = document.getElementById('role-carousel-stage');
  const roleCarouselDots = document.getElementById('role-carousel-dots');
  const search = document.getElementById('search');
  const roleSelect = document.getElementById('role-select');
  const fileInput = document.getElementById('photo-input');
  const preview = document.getElementById('photo-preview');
  const error = document.getElementById('form-error');
  const authStatus = document.getElementById('auth-gate-status');
  let supabase = null;
  let profiles = [];
  let session = null;
  let isAdmin = false;
  let editingProfile = null;
  let selectedPhoto = null;
  let loadMessage = '';
  let roleSlideIndex = 0;
  let roleDragStartX = null;

  function addOption(select, value, label) {
    const item = document.createElement('option'); item.value = value; item.textContent = label; select.append(item);
  }
  roleOptions.forEach(role => addOption(roleSelect, role, role));
  function setNotice(message) {
    const banner = document.getElementById('setup-banner');
    banner.hidden = !message; banner.textContent = message;
  }
  function showError(message) { error.textContent = message; error.hidden = false; }
  function showAuthStatus(message, isError = false) {
    authStatus.textContent = message; authStatus.hidden = false;
    authStatus.classList.toggle('is-error', isError);
  }
  function showAuthError(message, panel = loginForm) {
    const messageBox = panel.querySelector('.auth-error');
    messageBox.textContent = message; messageBox.hidden = false;
  }
  function setAuthTab(tab) {
    const registering = tab === 'register';
    document.getElementById('register-tab').classList.toggle('active', registering);
    document.getElementById('register-tab').setAttribute('aria-selected', String(registering));
    document.getElementById('login-tab').classList.toggle('active', !registering);
    document.getElementById('login-tab').setAttribute('aria-selected', String(!registering));
    registerForm.hidden = !registering; loginForm.hidden = registering;
    passwordUpdateForm.hidden = true; authTabs.hidden = false;
    document.getElementById('auth-gate-title').textContent = registering ? 'Create your account' : 'Welcome back';
    document.getElementById('auth-gate-description').textContent = registering
      ? 'Register with your email and a password to join the CarAid team directory.'
      : 'Sign in to view the team directory and manage your profile.';
    registerForm.querySelector('.auth-error').hidden = true;
    loginForm.querySelector('.auth-error').hidden = true;
    authStatus.hidden = true;
  }
  function showPasswordUpdate() {
    authGate.hidden = false; directoryApp.hidden = true; authTabs.hidden = true;
    registerForm.hidden = true; loginForm.hidden = true; passwordUpdateForm.hidden = false;
    document.getElementById('auth-gate-title').textContent = 'Choose a new password';
    document.getElementById('auth-gate-description').textContent = 'Set a new password for your CarAid team account.';
    authStatus.hidden = true;
  }
  function openProfile(profile = null) {
    if (!connected) { setNotice('The shared database is not connected yet. Follow the setup guide to connect it.'); return; }
    if (!session?.user) { setAuthTab('login'); return; }
    editingProfile = profile;
    selectedPhoto = null;
    error.hidden = true; form.reset(); fileInput.value = ''; document.getElementById('bio-count').textContent = '0';
    preview.replaceChildren(); const plus = document.createElement('span'); plus.textContent = '＋'; preview.append(plus);
    document.getElementById('form-title').textContent = profile ? 'Edit team profile' : 'Your CarAid profile';
    dialog.querySelector('.form-kicker').textContent = profile ? 'UPDATE TEAM DETAILS' : 'ADD YOURSELF TO THE TEAM';
    document.querySelector('.storage-note').textContent = 'Your profile is shared with the CarAid team directory.';
    const deleteButton = document.getElementById('delete-profile');
    deleteButton.hidden = !profile;
    if (profile) {
      form.elements.name.value = profile.name || '';
      const isPresetRole = roleOptions.includes(profile.role);
      roleSelect.value = isPresetRole ? profile.role : 'Other';
      form.elements.customRole.value = isPresetRole ? '' : profile.role;
      form.elements.phone.value = profile.phone || '';
      form.elements.email.value = profile.contact_email || '';
      form.elements.link.value = profile.website || '';
      form.elements.bio.value = profile.bio || '';
      document.getElementById('bio-count').textContent = (profile.bio || '').length;
      if (profile.avatar_url) { const image = document.createElement('img'); image.src = profile.avatar_url; image.alt = 'Current profile photo'; preview.replaceChildren(image); }
    }
    dialog.showModal();
  }
  document.getElementById('open-form').addEventListener('click', () => openProfile());
  document.getElementById('empty-add').addEventListener('click', () => openProfile());
  document.getElementById('join-link').addEventListener('click', event => { event.preventDefault(); openProfile(); });
  document.getElementById('auth-button').addEventListener('click', async () => {
    const button = document.getElementById('auth-button'); button.disabled = true;
    const { error: signOutError } = await supabase.auth.signOut(); button.disabled = false;
    if (signOutError) setNotice(`Could not sign out: ${signOutError.message}`);
  });
  document.getElementById('admin-open').addEventListener('click', event => {
    if (!isAdmin) return;
    adminPanel.hidden = !adminPanel.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!adminPanel.hidden));
    if (!adminPanel.hidden) {
      renderAdminPanel();
      adminPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  adminSearch.addEventListener('input', renderAdminPanel);
  document.getElementById('close-form').addEventListener('click', () => dialog.close());
  document.getElementById('cancel-form').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  document.getElementById('register-tab').addEventListener('click', () => setAuthTab('register'));
  document.getElementById('login-tab').addEventListener('click', () => setAuthTab('login'));
  document.getElementById('role-previous').addEventListener('click', () => changeRoleSlide(-1));
  document.getElementById('role-next').addEventListener('click', () => changeRoleSlide(1));
  roleCarouselDots.addEventListener('click', event => {
    const dot = event.target.closest('[data-role-dot]');
    if (!dot) return;
    roleSlideIndex = Number(dot.dataset.roleDot);
    positionRoleSlides();
  });
  roleCarouselStage.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); changeRoleSlide(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); changeRoleSlide(1); }
  });
  roleCarouselStage.addEventListener('pointerdown', event => {
    if (event.isPrimary) { roleDragStartX = event.clientX; roleCarouselStage.setPointerCapture(event.pointerId); }
  });
  roleCarouselStage.addEventListener('pointerup', event => {
    if (roleDragStartX === null) return;
    const delta = event.clientX - roleDragStartX;
    roleDragStartX = null;
    if (Math.abs(delta) > 45) changeRoleSlide(delta < 0 ? 1 : -1);
  });
  roleCarouselStage.addEventListener('pointercancel', () => { roleDragStartX = null; });
  window.addEventListener('resize', () => positionRoleSlides());
  document.getElementById('request-password-reset').addEventListener('click', async event => {
    authStatus.hidden = true;
    const email = loginForm.elements.email.value.trim();
    if (!email) { showAuthError('Enter your email address first, then choose this link.', loginForm); return; }
    if (!supabase) { showAuthStatus('The shared database is not connected yet.', true); return; }
    const button = event.currentTarget; button.disabled = true; button.textContent = 'Sending reset link…';
    const redirectTo = ['http:', 'https:'].includes(window.location.protocol)
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://songbirdio.github.io/CarAid/';
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    button.disabled = false; button.textContent = 'Forgot your password?';
    if (resetError) {
      showAuthStatus(`Could not send the reset link. Check Supabase Auth → URL Configuration and allow this site address (${redirectTo}). ${resetError.message}`, true);
      return;
    }
    showAuthStatus('If this email has a CarAid account, a password reset link has been sent. Check your inbox and spam folder, then open the link to set a new password.');
  });
  passwordUpdateForm.addEventListener('submit', async event => {
    event.preventDefault();
    const errorBox = passwordUpdateForm.querySelector('.auth-error'); errorBox.hidden = true;
    const password = passwordUpdateForm.elements.newPassword.value;
    if (password !== passwordUpdateForm.elements.confirmNewPassword.value) { showAuthError('The passwords do not match.', passwordUpdateForm); return; }
    const submit = passwordUpdateForm.querySelector('.auth-submit'); submit.disabled = true; submit.textContent = 'Saving password…';
    const { error: updateError } = await supabase.auth.updateUser({ password });
    submit.disabled = false; submit.innerHTML = 'Save new password <span aria-hidden="true">↗</span>';
    if (updateError) { showAuthError(updateError.message, passwordUpdateForm); return; }
    passwordUpdateForm.reset();
    showAuthStatus('Your password has been changed. Opening the CarAid team directory…');
    await updateSession(session);
    await loadProfiles();
  });
  search.addEventListener('input', render);
  filter.addEventListener('change', render);
  document.querySelector('[name="bio"]').addEventListener('input', event => { document.getElementById('bio-count').textContent = event.target.value.length; });
  roleFilterToggle.addEventListener('click', () => setRoleMenuOpen(roleFilterMenu.hidden, true));
  roleFilterToggle.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setRoleMenuOpen(true, true); }
  });
  roleFilterMenu.addEventListener('keydown', event => {
    const options = [...roleFilterMenu.querySelectorAll('[role="option"]')];
    const current = options.indexOf(document.activeElement);
    let next = current;
    if (event.key === 'ArrowDown') next = (current + 1) % options.length;
    else if (event.key === 'ArrowUp') next = (current - 1 + options.length) % options.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = options.length - 1;
    else if (event.key === 'Escape') { event.preventDefault(); setRoleMenuOpen(false); roleFilterToggle.focus(); return; }
    else return;
    event.preventDefault(); options[next]?.focus();
  });
  document.addEventListener('pointerdown', event => {
    if (!roleFilterWrap.contains(event.target)) setRoleMenuOpen(false);
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { showError('Choose an image file.'); fileInput.value = ''; return; }
    if (file.size > 5 * 1024 * 1024) { showError('Choose a photo smaller than 5 MB.'); fileInput.value = ''; return; }
    selectedPhoto = file;
    const reader = new FileReader();
    reader.onload = () => { preview.replaceChildren(); const image = document.createElement('img'); image.src = reader.result; image.alt = 'Selected profile photo'; preview.append(image); };
    reader.readAsDataURL(file);
  });

  function safeLink(value) {
    if (!value) return '';
    try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
  }
  async function avatarUrl(path) {
    if (!path || !supabase) return '';
    const { data, error: photoError } = await supabase.storage.from('team-avatars').createSignedUrl(path, 60 * 60 * 24);
    return photoError ? '' : data.signedUrl;
  }
  function initials(name) { return (name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase(); }
  function addAction(container, label, callback, className = '') {
    const button = document.createElement('button'); button.type = 'button'; button.className = className; button.textContent = label; button.addEventListener('click', callback); container.append(button);
  }
  function makeCard(profile, index) {
    const article = document.createElement('article'); article.className = 'member-card';
    const top = document.createElement('div'); top.className = 'card-top';
    const cardIndex = document.createElement('span'); cardIndex.className = 'card-index'; cardIndex.textContent = String(index + 1).padStart(2, '0'); top.append(cardIndex);
    const chip = document.createElement('span'); chip.className = 'role-chip'; chip.textContent = profile.role; top.append(chip);
    if (profile.avatar_url) { const img = document.createElement('img'); img.className = 'profile-photo'; img.src = profile.avatar_url; img.alt = `Portrait of ${profile.name}`; top.append(img); }
    else { const avatar = document.createElement('div'); avatar.className = 'initial-avatar'; avatar.textContent = initials(profile.name); top.append(avatar); }
    const content = document.createElement('div'); content.className = 'card-content';
    const name = document.createElement('h3'); name.textContent = profile.name; content.append(name);
    const meta = document.createElement('p'); meta.className = 'card-meta'; meta.textContent = profile.owner_id === session?.user?.id ? 'Your profile' : 'CarAid team member'; content.append(meta);
    const bio = document.createElement('p'); bio.className = 'card-bio'; bio.textContent = profile.bio; content.append(bio);
    const links = document.createElement('div'); links.className = 'card-links';
    if (profile.phone || profile.contact_email || profile.website) {
      const details = document.createElement('dl'); details.className = 'profile-details';
      const addDetail = (label, value, href) => {
        if (!value) return;
        const row = document.createElement('div'); row.className = 'profile-detail';
        const term = document.createElement('dt'); term.textContent = label;
        const description = document.createElement('dd');
        if (href) {
          const link = document.createElement('a'); link.href = href; link.textContent = value;
          if (label === 'Link') { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
          description.append(link);
        }
        else description.textContent = value;
        row.append(term, description); details.append(row);
      };
      addDetail('Phone', profile.phone, `tel:${profile.phone.replace(/[^\d+]/g, '')}`);
      addDetail('Email', profile.contact_email, `mailto:${profile.contact_email}`);
      addDetail('Link', profile.website, safeLink(profile.website));
      content.append(details);
    }
    if (session?.user && (isAdmin || profile.owner_id === session.user.id)) {
      addAction(links, 'Edit', () => openProfile(profile), 'card-action');
      addAction(links, 'Delete', () => deleteProfile(profile), 'card-action delete-action');
    }
    if (links.childElementCount) content.append(links);
    article.append(top, content); return article;
  }
  function render() {
    grid.replaceChildren();
    count.textContent = profiles.length;
    const chosen = filter.value;
    const presetRoles = teamRoles.map(item => item.role);
    const customRoles = [...new Set(profiles.map(profile => (profile.role || '').trim()).filter(role => role && !presetRoles.some(preset => preset.toLocaleLowerCase() === role.toLocaleLowerCase())))].sort((a, b) => a.localeCompare(b));
    const roles = [...presetRoles, ...customRoles];
    filter.replaceChildren(); addOption(filter, 'all', 'All roles');
    roles.forEach(role => addOption(filter, role, role));
    if ([...filter.options].some(option => option.value === chosen)) filter.value = chosen;
    renderRoleMenu();
    const query = search.value.trim().toLocaleLowerCase();
    const visible = profiles.filter(profile => (filter.value === 'all' || profile.role === filter.value) && (!query || [profile.name, profile.role, profile.bio].join(' ').toLocaleLowerCase().includes(query)));
    visible.forEach((profile, index) => grid.append(makeCard(profile, index)));
    renderResponsibilities();
    empty.hidden = profiles.length > 0;
    document.getElementById('no-results').hidden = profiles.length === 0 || visible.length > 0;
    grid.hidden = visible.length === 0;
    renderAdminPanel();
  }
  function renderAdminPanel() {
    if (!isAdmin || !adminPanel || !adminMemberList) return;
    const query = (adminSearch.value || '').trim().toLocaleLowerCase();
    const matches = profiles.filter(profile => [profile.name, profile.role, profile.phone, profile.contact_email, profile.website, profile.bio].join(' ').toLocaleLowerCase().includes(query));
    document.getElementById('admin-profile-count').textContent = profiles.length;
    adminMemberList.replaceChildren();
    matches.forEach(profile => {
      const row = document.createElement('tr');
      const memberCell = document.createElement('td');
      const member = document.createElement('div'); member.className = 'admin-member';
      if (profile.avatar_url) {
        const photo = document.createElement('img'); photo.src = profile.avatar_url; photo.alt = ''; photo.className = 'admin-avatar'; member.append(photo);
      } else {
        const initialsBadge = document.createElement('span'); initialsBadge.className = 'admin-avatar admin-avatar-initials'; initialsBadge.textContent = initials(profile.name); member.append(initialsBadge);
      }
      const identity = document.createElement('div');
      const name = document.createElement('strong'); name.textContent = profile.name;
      const bio = document.createElement('small'); bio.textContent = profile.bio;
      identity.append(name, bio); member.append(identity); memberCell.append(member);
      const roleCell = document.createElement('td'); roleCell.textContent = profile.role || '—';
      const contactCell = document.createElement('td'); contactCell.className = 'admin-contact';
      [profile.phone, profile.contact_email, profile.website].filter(Boolean).forEach(value => { const detail = document.createElement('span'); detail.textContent = value; contactCell.append(detail); });
      if (!contactCell.childElementCount) contactCell.textContent = 'No contact details';
      const actions = document.createElement('td'); actions.className = 'admin-actions';
      addAction(actions, 'Edit', () => openProfile(profile), 'admin-action');
      addAction(actions, 'Delete', () => deleteProfile(profile), 'admin-action admin-delete-action');
      row.append(memberCell, roleCell, contactCell, actions); adminMemberList.append(row);
    });
    document.getElementById('admin-empty').hidden = matches.length > 0;
  }
  function setRoleMenuOpen(open, focusSelected = false) {
    roleFilterMenu.hidden = !open;
    roleFilterToggle.setAttribute('aria-expanded', String(open));
    if (open && focusSelected) roleFilterMenu.querySelector('[aria-selected="true"]')?.focus();
  }
  function renderRoleMenu() {
    roleFilterValue.textContent = filter.selectedOptions[0]?.textContent || 'All roles';
    roleFilterMenu.replaceChildren();
    [...filter.options].forEach(option => {
      const item = document.createElement('button'); item.type = 'button'; item.className = 'role-filter-option';
      item.setAttribute('role', 'option'); item.setAttribute('aria-selected', String(option.selected));
      item.tabIndex = option.selected ? 0 : -1;
      const label = document.createElement('span'); label.textContent = option.textContent;
      const check = document.createElement('span'); check.className = 'role-filter-check'; check.setAttribute('aria-hidden', 'true'); check.textContent = option.selected ? '✓' : '';
      item.append(label, check);
      item.addEventListener('click', () => {
        filter.value = option.value; setRoleMenuOpen(false); filter.dispatchEvent(new Event('change', { bubbles: true })); roleFilterToggle.focus();
      });
      roleFilterMenu.append(item);
    });
  }
  function renderResponsibilities() {
    if (!roleCarouselStage) return;
    roleCarouselStage.replaceChildren();
    roleCarouselDots.replaceChildren();
    teamRoles.forEach(({ role, responsibility }, index) => {
      const assigned = profiles.filter(profile => (profile.role || '').trim().toLocaleLowerCase() === role.toLocaleLowerCase());
      const card = document.createElement('article'); card.className = 'role-slide';
      card.dataset.roleIndex = index;
      card.setAttribute('aria-label', `${role}: ${responsibility}`);

      const artwork = document.createElement('div'); artwork.className = 'role-slide-art';
      const artTop = document.createElement('div'); artTop.className = 'role-slide-art-top';
      const number = document.createElement('span'); number.textContent = String(index + 1).padStart(2, '0');
      const teamLabel = document.createElement('span'); teamLabel.textContent = 'CARAID · TEAM';
      artTop.append(number, teamLabel); artwork.append(artTop);
      if (assigned[0]?.avatar_url) {
        const portrait = document.createElement('img'); portrait.className = 'role-slide-portrait';
        portrait.src = assigned[0].avatar_url; portrait.alt = `Portrait of ${assigned[0].name}`; artwork.append(portrait);
      } else {
        const symbol = document.createElement('span'); symbol.className = 'role-slide-symbol';
        symbol.textContent = role.split(/\s+/).map(word => word[0]).join('').slice(0, 3).toUpperCase(); artwork.append(symbol);
      }
      const artBottom = document.createElement('div'); artBottom.className = 'role-slide-art-bottom';
      const artCaption = document.createElement('span'); artCaption.textContent = 'THE PEOPLE BEHIND THE WORK';
      const artLine = document.createElement('i'); artBottom.append(artCaption, artLine); artwork.append(artBottom);

      const body = document.createElement('div'); body.className = 'role-slide-body';
      const kicker = document.createElement('span'); kicker.className = 'role-slide-kicker'; kicker.textContent = 'TEAM ROLE';
      const title = document.createElement('h4'); title.textContent = role;
      const assignees = document.createElement('p'); assignees.className = 'role-slide-assignees';
      assignees.textContent = assigned.map(profile => profile.name).join(', ');
      assignees.hidden = !assigned.length;
      const description = document.createElement('p'); description.className = 'role-slide-responsibility'; description.textContent = responsibility;
      body.append(kicker, title, assignees, description);
      card.append(artwork, body); roleCarouselStage.append(card);

      const dot = document.createElement('button'); dot.type = 'button'; dot.className = 'role-carousel-dot';
      dot.dataset.roleDot = index; dot.setAttribute('aria-label', `Show ${role}`);
      dot.setAttribute('aria-pressed', String(index === roleSlideIndex)); roleCarouselDots.append(dot);
    });
    positionRoleSlides();
  }
  function changeRoleSlide(direction) {
    const previousIndex = roleSlideIndex;
    roleSlideIndex = (roleSlideIndex + direction + teamRoles.length) % teamRoles.length;
    positionRoleSlides(previousIndex);
  }
  function positionRoleSlides(previousIndex = null) {
    if (!roleCarouselStage) return;
    const cards = roleCarouselStage.querySelectorAll('.role-slide');
    cards.forEach((card, index) => {
      let offset = (index - roleSlideIndex + teamRoles.length) % teamRoles.length;
      if (offset > teamRoles.length / 2) offset -= teamRoles.length;
      const previousOffset = card.dataset.offset === undefined ? null : Number(card.dataset.offset);
      const distance = Math.abs(offset);
      const step = roleCarouselStage.clientWidth < 600 ? 34 : 68;
      card.style.setProperty('--slide-x', `${offset * step}px`);
      card.style.setProperty('--slide-z', `${-distance * 52}px`);
      card.style.setProperty('--slide-angle', `${offset * -8}deg`);
      card.style.setProperty('--slide-scale', String(1 - distance * .035));
      card.style.setProperty('--slide-opacity', String(1 - distance * .065));
      card.style.setProperty('--slide-layer', String(20 - distance));
      if (previousOffset !== null && Math.abs(offset - previousOffset) > 1) {
        card.classList.add('role-slide-teleport');
        requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('role-slide-teleport')));
      }
      card.style.setProperty('--slide-offset', offset);
      card.dataset.offset = offset;
      card.dataset.position = offset === 0 ? 'active' : (offset < 0 ? 'previous' : 'next');
      card.setAttribute('aria-hidden', 'false');
    });
    roleCarouselDots.querySelectorAll('.role-carousel-dot').forEach((dot, index) => {
      dot.setAttribute('aria-pressed', String(index === roleSlideIndex));
    });
  }
  async function loadProfiles() {
    if (!supabase || !session?.user) return;
    const { data, error: queryError } = await supabase.from('team_profiles').select('*').order('created_at', { ascending: true });
    if (queryError) { loadMessage = 'Could not load the shared directory. Check the setup guide and database connection.'; setNotice(loadMessage); return; }
    loadMessage = ''; setNotice('');
    profiles = await Promise.all((data || []).map(async profile => ({ ...profile, avatar_url: await avatarUrl(profile.avatar_path) })));
    render();
  }
  async function updateSession(nextSession) {
    session = nextSession;
    isAdmin = false;
    const button = document.getElementById('auth-button');
    authGate.hidden = Boolean(session?.user);
    directoryApp.hidden = !session?.user;
    button.innerHTML = 'Sign out <span aria-hidden="true">↗</span>';
    if (session?.user && supabase) {
      const { data } = await supabase.rpc('is_caraid_admin');
      isAdmin = data === true;
    }
    document.getElementById('admin-open').hidden = !isAdmin;
    if (session?.user) authStatus.hidden = true;
    render();
  }
  async function deleteProfile(profile) {
    if (!window.confirm(`Delete ${profile.name}’s profile from the shared directory?`)) return;
    const { error: deleteError } = await supabase.from('team_profiles').delete().eq('id', profile.id);
    if (deleteError) { setNotice('Only this profile’s owner or the CarAid admin can delete it.'); return; }
    if (profile.avatar_path) await supabase.storage.from('team-avatars').remove([profile.avatar_path]);
    await loadProfiles();
  }
  async function uploadPhoto(userId) {
    if (!selectedPhoto) return editingProfile?.avatar_path || '';
    const image = new Image();
    const source = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onerror = reject; reader.onload = () => { image.onload = () => resolve(reader.result); image.onerror = reject; image.src = reader.result; }; reader.readAsDataURL(selectedPhoto); });
    const resized = await new Promise((resolve, reject) => {
      const max = 700; const scale = Math.min(1, max / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d'); if (!context) { reject(new Error('Could not process photo.')); return; }
      context.drawImage(image, 0, 0, canvas.width, canvas.height); canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not process photo.')), 'image/jpeg', .8);
    });
    const path = `${userId}/${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage.from('team-avatars').upload(path, resized, { contentType: 'image/jpeg' });
    if (uploadError) throw uploadError;
    return path;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault(); error.hidden = true;
    if (!session?.user || !supabase) { showError('Sign in with your team account before saving a profile.'); return; }
    const customRole = form.elements.customRole.value.trim();
    const role = customRole || roleSelect.value;
    const website = form.elements.link.value.trim();
    if (!role) { showError('Choose a role or type your own.'); return; }
    if (website && !safeLink(website)) { showError('Enter a full web link starting with https://'); return; }
    const saveButton = form.querySelector('.save-button'); saveButton.disabled = true; saveButton.textContent = 'Saving…';
    let uploadedPath = '';
    try {
      const profileOwnerId = editingProfile?.owner_id || session.user.id;
      uploadedPath = await uploadPhoto(profileOwnerId);
      const values = {
        name: form.elements.name.value.trim(),
        role,
        phone: form.elements.phone.value.trim(),
        contact_email: form.elements.email.value.trim(),
        website: website ? safeLink(website) : '',
        bio: form.elements.bio.value.trim(),
        avatar_path: uploadedPath,
        updated_at: new Date().toISOString()
      };
      const request = editingProfile
        ? supabase.from('team_profiles').update(values).eq('id', editingProfile.id)
        : supabase.from('team_profiles').insert({ ...values, owner_id: session.user.id });
      const { error: saveError } = await request;
      if (saveError?.code === '23505') throw new Error('This account already has a profile. Use Edit on your existing profile.');
      if (saveError) throw saveError;
      if (editingProfile?.avatar_path && editingProfile.avatar_path !== uploadedPath) await supabase.storage.from('team-avatars').remove([editingProfile.avatar_path]);
      dialog.close(); await loadProfiles();
    } catch (saveError) {
      if (uploadedPath && uploadedPath !== editingProfile?.avatar_path) await supabase.storage.from('team-avatars').remove([uploadedPath]);
      showError(saveError.message || 'Could not save your profile. Please try again.');
    } finally {
      saveButton.disabled = false; saveButton.innerHTML = 'Save my profile <span aria-hidden="true">↗</span>';
    }
  });
  document.getElementById('delete-profile').addEventListener('click', () => editingProfile && deleteProfile(editingProfile).then(() => dialog.close()));
  registerForm.addEventListener('submit', async event => {
    event.preventDefault();
    const errorBox = registerForm.querySelector('.auth-error'); errorBox.hidden = true; authStatus.hidden = true;
    if (!supabase) { showAuthError('The shared database is not connected yet.', registerForm); return; }
    const fullName = registerForm.elements.fullName.value.trim();
    const email = registerForm.elements.email.value.trim();
    const password = registerForm.elements.password.value;
    if (password !== registerForm.elements.confirmPassword.value) { showAuthError('The passwords do not match.', registerForm); return; }
    const submit = registerForm.querySelector('.auth-submit'); submit.disabled = true; submit.textContent = 'Creating account…';
    const { data, error: signUpError } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
    submit.disabled = false; submit.innerHTML = 'Create account <span aria-hidden="true">↗</span>';
    if (signUpError) {
      const signupsDisabled = signUpError.code === 'signup_disabled' || /signups? not allowed|signups? (are )?disabled/i.test(signUpError.message || '');
      showAuthError(signupsDisabled
        ? 'Supabase is currently blocking new account registration. In your Supabase project, enable “Allow new users to sign up” under Authentication → Sign In / Providers. If you already have an account, choose Sign in to open the team directory.'
        : signUpError.message, registerForm);
      return;
    }
    if (!data.session) {
      showAuthError('This project is still asking for email confirmation. In Supabase, turn off email confirmations, then try registering again.', registerForm);
      return;
    }
    registerForm.reset();
    await updateSession(data.session);
    await loadProfiles();
    const ownProfile = profiles.find(profile => profile.owner_id === data.user.id);
    openProfile(ownProfile || null);
    if (!ownProfile) form.elements.name.value = fullName;
  });
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const errorBox = loginForm.querySelector('.auth-error'); errorBox.hidden = true; authStatus.hidden = true;
    if (!supabase) { showAuthError('The shared database is not connected yet.', loginForm); return; }
    const submit = loginForm.querySelector('.auth-submit'); submit.disabled = true; submit.textContent = 'Signing in…';
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: loginForm.elements.email.value.trim(), password: loginForm.elements.password.value });
    submit.disabled = false; submit.innerHTML = 'Sign in <span aria-hidden="true">↗</span>';
    if (signInError) { showAuthError('Email or password is incorrect. Check your details and try again.', loginForm); return; }
    loginForm.reset();
  });

  if (!connected || !window.supabase?.createClient) {
    setNotice('Connect the shared database using the setup guide before team profiles can be added.');
    document.getElementById('setup-banner').innerHTML = 'Connect the shared database using the <a href="README.md">simple setup guide</a> to enable profiles.';
    render(); return;
  }
  supabase = window.supabase.createClient(config.url, config.anonKey);
  supabase.auth.onAuthStateChange((_event, nextSession) => {
    setTimeout(async () => {
      await updateSession(nextSession);
      if (_event === 'PASSWORD_RECOVERY') showPasswordUpdate();
      else if (nextSession) await loadProfiles();
    }, 0);
  });
  supabase.auth.getSession().then(async ({ data }) => { await updateSession(data.session); if (data.session) await loadProfiles(); });
})();