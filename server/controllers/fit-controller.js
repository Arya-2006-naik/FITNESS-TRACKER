const querystring = require("querystring");
const { OAuthToken, DailyActivity } = require("../models");

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";

function getEnv() {
  return {
    CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
    SCOPES: (process.env.GOOGLE_FIT_SCOPES || "").split(/\s+/).filter(Boolean),
  };
}

// Fallback: derive workout minutes from Google Fit sessions
async function fetchWorkoutMinutesFromSessions(access_token, from, to) {
  const startIso = new Date(from.getTime()).toISOString();
  const endIso = new Date(to.getTime()).toISOString();
  const url = `https://www.googleapis.com/fitness/v1/users/me/sessions?startTime=${encodeURIComponent(startIso)}&endTime=${encodeURIComponent(endIso)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${access_token}` } });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Fit sessions failed: ${res.status} ${errText}`.trim());
  }
  const json = await res.json();
  const sessions = json.session || [];
  // Activity types to count as workout
  const activeTypes = new Set([
    8,   // Run
    7,   // Walk
    1,   // Biking
    9,   // Aerobics
    10,  // Badminton
    35,  // HIIT
    56,  // Strength training
    72,  // Yoga
    40,  // Pilates
    82,  // Hiking
    78,  // Elliptical
    97,  // Stair climbing
  ]);
  // Group by day
  const byDay = new Map();
  for (const s of sessions) {
    const a = Number(s.activityType);
    if (!activeTypes.has(a)) continue;
    const startMs = Number(s.startTimeMillis);
    const endMs = Number(s.endTimeMillis);
    const durMin = Math.max(0, Math.round((endMs - startMs) / 60000));
    const dkey = new Date(startMs).toISOString().slice(0,10);
    byDay.set(dkey, (byDay.get(dkey) || 0) + durMin);
  }
  const days = [];
  // Iterate each day bucket in range (inclusive)
  for (let cur = new Date(from); cur <= to; cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate()+1)) {
    const key = cur.toISOString().slice(0,10);
    days.push({ date: new Date(cur), workoutMinutes: byDay.get(key) || 0 });
  }
  return days;
}

async function fetchCaloriesAndMinutes(access_token, from, to) {
  const url = "https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate";
  const body = {
    aggregateBy: [
      { dataTypeName: "com.google.calories.expended" },
      { dataTypeName: "com.google.active_minutes" },
      { dataTypeName: "com.google.heart_minutes" }
      // Note: intentionally not requesting com.google.calories.bmr because many accounts lack a default datasource
    ],
    bucketByTime: { durationMillis: 24 * 60 * 60 * 1000 },
    startTimeMillis: from.getTime(),
    endTimeMillis: to.getTime(),
  };
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Fit aggregate failed: ${res.status} ${errText}`.trim());
  }
  const json = await res.json();
  const buckets = json.bucket || [];
  const days = [];
  for (const b of buckets) {
    const startMs = Number(b.startTimeMillis);
    const ds0 = b.dataset?.[0]?.point || []; // total calories expended
    const ds1 = b.dataset?.[1]?.point || []; // active_minutes (may be empty)
    const ds2 = b.dataset?.[2]?.point || []; // heart_minutes (move minutes)
    const calories = ds0.reduce((sum, p) => sum + (p?.value?.[0]?.fpVal || 0), 0); // kcal
    const activeMin = ds1.reduce((sum, p) => sum + ((p?.value?.[0]?.intVal ?? p?.value?.[0]?.fpVal) || 0), 0);
    const heartMin = ds2.reduce((sum, p) => sum + ((p?.value?.[0]?.intVal ?? p?.value?.[0]?.fpVal) || 0), 0);
    const workoutMinutes = activeMin > 0 ? activeMin : heartMin; // fallback to heart minutes
    const caloriesActive = Math.round(Math.max(0, workoutMinutes) * 0); // unknown without BMR; set to 0 for now
    days.push({ date: new Date(startMs), caloriesBurned: Math.round(calories), caloriesActive, workoutMinutes: Math.round(workoutMinutes) });
  }
  return days;
}

function ensureEnv() {
  const { CLIENT_ID, CLIENT_SECRET, REDIRECT_URI, SCOPES } = getEnv();
  if (!CLIENT_ID || !CLIENT_SECRET || !REDIRECT_URI || !SCOPES.length) {
    throw new Error("Missing Google OAuth env vars");
  }
}

function buildAuthUrl(state) {
  const { CLIENT_ID, REDIRECT_URI, SCOPES } = getEnv();
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    access_type: "offline",
    include_granted_scopes: "true",
    scope: SCOPES.join(" "),
    state,
    prompt: "consent",
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

async function exchangeCodeForTokens(code) {
  const { CLIENT_ID, CLIENT_SECRET, REDIRECT_URI } = getEnv();
  const body = {
    code,
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    redirect_uri: REDIRECT_URI,
    grant_type: "authorization_code",
  };
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: querystring.stringify(body),
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status}`);
  return res.json();
}

async function refreshAccessToken(refresh_token) {
  const { CLIENT_ID, CLIENT_SECRET } = getEnv();
  const body = {
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    refresh_token,
    grant_type: "refresh_token",
  };
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: querystring.stringify(body),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status}`);
  return res.json();
}

function dayRange(from, to) {
  const start = new Date(from);
  start.setHours(0,0,0,0);
  const end = to ? new Date(to) : new Date();
  end.setHours(23,59,59,999);
  return { start, end };
}

function nanosSinceEpoch(date) {
  return BigInt(date.getTime()) * 1000000n;
}

async function fetchSteps(access_token, from, to) {
  // Google Fit dataset aggregation for steps (merge DataType: com.google.step_count.delta)
  const url = "https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate";
  const body = {
    aggregateBy: [{ dataTypeName: "com.google.step_count.delta" }],
    bucketByTime: { durationMillis: 24 * 60 * 60 * 1000 },
    startTimeMillis: from.getTime(),
    endTimeMillis: to.getTime(),
  };
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Fit aggregate failed: ${res.status} ${errText}`.trim());
  }
  const json = await res.json();
  const buckets = json.bucket || [];
  const days = [];
  for (const b of buckets) {
    const startMs = Number(b.startTimeMillis);
    const dataset = b.dataset?.[0]?.point || [];
    const steps = dataset.reduce((sum, p) => sum + (p?.value?.[0]?.intVal || 0), 0);
    days.push({ date: new Date(startMs), steps });
  }
  return days;
}

module.exports = {
  authUrl(req, res) {
    try {
      ensureEnv();
      // include the authenticated user's id in state so callback can link tokens
      const uid = req.user?._id?.toString();
      if (!uid) return res.status(401).json({ message: "Unauthorized" });
      const statePayload = { uid, r: Math.random().toString(36).slice(2) };
      const state = Buffer.from(JSON.stringify(statePayload)).toString("base64url");
      const url = buildAuthUrl(state);
      res.json({ url, state });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  },

  async callback(req, res) {
    try {
      const state = req.query.state;
      if (!state) return res.status(400).json({ message: "Missing state" });
      let userId;
      try {
        const parsed = JSON.parse(Buffer.from(state, "base64url").toString("utf8"));
        userId = parsed?.uid;
      } catch (e) {
        return res.status(400).json({ message: "Invalid state" });
      }
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const code = req.query.code;
      if (!code) return res.status(400).json({ message: "Missing code" });
      const tokens = await exchangeCodeForTokens(code);
      const expiry_date = tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : undefined;
      await OAuthToken.findOneAndUpdate(
        { user: userId, provider: "google" },
        {
          user: userId,
          provider: "google",
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          scope: tokens.scope,
          token_type: tokens.token_type,
          expiry_date,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      res.send("Google Fit connected. You can close this tab.");
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  },

  async sync(req, res) {
    try {
      const userId = req.user?._id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const tokenDoc = await OAuthToken.findOne({ user: userId, provider: "google" });
      if (!tokenDoc) return res.status(400).json({ message: "Not connected to Google Fit" });
      let { access_token, refresh_token, expiry_date } = tokenDoc;
      if (!access_token) return res.status(400).json({ message: "Missing access token" });
      if (expiry_date && new Date(expiry_date) < new Date() && refresh_token) {
        const newTokens = await refreshAccessToken(refresh_token);
        access_token = newTokens.access_token || access_token;
        const newExpiry = newTokens.expires_in ? new Date(Date.now() + newTokens.expires_in * 1000) : undefined;
        await OAuthToken.updateOne({ _id: tokenDoc._id }, { access_token, expiry_date: newExpiry });
      }
      const { start, end } = dayRange(req.query.from, req.query.to);
      const [stepDays, camDays, sesDays] = await Promise.all([
        fetchSteps(access_token, start, end),
        fetchCaloriesAndMinutes(access_token, start, end),
        fetchWorkoutMinutesFromSessions(access_token, start, end).catch(() => []),
      ]);

      // merge by date (yyyy-mm-dd)
      const keyed = new Map();
      for (const d of stepDays) {
        const key = d.date.toISOString().slice(0,10);
        keyed.set(key, { date: d.date, steps: d.steps });
      }
      for (const d of camDays) {
        const key = d.date.toISOString().slice(0,10);
        const cur = keyed.get(key) || { date: d.date };
        keyed.set(key, { ...cur, caloriesBurned: d.caloriesBurned, caloriesActive: d.caloriesActive, workoutMinutes: d.workoutMinutes });
      }
      // overlay sessions as fallback if workoutMinutes not present
      for (const d of sesDays) {
        const key = d.date.toISOString().slice(0,10);
        const cur = keyed.get(key) || { date: d.date };
        const wm = Math.max(cur.workoutMinutes || 0, d.workoutMinutes || 0);
        keyed.set(key, { ...cur, workoutMinutes: wm });
      }

      const mergedDays = Array.from(keyed.values());

      // persist into DailyActivity
      const ops = mergedDays.map(d => ({
        updateOne: {
          filter: { user: userId, date: new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate()) },
          update: {
            $set: {
              user: userId,
              date: new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate()),
              steps: d.steps || 0,
              caloriesBurned: d.caloriesBurned || 0,
              caloriesActive: d.caloriesActive || 0,
              workoutMinutes: d.workoutMinutes || 0,
            },
          },
          upsert: true,
        }
      }));
      if (ops.length) await DailyActivity.bulkWrite(ops);
      res.json({ syncedDays: mergedDays.length });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  },
};
