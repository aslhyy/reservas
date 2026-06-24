const SUPABASE_URL = process.env.SUPABASE_URL;
const ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");

  let body = "";
  for await (const chunk of req) body += chunk;
  return body ? JSON.parse(body) : {};
}

function parseJson(text) {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return { message: text || "Respuesta no válida del servidor" };
  }
}

async function supabase(path, options = {}, useAnon = false) {
  const key = useAnon ? ANON_KEY : SERVICE_KEY;

  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...options.headers
    }
  });

  const text = await response.text();
  const data = parseJson(text);

  if (!response.ok) {
    const error = new Error(
      data?.message ||
      data?.msg ||
      data?.error_description ||
      data?.error ||
      "Error de base de datos"
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

async function currentUser(req) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) throw Object.assign(new Error("Debes iniciar sesión"), { status: 401 });

  return supabase("/auth/v1/user", {
    headers: {
      Authorization: `Bearer ${token}`
    }
  }, true);
}

async function getProfile(userId) {
  const profiles = await supabase(`/rest/v1/profiles?id=eq.${userId}&select=*`);
  return profiles[0];
}

async function isAdmin(userId) {
  const profile = await getProfile(userId);
  return profile?.role === "admin";
}

async function handleAuth(req, res, action) {
  const body = await readBody(req);

  if (!body.email || !body.password) {
    return send(res, 400, { error: "Correo y contraseña son obligatorios" });
  }

  if (action === "register") {
    await supabase("/auth/v1/admin/users", {
      method: "POST",
      body: JSON.stringify({
        email: body.email,
        password: body.password,
        email_confirm: true,
        user_metadata: {
          name: body.name?.trim() || body.email.split("@")[0]
        }
      })
    });
  }

  if (action === "login" || action === "register") {
    const data = await supabase("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({
        email: body.email,
        password: body.password
      })
    }, true);

    return send(res, action === "register" ? 201 : 200, data);
  }

  return send(res, 404, { error: "Ruta de autenticación no encontrada" });
}

async function handleResources(req, res, user, id) {
  if (req.method === "GET") {
    const data = await supabase("/rest/v1/resources?select=*&order=created_at.desc");
    return send(res, 200, data);
  }

  if (req.method === "POST") {
    if (!(await isAdmin(user.id))) {
      return send(res, 403, { error: "Solo el administrador puede crear recursos" });
    }

    const body = await readBody(req);

    if (!body.name || body.name.trim().length < 3) {
      return send(res, 400, { error: "El nombre debe tener mínimo 3 caracteres" });
    }

    const data = await supabase("/rest/v1/resources", {
      method: "POST",
      body: JSON.stringify({
        name: body.name.trim(),
        description: body.description?.trim() || "",
        type: body.type || "Sala",
        location: body.location || "Sin ubicación",
        capacity: Number(body.capacity || 1),
        status: body.status || "available"
      })
    });

    return send(res, 201, data[0]);
  }

  if (!id) return send(res, 400, { error: "ID requerido" });

  if (req.method === "PUT") {
    if (!(await isAdmin(user.id))) {
      return send(res, 403, { error: "Solo el administrador puede editar recursos" });
    }

    const body = await readBody(req);

    const data = await supabase(`/rest/v1/resources?id=eq.${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: body.name.trim(),
        description: body.description?.trim() || "",
        type: body.type,
        location: body.location,
        capacity: Number(body.capacity || 1),
        status: body.status,
        updated_at: new Date().toISOString()
      })
    });

    return send(res, 200, data[0]);
  }

  if (req.method === "DELETE") {
    if (!(await isAdmin(user.id))) {
      return send(res, 403, { error: "Solo el administrador puede eliminar recursos" });
    }

    await supabase(`/rest/v1/resources?id=eq.${id}`, {
      method: "DELETE"
    });

    return send(res, 200, { message: "Recurso eliminado" });
  }

  return send(res, 405, { error: "Método no permitido" });
}

async function hasReservationConflict(resourceId, date, startTime, endTime, ignoreId = null) {
  let query = `/rest/v1/reservations?resource_id=eq.${resourceId}&reservation_date=eq.${date}&status=eq.active&select=*`;

  const reservations = await supabase(query);

  return reservations.some((reservation) => {
    if (ignoreId && reservation.id === ignoreId) return false;

    return startTime < reservation.end_time && endTime > reservation.start_time;
  });
}

async function handleReservations(req, res, user, id, url) {
  const profile = await getProfile(user.id);
  const admin = profile?.role === "admin";

  if (req.method === "GET") {
    const filters = [];

    if (!admin) {
      filters.push(`user_id=eq.${user.id}`);
    }

    const resourceId = url.searchParams.get("resource_id");
    const date = url.searchParams.get("date");
    const status = url.searchParams.get("status");

    if (resourceId) filters.push(`resource_id=eq.${resourceId}`);
    if (date) filters.push(`reservation_date=eq.${date}`);
    if (status) filters.push(`status=eq.${status}`);

    const query = filters.length ? `&${filters.join("&")}` : "";

    const data = await supabase(
      `/rest/v1/reservations?select=*,resources(name,type,location),profiles(name,email)${query}&order=reservation_date.desc`
    );

    return send(res, 200, data);
  }

  if (req.method === "POST") {
    const body = await readBody(req);

    if (!body.resource_id || !body.reservation_date || !body.start_time || !body.end_time) {
      return send(res, 400, { error: "Recurso, fecha, hora inicial y hora final son obligatorios" });
    }

    if (body.end_time <= body.start_time) {
      return send(res, 400, { error: "La hora final debe ser mayor que la hora inicial" });
    }

    const conflict = await hasReservationConflict(
      body.resource_id,
      body.reservation_date,
      body.start_time,
      body.end_time
    );

    if (conflict) {
      return send(res, 409, { error: "Ya existe una reserva en ese horario" });
    }

    const data = await supabase("/rest/v1/reservations", {
      method: "POST",
      body: JSON.stringify({
        resource_id: body.resource_id,
        user_id: user.id,
        reservation_date: body.reservation_date,
        start_time: body.start_time,
        end_time: body.end_time,
        reason: body.reason?.trim() || "",
        status: "active"
      })
    });

    return send(res, 201, data[0]);
  }

  if (!id) return send(res, 400, { error: "ID requerido" });

  const existing = await supabase(`/rest/v1/reservations?id=eq.${id}&select=*`);
  const reservation = existing[0];

  if (!reservation) return send(res, 404, { error: "Reserva no encontrada" });

  if (!admin && reservation.user_id !== user.id) {
    return send(res, 403, { error: "No puedes modificar esta reserva" });
  }

  if (req.method === "PUT") {
    const body = await readBody(req);

    const conflict = await hasReservationConflict(
      body.resource_id,
      body.reservation_date,
      body.start_time,
      body.end_time,
      id
    );

    if (conflict) {
      return send(res, 409, { error: "Ya existe una reserva en ese horario" });
    }

    const data = await supabase(`/rest/v1/reservations?id=eq.${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        resource_id: body.resource_id,
        reservation_date: body.reservation_date,
        start_time: body.start_time,
        end_time: body.end_time,
        reason: body.reason?.trim() || "",
        status: body.status || "active",
        updated_at: new Date().toISOString()
      })
    });

    return send(res, 200, data[0]);
  }

  if (req.method === "DELETE") {
    await supabase(`/rest/v1/reservations?id=eq.${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "cancelled",
        updated_at: new Date().toISOString()
      })
    });

    return send(res, 200, { message: "Reserva cancelada" });
  }

  return send(res, 405, { error: "Método no permitido" });
}

async function handler(req, res) {
  try {
    const url = new URL(req.url, "http://localhost");
    const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);

    if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
      return send(res, 503, { error: "Configura las variables de Supabase" });
    }

    if (parts[0] === "auth" && req.method === "POST") {
      return handleAuth(req, res, parts[1]);
    }

    const user = await currentUser(req);

    if (parts[0] === "me") {
      const profile = await getProfile(user.id);
      return send(res, 200, {
        id: user.id,
        email: user.email,
        name: profile?.name || user.email.split("@")[0],
        role: profile?.role || "user"
      });
    }

    if (parts[0] === "profiles" && req.method === "GET") {
      const profiles = await supabase("/rest/v1/profiles?select=id,name,email,role&order=name");
      return send(res, 200, profiles);
    }

    if (parts[0] === "resources") {
      return handleResources(req, res, user, parts[1]);
    }

    if (parts[0] === "reservations") {
      return handleReservations(req, res, user, parts[1], url);
    }

    return send(res, 404, { error: "Ruta no encontrada" });
  } catch (error) {
    return send(res, error.status || 500, {
      error: error.message || "Error inesperado"
    });
  }
}

module.exports = handler;