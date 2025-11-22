// --- 0. VERIFICAÇÃO DE AUTENTICAÇÃO ---
(function() {
    const token = localStorage.getItem('authToken');
    if (!token) {
        window.location.href = '/index.html';
    }
})();

// --- 1. VARIÁVEIS GLOBAIS ---
// Declaramos aqui para serem acessíveis em todo o arquivo
let publicView, adminEventView, adminUserView, detailsView,
    publicEventList, adminEventList, eventForm, userList,
    adminButtonsContainer, adminEventBtn, adminUserBtn, createUserForm, attendeesList;

let events = [];
let rsvpEvents = [];

function saveRsvp() { localStorage.setItem('rsvpEvents', JSON.stringify(rsvpEvents)); }

// --- 2. FUNÇÕES AUXILIARES (TOKEN) ---
const getAuthHeaders = () => {
    return {
        'Authorization': `Bearer ${localStorage.getItem('authToken')}`,
        'Content-Type': 'application/json'
    };
};


// --- 3. INICIALIZAÇÃO (DOM LOADED) ---
document.addEventListener('DOMContentLoaded', async () => {

    // Seleção dos Elementos (Agora é seguro)
    publicView = document.getElementById('public-view');
    adminEventView = document.getElementById('admin-event-view');
    adminUserView = document.getElementById('admin-user-view');
    detailsView = document.getElementById('details-view');
    publicEventList = document.getElementById('public-event-list');
    adminEventList = document.getElementById('admin-event-list');
    eventForm = document.getElementById('event-form');
    userList = document.getElementById('user-list');
    adminButtonsContainer = document.getElementById('admin-buttons-container');
    adminEventBtn = document.getElementById('admin-event-btn');
    adminUserBtn = document.getElementById('admin-user-btn');
    createUserForm = document.getElementById('create-user-form');
    attendeesList = document.getElementById('attendees-list');

    // Listeners
    if (eventForm) eventForm.addEventListener('submit', handleEventFormSubmit);
    if (createUserForm) createUserForm.addEventListener('submit', handleCreateUserSubmit);
    if (adminEventBtn) adminEventBtn.onclick = () => showAdminEventView(true);
    if (adminUserBtn) adminUserBtn.onclick = () => showAdminUserView(true);

    // Roteador (Voltar do Navegador)
    window.addEventListener('popstate', (event) => {
        if (event.state) {
            route(event.state.view, event.state.eventId, false);
        } else {
            showPublicView(false);
        }
    });

    // Carregar dados locais
    const savedRsvp = localStorage.getItem('rsvpEvents');
    if (savedRsvp) rsvpEvents = JSON.parse(savedRsvp);

    // Carregar dados do servidor
    await loadInitialEvents();

    // Controle de Permissão (Botões)
    const userRole = localStorage.getItem('userRole');
    if (userRole === 'ADMIN' || userRole === 'PROFESSOR') {
        adminButtonsContainer.style.display = 'flex';
        if (userRole === 'PROFESSOR') {
             adminUserBtn.style.display = 'none'; // Professor não gerencia usuários
        }
    } else {
        adminButtonsContainer.style.display = 'none';
    }

    // Roteamento Inicial (Lê a URL)
    let initialView = 'public';
    let initialEventId = null;
    if (window.location.hash.startsWith('#evento/')) {
        initialView = 'details';
        initialEventId = parseInt(window.location.hash.split('/')[1]);
    } else if (window.location.hash === '#admin-eventos') {
        initialView = 'admin-eventos';
    } else if (window.location.hash === '#admin-usuarios') {
        initialView = 'admin-usuarios';
    }

    route(initialView, initialEventId, false);

    if (!window.location.hash) {
         history.replaceState({ view: 'public' }, 'Eventos', '#eventos');
    }
});


// --- 4. FUNÇÕES DE CONTROLE DE VISUALIZAÇÃO ---

function route(view, eventId, pushState) {
    if (view === 'admin-eventos') showAdminEventView(pushState);
    else if (view === 'admin-usuarios') showAdminUserView(pushState);
    else if (view === 'details' && eventId) showDetailsView(eventId, pushState);
    else showPublicView(pushState);
}

function hideAll() {
    if(publicView) publicView.style.display = 'none';
    if(adminEventView) adminEventView.style.display = 'none';
    if(adminUserView) adminUserView.style.display = 'none';
    if(detailsView) detailsView.style.display = 'none';
}

function showPublicView(pushState = true) {
    hideAll();
    if(publicView) publicView.style.display = 'block';
    renderPublicEvents();
    if (pushState) history.pushState({ view: 'public' }, 'Eventos', '#eventos');
}

function showAdminEventView(pushState = true) {
    hideAll();
    if(adminEventView) adminEventView.style.display = 'block';
    renderAdminEvents();
    if (pushState) history.pushState({ view: 'admin-eventos' }, 'Gestão de Eventos', '#admin-eventos');
}

function showAdminUserView(pushState = true) {
    hideAll();
    if(adminUserView) adminUserView.style.display = 'block';
    fetchAndRenderUsers();
    if (pushState) history.pushState({ view: 'admin-usuarios' }, 'Gestão de Usuários', '#admin-usuarios');
}

function showDetailsView(eventId, pushState = true) {
    hideAll();
    if(detailsView) detailsView.style.display = 'block';

    const event = events.find(e => e.id === eventId);
    if (!event) return;

    document.getElementById('details-title').textContent = event.title;
    let mapBtn = event.mapLink ? `<p><a href="${event.mapLink}" target="_blank" class="button button-primary">Mapa</a></p>` : '';

    // Exibe o horário com Fim
    document.getElementById('details-content').innerHTML =
        `<p><strong>Data:</strong> ${new Date(event.date).toLocaleDateString('pt-BR', {timeZone:'UTC'})}</p>
         <p><strong>Hora:</strong> ${event.time} - ${event.timeFim}</p>
         <p><strong>Local:</strong> ${event.local}</p>
         <p>${event.description}</p>${mapBtn}`;

    document.getElementById('attendee-count').textContent = `Confirmados: ${event.attendeeCount}`;
    document.getElementById('rsvp-button').onclick = () => handleRsvp(eventId);

    fetchAttendees(eventId); // Carrega a lista de nomes

    if (pushState) history.pushState({ view: 'details', eventId: eventId }, event.title, `#evento/${eventId}`);
}


// --- 5. FUNÇÕES DE RENDERIZAÇÃO ---

function renderAdminEvents() {
    if (!adminEventList) return;
    adminEventList.innerHTML = '';
    const sortedEvents = [...events].sort((a, b) => new Date(a.date) - new Date(b.date));

    if (sortedEvents.length === 0) {
        adminEventList.innerHTML = '<p>Nenhum evento cadastrado.</p>';
        return;
    }

    sortedEvents.forEach(event => {
        const listItem = document.createElement('li');
        listItem.className = 'event-card';
        listItem.innerHTML = `
            <div class="event-info">
                <h3>${event.title}</h3>
                <p><strong>Data:</strong> ${new Date(event.date).toLocaleDateString('pt-BR', {timeZone: 'UTC'})} | <strong>Local:</strong> ${event.local}</p>
            </div>
            <div class="event-buttons">
                <button class="button button-success" onclick="handleEdit(${event.id})">Editar</button>
                <button class="button button-danger" onclick="handleDelete(${event.id})">Excluir</button>
            </div>`;
        adminEventList.appendChild(listItem);
    });
}

function renderPublicEvents() {
    if (!publicEventList) return;
    publicEventList.innerHTML = '';
    const sortedEvents = [...events].sort((a, b) => new Date(a.date) - new Date(b.date));

    if (sortedEvents.length === 0) {
        publicEventList.innerHTML = "<p>Nenhum evento agendado no momento.</p>";
        return;
    }

    const template = document.getElementById('public-event-template');

    sortedEvents.forEach(event => {
        const clone = template.content.cloneNode(true);
        const listItem = clone.querySelector('li');
        listItem.onclick = () => showDetailsView(event.id);

        const shareButton = clone.querySelector('.event-share');
        shareButton.onclick = (e) => { e.stopPropagation(); handleShare(event.id); };

        const eventDate = new Date(event.date);
        const month = eventDate.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase();
        const day = eventDate.toLocaleDateString('pt-BR', { day: '2-digit', timeZone: 'UTC' });

        clone.querySelector('h3').textContent = event.title;
        clone.querySelector('.event-date-month').textContent = month;
        clone.querySelector('.event-date-day').textContent = day;
        clone.querySelector('.event-time').textContent = event.time;
        clone.querySelector('.event-local').textContent = event.local;

        publicEventList.appendChild(clone);
    });
}

function renderUserList(users) {
    if (!userList) return;
    userList.innerHTML = '';

    if (users.length === 0) {
        userList.innerHTML = '<p>Nenhum usuário cadastrado.</p>';
        return;
    }

    const admins = users.filter(u => u.role === 'ADMIN' || u.role === 'PROFESSOR');
    const alunos = users.filter(u => u.role === 'ALUNO');

    userList.innerHTML += '<h3>Administradores e Professores</h3>';
    if (admins.length > 0) {
        admins.forEach(user => userList.appendChild(createUserListItem(user)));
    } else {
        userList.innerHTML += '<p>Nenhum admin ou professor encontrado.</p>';
    }

    userList.innerHTML += '<hr style="margin: 20px 0;"><h3>Alunos</h3>';
    if (alunos.length > 0) {
        alunos.forEach(user => userList.appendChild(createUserListItem(user)));
     } else {
        userList.innerHTML += '<p>Nenhum aluno encontrado.</p>';
    }
}

function createUserListItem(user) {
    const li = document.createElement('li');
    li.className = 'user-card';
    li.innerHTML = `
        <div class="user-info">
            <strong>${user.nome}</strong> <span>(${user.role})</span>
            <p>${user.email}</p>
        </div>
        <div class="user-buttons">
            <button class="button button-primary" onclick="handleEditUserRole(${user.id})">Role</button>
            <button class="button button-danger" style="margin-left:5px;" onclick="handleDeleteUser(${user.id})">Excluir</button>
        </div>`;
    return li;
}


// --- 6. AÇÕES (HANDLERS) ---

// SALVAR EVENTO
async function handleEventFormSubmit(e) {
    e.preventDefault();
    const eventId = document.getElementById('event-id').value;

    const data = document.getElementById('event-date').value;
    const horaInicio = document.getElementById('event-time').value;
    const horaFim = document.getElementById('event-time-fim').value;

    if (!horaFim) { alert("Preencha a hora de término."); return; }

    // Adiciona :00 para o backend aceitar
    const dataInicio = `${data}T${horaInicio}:00`;
    const dataFim = `${data}T${horaFim}:00`;

    const eventData = {
        title: document.getElementById('event-title').value,
        dataInicio: dataInicio,
        dataFim: dataFim,
        localNome: document.getElementById('event-local').value,
        mapLink: document.getElementById('event-map-link').value,
        description: document.getElementById('event-description').value
    };

    const isUpdating = eventId !== '';
    const url = isUpdating ? `/api/eventos/${eventId}` : '/api/eventos';
    const method = isUpdating ? 'PUT' : 'POST';

    try {
        const response = await fetch(url, {
            method: method,
            headers: getAuthHeaders(),
            body: JSON.stringify(eventData)
        });

        if (!response.ok) {
            const errorText = await response.text();
            let errorMsg = errorText;
            try {
                const errObj = JSON.parse(errorText);
                if (errObj.message) errorMsg = errObj.message;
            } catch(e){}
            throw new Error(errorMsg);
        }

        alert(`Evento ${isUpdating ? 'atualizado' : 'criado'} com sucesso!`);

        // Limpa form
        document.getElementById('event-title').value = '';
        document.getElementById('event-date').value = '';
        document.getElementById('event-time').value = '';
        document.getElementById('event-time-fim').value = '';
        document.getElementById('event-local').value = '';
        document.getElementById('event-map-link').value = '';
        document.getElementById('event-description').value = '';
        document.getElementById('event-id').value = '';

        await loadInitialEvents();
        renderAdminEvents();

    } catch (error) {
        console.error("Erro ao salvar evento:", error);
        alert("Erro ao salvar: " + error.message);
    }
}

// CRIAR USUÁRIO
async function handleCreateUserSubmit(e) {
    e.preventDefault();
    const userData = {
        nome: document.getElementById('user-nome').value,
        email: document.getElementById('user-email').value,
        senha: document.getElementById('user-senha').value,
        role: document.getElementById('user-role').value
    };
    try {
        const response = await fetch('/api/admin/users', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(userData)
        });
        if (!response.ok) throw new Error(await response.text());
        alert("Usuário criado com sucesso!");
        createUserForm.reset();
        fetchAndRenderUsers();
    } catch (error) {
        alert("Erro: " + error.message);
    }
}

// RSVP
async function handleRsvp(eventId) {
    const token = localStorage.getItem('authToken');
    try {
        const response = await fetch(`/api/eventos/${eventId}/rsvp`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Erro no servidor');

        const updatedEvent = await response.json();

        // Atualiza variável local
        const idx = events.findIndex(e => e.id === eventId);
        if (idx !== -1) events[idx].attendeeCount = updatedEvent.attendeeCount;

        // Atualiza tela
        document.getElementById('attendee-count').textContent = `Confirmados: ${updatedEvent.attendeeCount}`;
        fetchAttendees(eventId); // Recarrega a lista de nomes

        // Salva que já clicou (visual)
        if (!rsvpEvents.includes(eventId)) {
             rsvpEvents.push(eventId);
             saveRsvp();
        }
        alert('Presença confirmada!');

    } catch (error) {
        alert("Erro ao confirmar presença. Tente novamente.");
    }
}

// DELETAR EVENTO
async function handleDelete(id) {
    if (confirm('Excluir este evento?')) {
        try {
            const response = await fetch(`/api/eventos/${id}`, {
                method: 'DELETE',
                headers: getAuthHeaders()
            });
            if (!response.ok) throw new Error(await response.text());
            alert("Evento excluído!");
            await loadInitialEvents();
            renderAdminEvents();
        } catch (error) {
            alert("Erro: " + error.message);
        }
    }
}

// DELETAR USUÁRIO
async function handleDeleteUser(id) {
    if (confirm('Excluir este usuário?')) {
        try {
            const response = await fetch(`/api/admin/users/${id}`, {
                method: 'DELETE',
                headers: getAuthHeaders()
            });
            if (!response.ok) throw new Error(await response.text());
            alert("Usuário excluído!");
            fetchAndRenderUsers();
        } catch (error) {
            alert("Erro: " + error.message);
        }
    }
}

// EDITAR ROLE
async function handleEditUserRole(userId) {
    const novaRole = prompt("Nova Role (ALUNO, PROFESSOR, ADMIN):");
    if (!novaRole) return;
    if (!['ALUNO', 'PROFESSOR', 'ADMIN'].includes(novaRole.toUpperCase())) {
        alert("Role inválida."); return;
    }
    try {
        const res = await fetch(`/api/admin/users/${userId}/role`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ role: novaRole.toUpperCase() })
        });
        if (!res.ok) throw new Error(await res.text());
        alert("Role atualizada!");
        fetchAndRenderUsers();
    } catch (e) { alert("Erro: " + e.message); }
}

// EDITAR EVENTO (PREENCHER)
function handleEdit(id) {
    const event = events.find(e => e.id === id);
    if (!event) return;
    document.getElementById('event-id').value = event.id;
    document.getElementById('event-title').value = event.title;
    document.getElementById('event-date').value = event.date;
    document.getElementById('event-time').value = event.time;
    document.getElementById('event-time-fim').value = event.timeFim || '';
    document.getElementById('event-local').value = event.local;
    document.getElementById('event-map-link').value = event.mapLink || '';
    document.getElementById('event-description').value = event.description;
    window.scrollTo(0, 0);
}

function resetForm() {
    eventForm.reset();
    document.getElementById('event-id').value = '';
}

function handleShare(eventId) {
    const event = events.find(e => e.id === eventId);
    if (!event) return;
    const shareText = `Ol\u00E1, voc\u00EA est\u00E1 convidado(a) para o evento ${event.title} \u00E0s ${event.time} no ${event.local}`;
    if (navigator.share) navigator.share({ title: event.title, text: shareText }).catch(console.error);
    else navigator.clipboard.writeText(shareText).then(() => alert('Copiado!'));
}

function logout() {
    localStorage.clear();
    window.location.href = '/index.html';
}

// --- 7. LOADERS ---

async function loadInitialEvents() {
    const token = localStorage.getItem('authToken');
    try {
        const response = await fetch('/api/eventos', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!response.ok) throw new Error('Falha ao buscar eventos.');
        events = await response.json();
    } catch (error) {
        console.error("Erro:", error);
        if(publicEventList) publicEventList.innerHTML = "<p>Erro ao carregar eventos.</p>";
        events = [];
    }
}

async function fetchAttendees(eventId) {
    const list = document.getElementById('attendees-list');
    if(!list) return;
    list.innerHTML = 'Carregando...';
    try {
        const res = await fetch(`/api/eventos/${eventId}/attendees`, { headers: getAuthHeaders() });
        const users = await res.json();
        list.innerHTML = '';
        if(users.length === 0) list.innerHTML = '<p>Ninguém ainda.</p>';
        users.forEach(u => {
            const li = document.createElement('li');
            li.style.padding = "5px 0"; li.style.borderBottom = "1px solid #eee";
            li.textContent = `${u.nome}`;
            list.appendChild(li);
        });
    } catch (e) { list.innerHTML = 'Erro ao carregar lista.'; }
}

async function fetchAndRenderUsers() {
    try {
        const res = await fetch('/api/admin/users', { method: 'GET', headers: getAuthHeaders() });
        if (res.status === 403) {
            if(userList) userList.innerHTML = '<p>Sem permissão.</p>';
            return;
        }
        renderUserList(await res.json());
    } catch (e) { if(userList) userList.innerHTML = '<p>Erro ao carregar usuários.</p>'; }
}