import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Auth from '../utils/auth';
import { getCurrentGoal, getDietPlan } from '../utils/API';

export default function DietPlan() {
  const [goal, setGoal] = useState(null);
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState('');
  const token = Auth.getToken();

  useEffect(() => {
    (async () => {
      try {
        const g = await getCurrentGoal(token);
        if (!g.ok) throw new Error('No goal found. Please complete onboarding.');
        setGoal(await g.json());
        const p = await getDietPlan(token);
        if (!p.ok) throw new Error('Failed to load diet plan');
        setPlan(await p.json());
      } catch (e) { setError(e.message); }
    })();
  // eslint-disable-next-line
  }, []);

  if (!Auth.loggedIn()) { window.location = '/login'; return null; }

  return (
    <div>
      <Header />
      <div className="container py-4">
        <h2>Diet Plan</h2>
        {error && (<div className="alert alert-danger">{error}</div>)}
        {goal && (
          <div className="mb-3">Goal: <strong>{goal.goal}</strong> for <strong>{goal.durationDays}</strong> days</div>
        )}
        {plan ? (
          <div className="row g-3">
            <div className="col-12">
              <div className="alert alert-info">
                Follow this schedule for the next <strong>{plan.durationDays}</strong> days. Your daily target is <strong>{plan.kcalTarget}</strong> kcal and water <strong>{plan.templateDay?.waterMl}</strong> ml.
              </div>
            </div>
            <div className="col-md-6">
              <div className="card p-3 h-100">
                <div className="fw-bold mb-2">What to Eat</div>
                <ul className="mb-0">
                  {plan.eat?.map((x, i) => (<li key={i}>{x}</li>))}
                </ul>
                <div className="fw-bold mt-3 mb-2">What to Avoid</div>
                <ul className="mb-0">
                  {plan.avoid?.map((x, i) => (<li key={i}>{x}</li>))}
                </ul>
              </div>
            </div>
            <div className="col-md-6">
              <div className="card p-3 h-100">
                <div className="fw-bold mb-2">Daily Schedule</div>
                <ul className="mb-0">
                  {plan.templateDay?.meals?.map((m, i) => (
                    <li key={i}>{m.time} - {m.name} ({m.calories} kcal)</li>
                  ))}
                </ul>
                <div className="mt-2">Water: {plan.templateDay?.waterMl} ml</div>
              </div>
            </div>
            <div className="col-12"><h4 className="mt-3">Upcoming Days</h4></div>
            {plan.days?.map((d, idx) => (
              <div className="col-md-6" key={idx}>
                <div className="card p-3 h-100">
                  <div className="d-flex justify-content-between">
                    <div className="fw-bold">{new Date(d.date).toLocaleDateString()}</div>
                    <div>Water: {d.waterMl} ml</div>
                  </div>
                  <ul className="mt-2 mb-0">
                    {d.meals?.map((m, i) => (
                      <li key={i}>{m.time} - {m.name} ({m.calories} kcal)</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div>Loading plan...</div>
        )}
      </div>
    </div>
  );
}
