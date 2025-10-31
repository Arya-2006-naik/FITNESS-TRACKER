import React, { useEffect, useMemo, useState } from 'react';
import Header from '../components/Header';
import Auth from '../utils/auth';
import { getTodayActivity, upsertActivity, getFitAuthUrl, fitSync, getActivityRange } from '../utils/API';

function dedupeByDay(arr) {
  const byDay = new Map();
  for (const d of (arr || [])) {
    const key = new Date(d.date).toISOString().slice(0, 10);
    const prev = byDay.get(key);
    const curTime = new Date(d.updatedAt || d.createdAt || d.date).getTime();
    const prevTime = prev ? new Date(prev.updatedAt || prev.createdAt || prev.date).getTime() : -Infinity;
    if (!prev || curTime > prevTime) byDay.set(key, d);
  }
  return Array.from(byDay.values()).sort((a, b) => new Date(a.date) - new Date(b.date));
}

export default function Dashboard() {
  const [activity, setActivity] = useState({ steps: 0, caloriesBurned: 0, workoutMinutes: 0, waterMl: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState([]); // last 7 days
  const token = Auth.getToken();

  async function loadToday() {
    try {
      setLoading(true);
      const res = await getTodayActivity(token);
      if (!res.ok) throw new Error('Failed to load activity');
      const data = await res.json();
      setActivity({
        steps: data.steps || 0,
        caloriesBurned: data.caloriesBurned || 0,
        workoutMinutes: data.workoutMinutes || 0,
        waterMl: data.waterMl || 0,
      });
      setError('');
    } catch (e) {
      setError(e.message || 'Error loading activity');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadToday(); // eslint-disable-next-line
  }, []);

  // load last 7 days for charts
  useEffect(() => {
    (async () => {
      try {
        const to = new Date();
        const from = new Date(to.getTime() - 6*24*60*60*1000);
        const f = from.toISOString().slice(0,10);
        const t = to.toISOString().slice(0,10);
        const res = await getActivityRange(f, t, token);
        if (!res.ok) return;
        const arr = await res.json();
        setProgress(dedupeByDay(arr));
      } catch {}
    })();
  // eslint-disable-next-line
  }, []);

  // simple scales for charts
  const scales = useMemo(() => {
    const maxSteps = Math.max(1, ...progress.map(d => d.steps||0));
    const maxCal = Math.max(1, ...progress.map(d => d.caloriesBurned||0));
    const maxMin = Math.max(1, ...progress.map(d => d.workoutMinutes||0));
    return { maxSteps, maxCal, maxMin };
  }, [progress]);

  async function saveActivity(patch) {
    const payload = { ...activity, ...patch };
    const res = await upsertActivity(payload, token);
    if (res.ok) {
      const data = await res.json();
      setActivity({
        steps: data.steps || 0,
        caloriesBurned: data.caloriesBurned || 0,
        workoutMinutes: data.workoutMinutes || 0,
        waterMl: data.waterMl || 0,
      });
    }
  }

  async function connectGoogleFit() {
    try {
      const res = await getFitAuthUrl(token);
      if (!res.ok) throw new Error('Failed to get Google Fit URL');
      const { url } = await res.json();
      if (url) window.location = url;
    } catch (e) {
      setError(e.message);
    }
  }

  async function syncToday() {
    try {
      const today = new Date().toISOString().slice(0,10);
      const res = await fitSync(today, today, token);
      if (!res.ok) throw new Error('Sync failed');
      await loadToday(); // auto-refresh
    } catch (e) { setError(e.message); }
  }

  async function syncLast7Days() {
    try {
      const to = new Date();
      const from = new Date(to.getTime() - 6*24*60*60*1000);
      const f = from.toISOString().slice(0,10);
      const t = to.toISOString().slice(0,10);
      const res = await fitSync(f, t, token);
      if (!res.ok) throw new Error('Sync failed');
      await loadToday();
      const r2 = await getActivityRange(f, t, token);
      if (r2.ok) {
        const arr2 = await r2.json();
        setProgress(dedupeByDay(arr2));
      }
    } catch (e) { setError(e.message); }
  }

  if (!Auth.loggedIn()) {
    window.location = '/login';
    return null;
  }

  return (
    <div className="dashboard">
      <Header />
      <div className="container py-4">
        <h2 className="mb-3">My Activity (Today)</h2>
        {error ? (<div className="alert alert-danger">{error}</div>) : null}
        {loading ? (<div>Loading...</div>) : (
          <div className="row g-3">
            <div className="col-md-3">
              <div className="card p-3">
                <div className="fw-bold">Steps</div>
                <div className="fs-3">{activity.steps}</div>
                <div className="d-grid gap-2 mt-2">
                  <button className="btn btn-outline-secondary" onClick={loadToday}>Refresh</button>
                  <button className="btn btn-outline-primary" onClick={syncToday}>Sync Today</button>
                  <button className="btn btn-outline-primary" onClick={syncLast7Days}>Sync Last 7 Days</button>
                </div>
                <button className="btn btn-primary mt-2" onClick={connectGoogleFit}>Connect Google Fit</button>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card p-3">
                <div className="fw-bold">Calories Burned</div>
                <div className="fs-3">{activity.caloriesBurned} kcal</div>
                <div className="text-muted" style={{fontSize:12}}>Active: {activity.caloriesActive || 0} kcal</div>
                <div className="text-muted" style={{fontSize:12}}>Auto from Google Fit</div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card p-3">
                <div className="fw-bold">Workout Time</div>
                <div className="fs-3">{activity.workoutMinutes} min</div>
                <div className="text-muted" style={{fontSize:12}}>Auto from Google Fit</div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card p-3">
                <div className="fw-bold">Water Intake</div>
                <div className="fs-3">{activity.waterMl} ml</div>
                <div className="d-flex gap-2 mt-2">
                  <button className="btn btn-outline-secondary" onClick={() => saveActivity({ waterMl: Math.max(0, activity.waterMl - 250) })}>-250</button>
                  <button className="btn btn-outline-secondary" onClick={() => saveActivity({ waterMl: activity.waterMl + 250 })}>+250</button>
                </div>
                <div className="text-muted" style={{fontSize:12}}>Manual</div>
              </div>
            </div>
          </div>
        )}

        {/* Progress Charts */}
        <div className="mt-4">
          <h3>Your Progress (Last 7 Days)</h3>
          <div className="row g-3">
            <div className="col-md-4">
              <div className="card p-3">
                <div className="fw-bold mb-2">Steps</div>
                <MiniBars data={progress} field="steps" max={scales.maxSteps} />
              </div>
            </div>
            <div className="col-md-4">
              <div className="card p-3">
                <div className="fw-bold mb-2">Calories Burned</div>
                <MiniBars data={progress} field="caloriesBurned" max={scales.maxCal} />
              </div>
            </div>
            <div className="col-md-4">
              <div className="card p-3">
                <div className="fw-bold mb-2">Workout Minutes</div>
                <MiniBars data={progress} field="workoutMinutes" max={scales.maxMin} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniBars({ data, field, max }) {
  const days = (data || []).map(d => ({
    label: new Date(d.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    value: d[field] || 0,
  }));
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 120 }}>
        {days.map((d, i) => (
          <div key={i} title={`${d.label}: ${d.value}`}
               style={{ width: 18, height: Math.max(2, (d.value / (max || 1)) * 110), background: '#0d6efd', borderRadius: 3 }} />
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 6 }}>
        {days.map((d, i) => (<div key={i}>{d.label.split(' ')[1]}</div>))}
      </div>
    </div>
  );
}
