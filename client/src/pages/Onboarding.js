import React, { useState } from 'react';
import Header from '../components/Header';
import Auth from '../utils/auth';
import { upsertGoal } from '../utils/API';

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    goal: 'lose',
    durationDays: 30,
    age: '',
    sex: 'male',
    heightCm: '',
    weightKg: '',
    activityLevel: 'sedentary',
  });
  const [error, setError] = useState('');
  const token = Auth.getToken();

  function next() { setStep(step + 1); }
  function back() { setStep(step - 1); }
  function update(k, v) { setForm({ ...form, [k]: v }); }

  async function submit() {
    try {
      const payload = {
        goal: form.goal,
        durationDays: Number(form.durationDays),
        profile: {
          age: Number(form.age) || undefined,
          sex: form.sex,
          heightCm: Number(form.heightCm) || undefined,
          weightKg: Number(form.weightKg) || undefined,
          activityLevel: form.activityLevel,
        }
      };
      const res = await upsertGoal(payload, token);
      if (!res.ok) throw new Error('Failed to save goal');
      window.location = '/diet-plan';
    } catch (e) { setError(e.message); }
  }

  if (!Auth.loggedIn()) { window.location = '/login'; return null; }

  return (
    <div className="onboarding">
      <div className="overlay">
        <Header />
        <div className="container py-4">
          <div className="row g-4 align-items-start">
            <div className="col-lg-6 onboarding-hero">
              <h1 className="mb-3">Get Started</h1>
              <p className="lead">Build healthy habits with a daily plan tailored to your goal and real activity.</p>
              <ul>
                <li>Connect Google Fit to sync steps and workouts</li>
                <li>Personalized calorie targets and water goals</li>
                <li>Clear daily meal schedule</li>
              </ul>
            </div>
            <div className="col-lg-6">
              {error && (<div className="alert alert-danger">{error}</div>)}
              {step === 1 && (
                <div className="onboarding-card p-3 pill-btn">
                  <h5 className="mb-3">Your Goal</h5>
                  <div className="d-flex gap-3 flex-wrap">
                    {['lose','gain','maintain'].map(g => (
                      <button key={g} className={`btn ${form.goal===g?'btn-primary':'btn-outline-primary'}`} onClick={() => update('goal', g)}>
                        {g.charAt(0).toUpperCase()+g.slice(1)} Weight
                      </button>
                    ))}
                  </div>
                  <div className="mt-4">
                    <button className="btn btn-primary" onClick={next}>Next</button>
                  </div>
                </div>
              )}
              {step === 2 && (
                <div className="onboarding-card p-3">
                  <h5 className="mb-3">Duration</h5>
                  <div className="d-flex gap-2 align-items-center">
                    {[15,30].map(d => (
                      <button key={d} className={`btn ${form.durationDays===d?'btn-primary':'btn-outline-primary'}`} onClick={() => update('durationDays', d)}>
                        {d} days
                      </button>
                    ))}
                    <input className="form-control ms-2" style={{maxWidth:140}} type="number" min="1" max="365" placeholder="Custom" value={form.durationDays}
                           onChange={e => update('durationDays', Number(e.target.value))}/>
                  </div>
                  <div className="mt-4 d-flex justify-content-between">
                    <button className="btn btn-outline-secondary" onClick={back}>Back</button>
                    <button className="btn btn-primary" onClick={next}>Next</button>
                  </div>
                </div>
              )}
              {step === 3 && (
                <div className="onboarding-card p-3">
                  <h5 className="mb-3">Your Profile</h5>
                  <div className="row g-3">
                    <div className="col-md-2">
                      <label className="form-label">Age</label>
                      <input className="form-control" type="number" value={form.age} onChange={e=>update('age', e.target.value)} />
                    </div>
                    <div className="col-md-2">
                      <label className="form-label">Gender</label>
                      <select className="form-select" value={form.sex} onChange={e=>update('sex', e.target.value)}>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                      </select>
                    </div>
                    <div className="col-md-2">
                      <label className="form-label">Height (cm)</label>
                      <input className="form-control" type="number" value={form.heightCm} onChange={e=>update('heightCm', e.target.value)} />
                    </div>
                    <div className="col-md-2">
                      <label className="form-label">Weight (kg)</label>
                      <input className="form-control" type="number" value={form.weightKg} onChange={e=>update('weightKg', e.target.value)} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Activity Level</label>
                      <select className="form-select" value={form.activityLevel} onChange={e=>update('activityLevel', e.target.value)}>
                        <option value="sedentary">Sedentary</option>
                        <option value="light">Light</option>
                        <option value="moderate">Moderate</option>
                        <option value="active">Active</option>
                        <option value="very_active">Very Active</option>
                      </select>
                    </div>
                  </div>
                  <div className="mt-4 d-flex justify-content-between">
                    <button className="btn btn-outline-secondary" onClick={back}>Back</button>
                    <button className="btn btn-success" onClick={submit}>Finish</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
