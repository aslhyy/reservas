const state = {
  token: localStorage.getItem("reserva_token"),
  user: null,
  resources: [],
  reservations: [],
  authMode: "login"
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function showToast(message, type = "ok") {
  const toast = $("#toast");
  toast.textContent = message;
  toast.style.background = type === "error" ? "#991b1b" : "#17202a";
  toast.classList.remove("hidden");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.add("hidden"), 3200);
}

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const response = await fetch(`/api${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "No se pudo completar la solicitud");
  }

  return data;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function isAdmin() {
  return state.user?.role === "admin";
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function setAuthMode(mode) {
  state.authMode = mode;
  $$(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.auth === mode));
  $("#authName").parentElement.classList.toggle("hidden", mode === "login");
  $("#authPassword").autocomplete = mode === "login" ? "current-password" : "new-password";
  $("#authMessage").textContent = "";
}

function setView(view) {
  $$(".nav-btn").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  $$(".view").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === view));
}

function statusBadge(value) {
  if (value === "cancelled") return '<span class="badge danger">Cancelada</span>';
  if (value === "unavailable") return '<span class="badge warn">No disponible</span>';
  return '<span class="badge">Disponible</span>';
}

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("es-CO", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

function fillSelects() {
  const resourceOptions = state.resources
    .filter((resource) => resource.status === "available")
    .map((resource) => `<option value="${resource.id}">${escapeHtml(resource.name)} - ${escapeHtml(resource.location)}</option>`)
    .join("");

  $("#reservationResource").innerHTML = resourceOptions || '<option value="">No hay recursos disponibles</option>';
  $("#filterResource").innerHTML = '<option value="">Todos los recursos</option>' + state.resources
    .map((resource) => `<option value="${resource.id}">${escapeHtml(resource.name)}</option>`)
    .join("");
}

function renderStats() {
  $("#statResources").textContent = state.resources.length;
  $("#statActive").textContent = state.reservations.filter((reservation) => reservation.status === "active").length;
  $("#statCancelled").textContent = state.reservations.filter((reservation) => reservation.status === "cancelled").length;
  $("#statRole").textContent = isAdmin() ? "Admin" : "Usuario";
}

function renderResources() {
  const query = $("#resourceSearch").value.trim().toLowerCase();
  const list = state.resources.filter((resource) => {
    return [resource.name, resource.type, resource.location].join(" ").toLowerCase().includes(query);
  });

  $("#resourceForm").classList.toggle("hidden", !isAdmin());
  $("#resourcesList").innerHTML = list.map((resource) => `
    <article class="card">
      <div class="card-head">
        <h3>${escapeHtml(resource.name)}</h3>
        ${statusBadge(resource.status)}
      </div>
      <p>${escapeHtml(resource.description || "Sin descripción")}</p>
      <div class="meta-row">
        <span>${escapeHtml(resource.type)}</span>
        <span>${escapeHtml(resource.location)}</span>
        <span>Capacidad: ${resource.capacity}</span>
      </div>
      ${isAdmin() ? `
        <div class="card-actions">
          <button class="ghost" data-edit-resource="${resource.id}">Editar</button>
          <button class="danger" data-delete-resource="${resource.id}">Eliminar</button>
        </div>
      ` : ""}
    </article>
  `).join("") || '<article class="card"><p>No hay recursos para mostrar.</p></article>';
}

function renderReservations() {
  const resource = $("#filterResource").value;
  const date = $("#filterDate").value;
  const status = $("#filterStatus").value;
  const list = state.reservations.filter((reservation) => (
    (!resource || reservation.resource_id === resource)
    && (!date || reservation.reservation_date === date)
    && (!status || reservation.status === status)
  ));

  $("#statusWrap").classList.toggle("hidden", !isAdmin());
  $("#reservationsList").innerHTML = list.map((reservation) => `
    <article class="card">
      <div class="card-head">
        <h3>${escapeHtml(reservation.resources?.name || "Recurso")}</h3>
        ${statusBadge(reservation.status)}
      </div>
      <div class="meta-row">
        <span>${formatDate(reservation.reservation_date)}</span>
        <span>${reservation.start_time.slice(0, 5)} - ${reservation.end_time.slice(0, 5)}</span>
        <span>${escapeHtml(reservation.resources?.location || "")}</span>
      </div>
      <p>${escapeHtml(reservation.reason || "Sin motivo registrado")}</p>
      <p>Solicitante: ${escapeHtml(reservation.profiles?.name || state.user?.name || "Usuario")}</p>
      <div class="card-actions">
        <button class="ghost" data-edit-reservation="${reservation.id}">Editar</button>
        ${reservation.status === "active" ? `<button class="danger" data-cancel-reservation="${reservation.id}">Cancelar</button>` : ""}
      </div>
    </article>
  `).join("") || '<article class="card"><p>No hay reservas con esos filtros.</p></article>';
}

function renderHistory() {
  const rows = [...state.reservations]
    .sort((a, b) => `${b.reservation_date}${b.start_time}`.localeCompare(`${a.reservation_date}${a.start_time}`))
    .map((reservation) => `
      <tr>
        <td>${formatDate(reservation.reservation_date)}</td>
        <td>${reservation.start_time.slice(0, 5)} - ${reservation.end_time.slice(0, 5)}</td>
        <td>${escapeHtml(reservation.resources?.name || "Recurso")}</td>
        <td>${escapeHtml(reservation.profiles?.name || state.user?.name || "Usuario")}</td>
        <td>${reservation.status === "active" ? "Activa" : "Cancelada"}</td>
      </tr>
    `).join("");

  $("#historyList").innerHTML = `
    <table>
      <thead>
        <tr><th>Fecha</th><th>Horario</th><th>Recurso</th><th>Usuario</th><th>Estado</th></tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="5">No hay historial todavía.</td></tr>'}</tbody>
    </table>
  `;
}

function renderCalendar() {
  const selectedDate = $("#calendarDate").value || today();
  const hours = Array.from({ length: 13 }, (_, index) => `${String(index + 7).padStart(2, "0")}:00`);

  $("#calendar").innerHTML = hours.map((hour) => {
    const nextHour = `${String(Number(hour.slice(0, 2)) + 1).padStart(2, "0")}:00`;
    const reservations = state.reservations.filter((reservation) => (
      reservation.status === "active"
      && reservation.reservation_date === selectedDate
      && reservation.start_time.slice(0, 5) < nextHour
      && reservation.end_time.slice(0, 5) > hour
    ));

    return `
      <div class="slot">
        <div class="slot-time">${hour}</div>
        <div class="slot-body">
          ${reservations.map((reservation) => `<span class="badge warn">${escapeHtml(reservation.resources?.name || "Reserva")} ${reservation.start_time.slice(0, 5)}-${reservation.end_time.slice(0, 5)}</span>`).join("") || '<span class="badge">Libre</span>'}
        </div>
      </div>
    `;
  }).join("");
}

function renderAll() {
  $("#userBadge").textContent = state.user ? `${state.user.name} (${state.user.role})` : "Sin sesión";
  $("#logoutBtn").classList.toggle("hidden", !state.user);
  $("#authView").classList.toggle("hidden", Boolean(state.user));
  $("#appView").classList.toggle("hidden", !state.user);
  fillSelects();
  renderStats();
  renderResources();
  renderReservations();
  renderHistory();
  renderCalendar();
}

async function loadData() {
  state.user = await api("/me");
  const [resources, reservations] = await Promise.all([api("/resources"), api("/reservations")]);
  state.resources = resources;
  state.reservations = reservations;
  renderAll();
}

function resetResourceForm() {
  $("#resourceForm").reset();
  $("#resourceId").value = "";
  $("#resourceCapacity").value = 1;
  $("#resourceStatus").value = "available";
}

function resetReservationForm() {
  $("#reservationForm").reset();
  $("#reservationId").value = "";
  $("#reservationDate").value = today();
  $("#reservationStart").value = "08:00";
  $("#reservationEnd").value = "09:00";
  $("#reservationStatus").value = "active";
}

async function initSession() {
  setAuthMode("login");
  $("#calendarDate").value = today();
  resetReservationForm();

  if (!state.token) {
    renderAll();
    return;
  }

  try {
    await loadData();
  } catch {
    localStorage.removeItem("reserva_token");
    state.token = null;
    state.user = null;
    renderAll();
  }
}

$("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("#authMessage").textContent = "";

  try {
    const data = await api(`/auth/${state.authMode}`, {
      method: "POST",
      body: JSON.stringify({
        name: $("#authName").value,
        email: $("#authEmail").value,
        password: $("#authPassword").value
      })
    });

    state.token = data.access_token;
    localStorage.setItem("reserva_token", state.token);
    await loadData();
    showToast("Sesión iniciada");
  } catch (error) {
    $("#authMessage").textContent = error.message;
  }
});

$("#resourceForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = $("#resourceId").value;

  try {
    await api(`/resources${id ? `/${id}` : ""}`, {
      method: id ? "PUT" : "POST",
      body: JSON.stringify({
        name: $("#resourceName").value,
        type: $("#resourceType").value,
        location: $("#resourceLocation").value,
        capacity: $("#resourceCapacity").value,
        status: $("#resourceStatus").value,
        description: $("#resourceDescription").value
      })
    });

    resetResourceForm();
    await loadData();
    showToast("Recurso guardado");
  } catch (error) {
    showToast(error.message, "error");
  }
});

$("#reservationForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = $("#reservationId").value;

  try {
    await api(`/reservations${id ? `/${id}` : ""}`, {
      method: id ? "PUT" : "POST",
      body: JSON.stringify({
        resource_id: $("#reservationResource").value,
        reservation_date: $("#reservationDate").value,
        start_time: $("#reservationStart").value,
        end_time: $("#reservationEnd").value,
        reason: $("#reservationReason").value,
        status: $("#reservationStatus").value
      })
    });

    resetReservationForm();
    await loadData();
    showToast("Reserva guardada");
  } catch (error) {
    showToast(error.message, "error");
  }
});

document.addEventListener("click", async (event) => {
  const target = event.target;

  if (target.matches(".tab")) setAuthMode(target.dataset.auth);
  if (target.matches(".nav-btn")) setView(target.dataset.view);

  if (target.id === "logoutBtn") {
    localStorage.removeItem("reserva_token");
    state.token = null;
    state.user = null;
    state.resources = [];
    state.reservations = [];
    renderAll();
  }

  if (target.dataset.editResource) {
    const resource = state.resources.find((item) => item.id === target.dataset.editResource);
    $("#resourceId").value = resource.id;
    $("#resourceName").value = resource.name;
    $("#resourceType").value = resource.type;
    $("#resourceLocation").value = resource.location;
    $("#resourceCapacity").value = resource.capacity;
    $("#resourceStatus").value = resource.status;
    $("#resourceDescription").value = resource.description;
  }

  if (target.dataset.deleteResource && confirm("¿Eliminar este recurso?")) {
    try {
      await api(`/resources/${target.dataset.deleteResource}`, { method: "DELETE" });
      await loadData();
      showToast("Recurso eliminado");
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  if (target.dataset.editReservation) {
    const reservation = state.reservations.find((item) => item.id === target.dataset.editReservation);
    $("#reservationId").value = reservation.id;
    $("#reservationResource").value = reservation.resource_id;
    $("#reservationDate").value = reservation.reservation_date;
    $("#reservationStart").value = reservation.start_time.slice(0, 5);
    $("#reservationEnd").value = reservation.end_time.slice(0, 5);
    $("#reservationReason").value = reservation.reason;
    $("#reservationStatus").value = reservation.status;
  }

  if (target.dataset.cancelReservation && confirm("¿Cancelar esta reserva?")) {
    try {
      await api(`/reservations/${target.dataset.cancelReservation}`, { method: "DELETE" });
      await loadData();
      showToast("Reserva cancelada");
    } catch (error) {
      showToast(error.message, "error");
    }
  }
});

$("#clearResource").addEventListener("click", resetResourceForm);
$("#clearReservation").addEventListener("click", resetReservationForm);
$("#resourceSearch").addEventListener("input", renderResources);
$("#filterResource").addEventListener("change", renderReservations);
$("#filterDate").addEventListener("change", renderReservations);
$("#filterStatus").addEventListener("change", renderReservations);
$("#calendarDate").addEventListener("change", renderCalendar);

initSession();
